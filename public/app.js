const $ = id => document.getElementById(id);
let checks = [], planId = null, activeReport = null, config, busy = false, preparedTarget = null;
const labels = {pass:'Working', fail:'Needs fixing', unverified:'Needs a person'};
const types = {heading:'Heading text',anchor:'Link to a section',mobile:'Page width on mobile',required:'Required field',unverified:'Needs a person'};
const limits = {heading:'Look for an exact, visible heading.',anchor:'Check that this link opens the right section on this page.',mobile:'Check for sideways scrolling at 390px width. Other mobile behaviour needs a person.',required:'Check whether the browser rejects an empty field. No form will be submitted.',unverified:'We cannot check this automatically. You will need separate evidence.'};
function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
function status(text,error=false){$('status').textContent=text;$('status').className=error?'error':'';if(error)$('status').scrollIntoView({block:'center',behavior:'smooth'});}
function screen(name){for(const [i,s] of ['start','review','results'].entries()){ $(`${s}-screen`).hidden=s!==name; if(s===name)$(`step-${i+1}`).setAttribute('aria-current','step');else $(`step-${i+1}`).removeAttribute('aria-current');} $(`${name==='results'?'results':name}-title`).focus();}
function setBusy(value){busy=value;document.querySelectorAll('button,input,select,textarea').forEach(n=>n.disabled=value);$('run-progress').hidden=!value;}
function saveDraft(){try{localStorage.setItem('handoffproof-draft',JSON.stringify({brief:$('brief').value}));}catch{}}
async function api(path,body){let response;try{response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});}catch{throw new Error('Cannot reach HandoffProof. The service may be starting or temporarily unavailable. Please try again in a moment.');}const data=await response.json();if(!response.ok)throw new Error(data.error||'Something went wrong. Please try again.');return data;}
function plannerHelp(){const ai=$('allow-ai').checked;$('ai-consent').hidden=!config.planner.aiAvailable;$('planner-help').textContent=ai?'AI suggests checks; you review them before anything runs.':'No AI is selected. Start with exact wording, for example: Show the heading "Get in touch.". You can edit the proposed checks before running.';}
function renderChecks(){
 $('checks').replaceChildren();checks.forEach((c,i)=>{
  const box=el('article',null,'check'),title=el('div',null,'check-title');title.append(el('span',String(i+1),'number'),el('p',c.source));box.append(title,el('p',limits[c.type],'hint '+(c.type==='unverified'?'manual':'')));
  const edit=el('details'),summary=el('summary','Edit this check');edit.append(summary);
  const label=el('label','What to check'),select=el('select');select.id=`type-${i}`;label.htmlFor=select.id;
  for(const [value,text] of Object.entries(types)){const option=el('option',text);option.value=value;select.append(option);}select.value=c.type;
  select.onchange=()=>{c.type=select.value;c.value='';c.expected='';renderChecks();$('checks').children[i].querySelector('details').open=true;$(`type-${i}`).focus();};edit.append(label,select);
  const fields=el('div',null,'fields');
  for(const [key,text] of [['value','Exact visible text'],['expected','Section destination (for example #contact)']]){
   if(key==='value'&&!['heading','anchor','required'].includes(c.type)||key==='expected'&&c.type!=='anchor')continue;
   const input=el('input'),lbl=el('label',text);input.type='text';input.value=c[key];input.id=`${key}-${i}`;lbl.htmlFor=input.id;input.maxLength=500;input.oninput=()=>{c[key]=input.value;};fields.append(lbl,input);
  }edit.append(fields);box.append(edit);$('checks').append(box);
 });
}
async function prepare(demo=false){
 if(busy)return;const brief=demo?config.sampleBrief:$('brief').value.trim(),mode=!demo&&$('allow-ai').checked?'asi':'rules';
 const target=demo?null:$('website').value.trim();
 if(!demo&&(!target||!$('authorized').checked)){status('Enter your website URL and confirm permission to test it.',true);return;}
 if(target){try{const u=new URL(target);if(u.protocol!=='https:'||!config.allowedHosts.includes(u.hostname))throw new Error();}catch{status('Use an approved HTTPS website: '+config.allowedHosts.join(', '),true);return;}}
 if(!brief){status('Add at least one requirement first.',true);$('brief').focus();return;}
 if(mode==='asi'&&!$('allow-ai').checked){status('Please allow AI to read these requirements before using AI assistance.',true);$('allow-ai').focus();return;}
 try{setBusy(true);status('Preparing your checklist…');const plan=await api('/api/plan',{brief,mode,allowAI:mode==='asi'&&$('allow-ai').checked});checks=plan.checks;planId=plan.planId;activeReport=null;preparedTarget=target;$('review-target').textContent=target||'Northstar Studio · original version';if(demo)$('brief').value=brief;saveDraft();renderChecks();status('');screen('review');}catch(e){status(e.message,true);}finally{setBusy(false);}
}
function explanation(r){
 if(r.status==='unverified')return r.type==='unverified'?'This needs a separate check by a person. A browser check cannot prove it.':'This check could not be completed reliably. Review the details before drawing a conclusion.';
 const pass=r.status==='pass';return {heading:pass?`The heading “${r.value}” is visible.`:`The expected heading “${r.value}” is missing or hidden.`,anchor:pass?`“${r.value}” opens the right section.`:`“${r.value}” does not open the expected section.`,mobile:pass?'The page fits a 390px-wide screen without sideways scrolling.':'The page is wider than a 390px phone screen, causing sideways scrolling.',required:pass?`The browser rejects an empty “${r.value}” field.`:`The browser allows the “${r.value}” field to be left empty.`}[r.type]||r.detail;
}
function renderReport(report){
 activeReport=report;const {pass,fail,unverified}=report.summary;
 $('results-title').textContent=fail?`${fail} ${fail===1?'thing needs':'things need'} fixing.`:pass?`${pass} ${pass===1?'check is':'checks are'} working.`:'These checks need a person.';
 $('result-description').textContent=unverified?`${unverified} ${unverified===1?'requirement still needs':'requirements still need'} a person to verify it. See the next steps below.`:'Every listed check has a result. This does not check the entire website.';
 $('run-meta').textContent=`${report.version==='external'?report.target:'Northstar Studio · '+(report.version==='broken'?'original version':'fixed version')} · ${new Date(report.createdAt).toLocaleString()}`;
 $('handover-decision').replaceChildren(el('strong',fail?'Before delivery: fix the flagged requirements.':unverified?'Browser checks complete. Human verification remains.':'The listed browser checks passed.'),el('p',fail?'Rerun the same checklist after making changes. Items marked Needs a person still require separate evidence.':unverified?'Do not treat this as full sign-off. Verify the remaining requirement before promising the client it works.':'Share the evidence for this checklist. This is not a complete website audit.'));
 $('summary').replaceChildren();for(const name of ['pass','fail','unverified']){const stat=el('div',null,`stat ${name}`);stat.append(el('strong',String(report.summary[name])),el('span',labels[name]));$('summary').append(stat);}
 const cmp=report.comparison;$('comparison').hidden=!cmp;$('comparison').replaceChildren();if(cmp){if(!cmp.comparable)$('comparison').textContent=cmp.reason;else{const fixed=cmp.changes.filter(c=>c.before==='fail'&&c.after==='pass').length;$('comparison').append(el('strong',fixed?`${fixed} ${fixed===1?'issue fixed':'issues fixed'} compared with the previous check.`:'No confirmed fixes since the previous check.'));for(const change of cmp.changes)$('comparison').append(el('p',`${labels[change.before]} → ${labels[change.after]}: ${change.requirement}`));}}
 $('results').replaceChildren();const order={fail:0,unverified:1,pass:2};for(const r of [...report.results].sort((a,b)=>order[a.status]-order[b.status])){const row=el('article',null,'result-card'),top=el('div',null,'result-top');top.append(el('h3',r.source),el('span',labels[r.status],'pill '+r.status));row.append(top,el('p',explanation(r)));if(r.status!=='pass')row.append(el('p',`Next step: ${r.type==='unverified'&&/inbox/i.test(r.source)?'Send a test request and confirm it arrives in the intended inbox.':r.nextAction||'Review this requirement and collect separate evidence.'}`,'next-action'));
 const details=el('details');details.append(el('summary','See screenshot and details'),el('p',r.detail));if(r.screenshot){const link=el('a','Open full screenshot ↗');link.href=r.screenshot;link.target='_blank';link.rel='noopener';const img=el('img');img.src=r.screenshot;img.alt=`Website captured while checking: ${r.source}`;img.loading='lazy';details.append(img,link);}else details.append(el('p','No screenshot is available for this check.'));row.append(details);$('results').append(row);}
 $('print-report').href=`/reports/${report.id}`;$('download').href=`/evidence/${report.id}/report.json`;$('technical-meta').textContent=`${report.engine} · Report ${report.id}`;
 $('rerun').hidden=report.version==='fixed';$('rerun').textContent=report.version==='external'?'Recheck this website':'Check the fixed version';$('demo-note').hidden=report.version==='external';$('next-title').textContent=report.version==='broken'?'See what happens after a fix.':'Your results are ready to review.';$('next-description').textContent=report.version==='broken'?'We’ve prepared a corrected version of the sample website. Check it against the same requirements.':unverified?'Review the items marked “Needs a person”, then share the printable results.':'Open the printable results or start a new check.';
 if(report.version==='external'){$('next-title').textContent='Fix, then recheck.';$('next-description').textContent='After updating your website, rerun the same checks to see what changed.';}
 screen('results');
}
async function run(fixed=false){
 if(busy)return;const button=$(fixed?'rerun':'run'),old=button.textContent;
 try{setBusy(true);button.textContent='Checking website…';status('Checking the website and saving screenshots…');const body=fixed?{checks:activeReport.checks,version:activeReport.version==='external'?'external':'fixed',targetUrl:activeReport.target,authorized:true,confirmed:true,previousId:activeReport.id}:{checks,planId,version:preparedTarget?'external':'broken',targetUrl:preparedTarget,authorized:Boolean(preparedTarget),confirmed:true};const report=await api('/api/run',body);renderReport(report);status('');if($('history-panel').open)await refreshHistory();}catch(e){status(e.message,true);}finally{setBusy(false);button.textContent=old;}
}
async function refreshHistory(){const {reports}=await api('/api/reports');$('history').replaceChildren();if(!reports.length)$('history').append(el('p','Your completed checks will appear here.'));for(const r of reports){const b=el('button',null,'history-item secondary');b.disabled=busy;b.append(el('strong',`${r.version==='external'?'Website check':r.version==='broken'?'Original version':'Fixed version'} · ${new Date(r.createdAt).toLocaleString()}`),el('span',`${r.summary.pass} working · ${r.summary.fail} need fixing · ${r.summary.unverified} need a person`));b.onclick=async()=>{if(busy)return;try{setBusy(true);renderReport(await api(`/api/reports/${r.id}`));status('Opened saved results. No new check was run.');$('history-panel').open=false;}catch(e){status(e.message,true);}finally{setBusy(false);}};$('history').append(b);}}
$('demo').onclick=()=>prepare(true);$('plan').onclick=()=>prepare();$('run').onclick=()=>run();$('rerun').onclick=()=>run(true);
$('custom-toggle').onclick=()=>{const show=$('custom-form').hidden;$('custom-form').hidden=!show;$('custom-toggle').setAttribute('aria-expanded',String(show));if(show){if($('brief').value===config.sampleBrief)$('brief').value='';$('website').focus();}};
$('brief').oninput=saveDraft;
$('allow-ai').onchange=plannerHelp;
$('back').onclick=()=>{status('');screen('start');$('custom-form').hidden=false;$('custom-toggle').setAttribute('aria-expanded','true');};
$('new-check').onclick=()=>{checks=[];planId=null;activeReport=null;status('');$('history-panel').open=false;screen('start');};
$('history-panel').ontoggle=()=>{if($('history-panel').open)refreshHistory().catch(e=>status(e.message,true));};
try{config=await api('/api/config');$('brief').value=config.sampleBrief;$('website-help').textContent='Preview currently supports: '+config.allowedHosts.join(', ')+'. More staging sites can be added by the operator.';try{const draft=JSON.parse(localStorage.getItem('handoffproof-draft'));if(typeof draft?.brief==='string'&&draft.brief.length<=6000)$('brief').value=draft.brief;}catch{}$('allow-ai').checked=false;$('approved-sites').textContent='Prototype limit: '+config.allowedHosts.join(', ')+'. Arbitrary websites are not enabled.';plannerHelp();$('demo').disabled=false;$('custom-toggle').disabled=false;}catch(e){status(e.message+' Refresh this page to retry.',true);}
