import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createApp} from '../server.mjs';
import {createAccess} from '../access.mjs';
import {createPlanner} from '../ai-planner.mjs';

test('Public AI planning needs consent, keeps keys private and retains provenance on recheck',{timeout:90000},async()=>{
 let calls=0;
 const source='Please display the heading Website design.';
 const planner=createPlanner({apiKey:'test-secret-never-public',fetchImpl:async()=>{
  calls++;
  return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({checks:[{source,type:'heading',value:'Website design',expected:'',note:'Check the exact visible heading.'}]})}}]})};
 }});
 const app=createApp({dataDir:await mkdtemp(join(tmpdir(),'handoffproof-public-ai-')),planner,access:createAccess({publicUrl:'https://handoffproof.example'})});
 app.listen(0,'127.0.0.1');await once(app,'listening');const base=`http://127.0.0.1:${app.address().port}`;
 try{
  const config=await fetch(base+'/api/config'),cookie=config.headers.get('set-cookie').split(';')[0],text=await config.text();
  assert.equal(JSON.parse(text).planner.aiAvailable,true);assert.ok(!text.includes('test-secret-never-public'));
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  assert.equal((await post('/api/plan',{brief:source,mode:'asi'})).status,400);assert.equal(calls,0);
  const plan=await(await post('/api/plan',{brief:source,mode:'asi',allowAI:true})).json();
  assert.equal(calls,1);assert.equal(plan.planner.mode,'asi');assert.equal(plan.checks[0].note,'Check the exact visible heading.');
  const before=await(await post('/api/run',{checks:plan.checks,planId:plan.planId,version:'broken',confirmed:true})).json();
  assert.deepEqual(before.summary,{pass:0,fail:1,unverified:0});assert.equal(before.planner.mode,'asi');
  const after=await(await post('/api/run',{checks:plan.checks,previousId:before.id,version:'fixed',confirmed:true})).json();
  assert.deepEqual(after.summary,{pass:1,fail:0,unverified:0});assert.equal(after.planner.mode,'asi');assert.match(after.planner.label,/reused approved checklist/);assert.equal(calls,1);
 }finally{app.closeAllConnections();await new Promise(r=>app.close(r));}
});
