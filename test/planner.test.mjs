import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanner} from '../ai-planner.mjs';
import {reportHTML} from '../reports.mjs';

const source='Please display a heading called Website design.';
const proposal={source,type:'heading',value:'Website design',expected:'',note:'Check the visible heading only.'};
const mockResponse=(checks,finish_reason='stop')=>({ok:true,json:async()=>({choices:[{finish_reason,message:{content:JSON.stringify({checks})}}]})});

test('AI adapter sends the documented schema and preserves exact requirement evidence',async()=>{
 let captured;
 const planner=createPlanner({apiKey:'test-key-not-real',fetchImpl:async(url,options)=>{captured={url,...options};return mockResponse([proposal]);}});
 const result=await planner.plan(source,'asi');
 assert.equal(result.checks[0].source,source);
 assert.equal(result.checks[0].value,'Website design');
 assert.equal(result.planner.mode,'asi');
 assert.equal(captured.url,'https://api.asi1.ai/v1/chat/completions');
 const body=JSON.parse(captured.body);
 assert.equal(body.response_format.json_schema.strict,true);
 assert.deepEqual(JSON.parse(body.messages[1].content),{requirements:[source]});
 assert.equal(body.tools,undefined,'Model must not receive executable tools');
});

test('Missing, rewritten, invented and truncated model output is rejected, never executed',async()=>{
 for(const checks of [[],[{...proposal,source:'Rewritten source'}],[{...proposal,value:'Invented heading'}],[{...proposal,type:'execute',value:'curl secret'}]]){
  const planner=createPlanner({apiKey:'test-key',fetchImpl:async()=>mockResponse(checks)});
  await assert.rejects(planner.plan(source,'asi'),/did not preserve/);
 }
 const broad={source:'The site must work well on all mobile phones.',type:'mobile',value:'',expected:'',note:'All devices'};
 await assert.rejects(createPlanner({apiKey:'test',fetchImpl:async()=>mockResponse([broad])}).plan(broad.source,'asi'),/did not preserve/);
 await assert.rejects(createPlanner({apiKey:'test',fetchImpl:async()=>mockResponse([proposal],'length')}).plan(source,'asi'),/did not preserve/);
});

test('No key or provider failure cannot silently become an AI success',async()=>{
 let called=false;
 const offline=createPlanner({apiKey:'',fetchImpl:async()=>{called=true;}});
 await assert.rejects(offline.plan(source,'asi'),/not connected/);
 assert.equal((await offline.plan(source)).planner.mode,'rules');assert.equal(called,false);
 const failed=createPlanner({apiKey:'test',fetchImpl:async()=>({ok:false,status:401,json:async()=>({secret:'must not be exposed'})})});
 await assert.rejects(failed.plan(source,'asi'),/HTTP 401/);
});

test('Printable report escapes hostile brief text and retains unverified status',()=>{
 const html=reportHTML({id:'example',createdAt:'today',engine:'test',version:'broken',summary:{pass:0,fail:0,unverified:1},results:[{source:'<script>alert(1)</script>',type:'unverified',status:'unverified',detail:'Not observed',screenshot:null}]});
 assert.ok(!html.includes('<script>'));
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(html.includes('Needs a person'));
});
