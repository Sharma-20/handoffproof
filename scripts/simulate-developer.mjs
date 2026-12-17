// Synthetic workflow verification, not independent developer research or adoption.
// Uses authored fixtures, local rules and an isolated temporary report store.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, mkdir, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createApp} from '../server.mjs';
import {createPlanner} from '../ai-planner.mjs';
import {createAccess} from '../access.mjs';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const dataDir=await mkdtemp(join(tmpdir(),'handoffproof-simulated-developer-'));
const planner=createPlanner({apiKey:'',model:'unused-synthetic-run',fetchImpl:()=>{
  throw new Error('Synthetic developer scenarios must not call a model provider.');
}});
const app=createApp({dataDir,planner,access:createAccess({publicUrl:'',secret:'synthetic-isolated-test-only'})});
const started=performance.now();
const receipt={
  kind:'SIMULATED_DEVELOPER_SCENARIOS',
  disclosure:'Automated fictional developer/client workflows using authored fixtures. Zero human participants. Not independent peer feedback, customer validation, adoption or willingness-to-pay evidence.',
  verifiedAt:new Date().toISOString(),
  humanParticipants:0,modelCalls:0,externalWebsitesTested:0,
  timingMeaning:'Automated scenario elapsed time only; not human task time or production performance.',
  evidenceDirectory:dataDir,scenarios:[]
};

app.listen(0,'127.0.0.1');
try {
  await once(app,'listening');
  const base=`http://127.0.0.1:${app.address().port}`;
  async function get(path){
    const response=await fetch(base+path,{signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,200,`GET ${path} failed`);
    return response;
  }
  async function post(path,body){
    const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
    const result=await response.json();
    assert.equal(response.status,200,result.error||`POST ${path} failed`);
    return result;
  }
  const plan=brief=>post('/api/plan',{brief,mode:'rules'});
  const run=(p,version,previousId)=>post('/api/run',{checks:p.checks,planId:p.planId,version,confirmed:true,...(previousId?{previousId}:{})});
  const brief='Show the heading "Website design".\nThe link "Request a quote" should open #contact.\nThe "Email" field must reject an empty value.';

  // Fictional freelancer checking a narrow, agreed quote-request page brief.
  let scenarioStarted=performance.now();
  const handoverPlan=await plan(brief);
  assert.equal(handoverPlan.planner.mode,'rules');
  assert.deepEqual(handoverPlan.checks.map(c=>c.type),['heading','anchor','required']);
  const before=await run(handoverPlan,'broken');
  const after=await run(handoverPlan,'fixed',before.id);
  assert.deepEqual(before.summary,{pass:0,fail:3,unverified:0});
  assert.deepEqual(after.summary,{pass:3,fail:0,unverified:0});
  assert.equal(after.comparison.comparable,true);
  assert.equal(after.comparison.changes.length,3);
  assert.ok(after.comparison.changes.every(c=>c.before==='fail'&&c.after==='pass'));
  let screenshotsChecked=0;
  for(const report of [before,after]){
    assert.deepEqual(report.checks.map(c=>c.source),brief.split('\n'));
    const saved=await(await get(`/api/reports/${report.id}`)).json();
    assert.deepEqual(saved.summary,report.summary);
    for(const result of report.results){
      assert.ok(result.screenshot);
      const response=await get(result.screenshot);
      assert.ok(response.headers.get('content-type')?.startsWith('image/png'));
      assert.ok((await response.arrayBuffer()).byteLength>1000);
      screenshotsChecked++;
    }
  }
  const printable=await(await get(`/reports/${after.id}`)).text();
  assert.ok(printable.includes('3 issues fixed'));
  receipt.scenarios.push({
    id:'fictional-freelancer-handover',label:'Fictional freelancer: agreed quote-page requirements',
    brief,status:'passed',before:{reportId:before.id,summary:before.summary},after:{reportId:after.id,summary:after.summary},
    confirmedChanges:3,screenshotResponsesChecked:screenshotsChecked,printableComparisonVerified:true,
    automatedElapsedMs:Math.round(performance.now()-scenarioStarted),
    limitation:'The corrected website was authored in advance. HandoffProof did not repair the site; a passed narrow checklist is not a complete website sign-off.'
  });

  // Fictional agency reviewer refuses to infer email delivery or security.
  scenarioStarted=performance.now();
  const unsupportedBrief="Quote requests must arrive in the owner's inbox.\nPayments should be secure.";
  const unsupportedPlan=await plan(unsupportedBrief);
  assert.ok(unsupportedPlan.checks.every(c=>c.type==='unverified'));
  const unsupported=await run(unsupportedPlan,'fixed');
  assert.deepEqual(unsupported.summary,{pass:0,fail:0,unverified:2});
  assert.ok(unsupported.results.every(r=>r.status==='unverified'));
  receipt.scenarios.push({
    id:'fictional-agency-unprovable-claims',label:'Fictional agency reviewer: delivery and security need separate evidence',
    brief:unsupportedBrief,status:'passed',reportId:unsupported.id,summary:unsupported.summary,
    automatedElapsedMs:Math.round(performance.now()-scenarioStarted),
    limitation:'No email was sent and no security audit was performed. The measured outcome is correct retention of uncertainty.'
  });

  // Fictional client changes the agreed scope: a new result cannot prove a fix.
  scenarioStarted=performance.now();
  const changedBrief='Show the heading "Tell us what you are building".';
  const changedPlan=await plan(changedBrief);
  const changed=await run(changedPlan,'fixed',after.id);
  assert.deepEqual(changed.summary,{pass:1,fail:0,unverified:0});
  assert.equal(changed.comparison.comparable,false);
  assert.deepEqual(changed.comparison.changes,[]);
  assert.match(changed.comparison.reason,/Requirements changed/);
  receipt.scenarios.push({
    id:'fictional-client-scope-change',label:'Fictional client changes the checklist after a review',
    brief:changedBrief,status:'passed',previousReportId:after.id,reportId:changed.id,summary:changed.summary,
    comparison:changed.comparison,automatedElapsedMs:Math.round(performance.now()-scenarioStarted),
    limitation:'A new passing requirement is not credited as a fix to the old brief.'
  });

  receipt.status='passed';
  receipt.automatedElapsedMs=Math.round(performance.now()-started);
  await mkdir(join(root,'data'),{recursive:true});
  await writeFile(join(root,'data','simulated-developer-scenarios.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify({kind:receipt.kind,status:receipt.status,scenariosPassed:receipt.scenarios.length,humanParticipants:0,modelCalls:0,automatedElapsedMs:receipt.automatedElapsedMs,receipt:'data/simulated-developer-scenarios.json'}));
} finally {
  app.closeAllConnections();
  if(app.listening)await new Promise(resolve=>app.close(resolve));
}
