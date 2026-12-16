import {readFile,readdir,writeFile,rename,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
export const reportIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export async function loadReport(dataDir,id) {
  if(!reportIdPattern.test(id)) throw new Error('Invalid report ID.');
  return JSON.parse(await readFile(join(dataDir,id,'report.json'),'utf8'));
}
export async function saveReport(dataDir,report) {
  const dir=join(dataDir,report.id);
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'report.tmp'),JSON.stringify(report,null,2));
  await rename(join(dir,'report.tmp'),join(dir,'report.json'));
}
export async function listReports(dataDir) {
  let entries;
  try {entries=await readdir(dataDir,{withFileTypes:true});} catch(e){if(e.code==='ENOENT')return [];throw e;}
  const reports=await Promise.all(entries.filter(e=>e.isDirectory()&&reportIdPattern.test(e.name)).map(async e=>{
    try {const r=await loadReport(dataDir,e.name);return {id:r.id,createdAt:r.createdAt,version:r.version,target:r.target,summary:r.summary,scopeHash:r.scopeHash};} catch {return null;}
  }));
  return reports.filter(Boolean).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,50);
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function nextAction(result) {
  if(result.status==='pass')return 'Keep this evidence with the delivery record. Recheck after relevant changes.';
  if(result.status==='unverified')return 'Collect separate evidence or clarify this requirement with the client.';
  return {heading:'Check the exact heading text and whether it is visible.',anchor:'Check the link destination and the visible section it should open.',mobile:'Inspect elements wider than the 390px viewport, then rerun.',required:'Check native required-field validation, then separately verify the server behavior.'}[result.type] || 'Inspect the evidence, fix the issue and rerun the same checks.';
}

export function reportHTML(report) {
  const e=escape, labels={pass:'Working',fail:'Needs fixing',unverified:'Needs a person'};
  const fixes=report.comparison?.changes?.filter(c=>c.before==='fail'&&c.after==='pass').length||0;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>HandoffProof · Website check results</title><style>
body{max-width:820px;margin:40px auto;padding:0 24px;color:#193b34;font:16px/1.6 system-ui}h1{font-size:34px;line-height:1.2}h2{font-size:19px}.muted{color:#63716b;font-size:14px}.summary{display:flex;flex-wrap:wrap;gap:24px;padding:20px;background:#f1f3ed;border-radius:12px}article{padding:24px 0;border-top:1px solid #d8ded4;break-inside:avoid}img{max-width:100%;max-height:420px;object-fit:contain;border:1px solid #d8ded4}.pill{font-size:13px;font-weight:700}.pass{color:#28612e}.fail{color:#a13f26}.unverified{color:#896d24}details{margin-top:12px}summary{cursor:pointer}code{overflow-wrap:anywhere}a{color:#1c684f}@media print{body{margin:0}.navigation{display:none}img{max-height:260px}h1{font-size:28px}details>*{display:block!important}}</style></head><body>
<p class="navigation"><a href="/">← Start a new check</a></p><p>HandoffProof</p><h1>Website check results</h1>
<p>${report.version==='external'?e(report.target):'Northstar Studio · '+(report.version==='broken'?'original version':'fixed version')}</p><p class="muted">Checked ${e(report.createdAt)}</p>
<div class="summary">${Object.entries(report.summary).map(([status,count])=>`<strong class="${e(status)}">${e(count)} ${e(labels[status])}</strong>`).join('')}</div>
<p>Only the listed requirements were checked. “Needs a person” means we could not verify that requirement. ${report.version==='external'?'This is a time-specific check of the approved website. No forms were submitted.':'These are two prepared demo websites; HandoffProof does not repair the website.'}</p>
${report.comparison?`<h2>What changed?</h2><p>${e(report.comparison.comparable?`${fixes} issues fixed compared with the previous check.`:report.comparison.reason)}</p>${report.comparison.comparable?report.comparison.changes.map(c=>`<p>${e(labels[c.before])} → ${e(labels[c.after])}: ${e(c.requirement)}</p>`).join(''):''}`:''}
${report.results.map((r,i)=>`<article><span class="pill ${e(r.status)}">${e(labels[r.status])}</span><h2>${i+1}. ${e(r.source)}</h2><p>${e(r.detail)}</p>${r.status!=='pass'?`<p><strong>Next step:</strong> ${e(nextAction(r))}</p>`:''}<details><summary>Screenshot evidence</summary>${r.screenshot?`<img src="/evidence/${e(report.id)}/${i+1}.png" alt="Website captured for requirement ${i+1}">`:'<p>No screenshot available for this check.</p>'}</details></article>`).join('')}
<details class="muted"><summary>Technical details</summary><p>${e(report.engine)} · <code>${e(report.id)}</code></p></details><footer class="muted">Use your browser’s Print → Save as PDF to save these results.</footer></body></html>`;
}
