import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { validateChecks, scopeHash } from './planner.mjs';
import { validateTarget, installExternalRoutes, createRunNetwork } from './network.mjs';

// Capture the same full-resolution viewport with faster lossless PNG encoding.
// This session belongs to the disposable Chromium process created for the report.
async function externalScreenshot(page) {
  const cdp=await page.context().newCDPSession(page);
  let timer;
  try {
    const capture=async()=>{
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true});
      return Buffer.from(data,'base64');
    };
    return await Promise.race([capture(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Screenshot timed out.')),5000);
    })]);
  } finally {
    clearTimeout(timer);
    await cdp.detach().catch(()=>{});
  }
}

export async function runChecks({baseUrl, version, targetUrl, checks, dataDir}) {
  checks = validateChecks(checks);
  const external=version==='external';
  if (!['broken','fixed','external'].includes(version)) throw new Error('Choose the demo or an approved website.');
  const target=external?validateTarget(targetUrl):`${baseUrl}/fixture/${version}`;
  const id = randomUUID(), dir = join(dataDir,id);
  await mkdir(dir,{recursive:true});
  const browser = await chromium.launch({headless:true, ...(process.env.HANDOFFPROOF_CHROME_PATH ? {executablePath:process.env.HANDOFFPROOF_CHROME_PATH} : {})});
  const report = {id, createdAt:new Date().toISOString(), version, target, scopeHash:scopeHash(checks), checks, engine:'Chromium / deterministic assertions', results:[]};
  // The bundled fixture is static. Load it once per viewport, with a fresh
  // page for each run. External sites keep isolated contexts for each action.
  const groups = new Map();
  const runNetwork = external ? createRunNetwork() : null;
  const pending = [];
  const responsive = external && checks.some(c=>c.type==='heading');
  for (const [index, c] of checks.entries()) {
    if (external && c.type === 'unverified') { pending.push([index,c]); continue; }
    let key = c.type==='mobile' ? 'mobile' : 'desktop';
    if (external && ['anchor','required'].includes(c.type)) key=index;
    // Test responsive reflow on the same document as the desktop heading.
    // Interactive link and field checks still have their own isolated pages.
    if (responsive && c.type==='mobile') key='desktop';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push([index,c]);
  }
  // An unsupported requirement gets a reference image only. It must never
  // cause an extra navigation or be counted as verified.
  if (pending.length) {
    if (!groups.size) groups.set('desktop', []);
    const reference = groups.has('desktop') ? 'desktop' : groups.keys().next().value;
    groups.get(reference).push(...pending);
  }
  const results = checks.map(c => ({...c, status:'unverified',
    detail:'This requirement needs evidence beyond the supported browser checks.', screenshot:null}));
  report.results = results;
  report.pageLoads = groups.size;
  async function examine([key, items]) {
    const context = await browser.newContext({viewport:{width:key === 'mobile' ? 390 : 1280,height:850},serviceWorkers:'block'});
    try {
      const network=external?await installExternalRoutes(context,target,runNetwork.load):null;
      if(!external)await context.route('**/*', route => {
        const u = new URL(route.request().url());
        return u.origin === new URL(baseUrl).origin && u.pathname.startsWith('/fixture/') ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      const response = await page.goto(report.target,{waitUntil:'load',timeout:external?15000:10000});
      if (!response?.ok()) throw new Error('Target did not load successfully.');
      let reference;
      // Capture read-only evidence first. Restore the trusted demo's hash
      // before each click so a previous successful click cannot mask a miss.
      const readOnly = c => ['unverified','heading','mobile'].includes(c.type);
      if (!external) items.sort((a,b) => Number(readOnly(b[1])) - Number(readOnly(a[1])));
      else items.sort((a,b) => Number(a[1].type==='mobile') - Number(b[1].type==='mobile'));
      for (const [index,c] of items) {
        const result=results[index];
        try {
          if (!external && !readOnly(c)) {
            await page.evaluate(() => {
              history.replaceState(null, '', location.pathname);
              document.activeElement?.blur();
              window.scrollTo(0,0);
            });
          }
          if (c.type === 'heading') {
            const heading = page.getByRole('heading',{name:c.value,exact:true});
            const count = await heading.count();
            let visible = false; for (let n=0;n<count;n++) { if(await heading.nth(n).isVisible()){ visible=true; await heading.nth(n).scrollIntoViewIfNeeded(); break; } }
            result.status = visible ? 'pass' : 'fail'; result.detail = visible ? `Visible heading found: “${c.value}”.` : `No visible heading exactly matches “${c.value}”.`;
          } else if (c.type === 'anchor') {
            const link = page.getByRole('link',{name:c.value,exact:true});
            if (await link.count() !== 1) { result.detail = 'A unique matching link could not be identified.'; }
            else {
              const href = await link.getAttribute('href');
              const target = page.locator(`[id="${c.expected.slice(1)}"]`);
              if (href !== c.expected || await target.count() !== 1 || !await target.isVisible()) {
                result.status='fail'; result.detail=`Expected ${c.expected}; observed href ${JSON.stringify(href)}. A visible, unique destination is required.`;
              } else {
                await link.click(); const landed = new URL(page.url()).hash === c.expected;
                result.status=landed?'pass':'fail'; result.detail=landed?`Link opened ${c.expected}, with a visible destination.`:'Click did not open the expected anchor.';
              }
            }
          } else if (c.type === 'mobile') {
            if (page.viewportSize().width!==390) {
              await page.setViewportSize({width:390,height:850});
              await page.evaluate(()=>window.scrollTo(0,0));
              await page.waitForFunction(async()=>{
                await document.fonts.ready;
                await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
                return innerWidth===390 && [...document.images].every(image=>
                  image.complete || image.loading==='lazy' || !image.currentSrc);
              },undefined,{timeout:3500});
            }
            const size=await page.evaluate(() => ({viewport:innerWidth,content:document.documentElement.scrollWidth}));
            if (size.viewport!==390) throw new Error('Mobile viewport could not be confirmed.');
            result.status=size.content <= size.viewport + 1?'pass':'fail'; result.detail=`At ${size.viewport}px viewport width, document width is ${size.content}px. This checks horizontal overflow only.`;
            if (external && key==='desktop') result.detail+=' Measured after resizing the desktop page.';
          } else if (c.type === 'required') {
            const field=page.getByLabel(c.value,{exact:true});
            if (await field.count() !== 1 || !await field.isVisible()) result.detail='A unique visible field could not be identified.';
            else {
              await field.fill('');
              const validity=await field.evaluate(el => ({required:el.required,missing:el.validity?.valueMissing,disabled:el.disabled}));
              result.status=validity.required && validity.missing && !validity.disabled?'pass':'fail';
              result.detail=`Native empty-value validation: ${result.status === 'pass'?'rejects':'does not reject'} an empty field. No submission made; delivery and server validation are unverified.`;
            }
          }
          const file = (index+1)+'.png';
          // A static, full-page capture is identical for read-only fixture
          // observations. Never reuse a screenshot across runs or actions.
          const reusable = external ? c.type==='unverified' : readOnly(c);
          const png = (reusable && reference) || (external ? await externalScreenshot(page) :
            await page.screenshot({fullPage:true,timeout:5000}));
          if (external || reusable) reference=png;
          if (external && c.type==='unverified') result.detail+=' Screenshot is page context only.';
          await writeFile(join(dir,file),png);
          result.screenshot='/evidence/'+id+'/'+file;
          if (network) {
            result.network=network();
            if (result.network.blocked) {
              result.status='unverified';
              result.detail+=' Some website requests were blocked or failed; this observation is incomplete.';
            }
          }
        } catch(error) {
          result.status='unverified';
          result.detail='Check could not complete: '+error.message.split('\n')[0];
        }
      }
    } catch(error) {
      for (const [index] of items) results[index].detail='Check could not complete: '+error.message.split('\n')[0];
    } finally { await context.close(); }
  }

  // Two workers bound peak browser memory on the free service.
  const queue = [...groups];
  async function worker() {
    while (queue.length) await examine(queue.shift());
  }
  try {
    await Promise.all([worker(),worker()]);
  } finally {
    runNetwork?.close();
    await browser.close();
  }
  report.summary={pass:0,fail:0,unverified:0}; for(const r of report.results) report.summary[r.status]++;
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2));
  return report;
}
