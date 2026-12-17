import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createApp} from '../server.mjs';
import {createAccess} from '../access.mjs';
import {saveReport} from '../reports.mjs';

test('Public visitors cannot read another visitor’s report or run their approved plan',async()=>{
 const dataDir=await mkdtemp(join(tmpdir(),'handoffproof-access-'));
 const app=createApp({dataDir,access:createAccess({publicUrl:'https://handoffproof.example'})});
 app.listen(0,'127.0.0.1');await once(app,'listening');const base=`http://127.0.0.1:${app.address().port}`;
 try{
  for(const path of ['/', '/health', '/app.js']){
   const head=await fetch(base+path,{method:'HEAD'});
   assert.equal(head.status,200,'Public link checks should work without fetching a body');
   assert.equal(await head.text(),'');
  }
  const first=await fetch(base+'/api/config'),second=await fetch(base+'/api/config');
  const alice=first.headers.get('set-cookie').split(';')[0],bob=second.headers.get('set-cookie').split(';')[0];
  assert.notEqual(alice,bob);
  const owner=alice.split('=')[1].split('.')[0],id='12345678-1234-1234-1234-123456789012';
  await saveReport(join(dataDir,owner),{id,createdAt:new Date().toISOString(),version:'external',target:'https://witlabs.org/',summary:{pass:1,fail:0,unverified:0},results:[]});
  assert.equal((await fetch(base+'/api/reports/'+id,{headers:{Cookie:alice}})).status,200);
  assert.equal((await fetch(base+'/api/reports/'+id,{headers:{Cookie:bob}})).status,404);
  assert.equal((await fetch(base+'/api/reports/'+id,{method:'HEAD',headers:{Cookie:bob}})).status,404,'HEAD must retain report ownership checks');
  const history=await(await fetch(base+'/api/reports',{headers:{Cookie:bob}})).json();assert.equal(history.reports.length,0);
  const post=(body,cookie)=>fetch(base+'/api/plan',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  const plan=await(await post({brief:'Show the heading "Hello".'},alice)).json();
  const stolen=await fetch(base+'/api/run',{method:'POST',headers:{'Content-Type':'application/json',Cookie:bob},body:JSON.stringify({planId:plan.planId,checks:plan.checks,version:'broken',confirmed:true})});
  assert.equal(stolen.status,400);
  const forged=alice.slice(0,-1)+(alice.endsWith('0')?'1':'0');
  assert.equal((await fetch(base+'/api/reports/'+id,{headers:{Cookie:forged}})).status,404);
 }finally{app.closeAllConnections();await new Promise(r=>app.close(r));}
});

test('Public planning and browser run limits apply independently',()=>{
 const access=createAccess({publicUrl:'https://handoffproof.example'});
 for(let i=0;i<5;i++)access.charge('alice','run');
 assert.throws(()=>access.charge('alice','run'),/limit/);
 access.charge('alice','plan');access.charge('bob','run');
});
