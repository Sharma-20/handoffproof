import test from 'node:test';
import assert from 'node:assert/strict';
import {publicIPv4,httpsURL,validateTarget,fetchPublic,createAssetLoader} from '../network.mjs';
import {compareReports} from '../planner.mjs';

test('External destination policy rejects local services, credentials and non-approved targets',()=>{
  for(const u of ['http://witlabs.org','https://127.0.0.1','https://[::1]','file:///etc/passwd','https://user:pass@witlabs.org','https://witlabs.org:8443','https://localhost'])assert.throws(()=>httpsURL(u));
  assert.throws(()=>validateTarget('https://other.example', ['witlabs.org']),/approved/);
  assert.equal(validateTarget('https://witlabs.org/#hello',['witlabs.org']),'https://witlabs.org/');
  for(const ip of ['0.0.0.0','10.1.2.3','127.0.0.1','169.254.169.254','172.16.1.1','192.168.1.1','100.64.1.1','198.18.1.1','224.0.0.1','::1','::ffff:127.0.0.1'])assert.equal(publicIPv4(ip),false,ip);
  assert.equal(publicIPv4('93.184.216.34'),true);
});
test('DNS answers pointing at private destinations are rejected before connection',async()=>{
  await assert.rejects(fetchPublic('https://witlabs.org',{lookup:async()=>['127.0.0.1']}),/Private/);
  await assert.rejects(fetchPublic('https://witlabs.org',{lookup:async()=>['93.184.216.34','10.0.0.1']}),/Private/);
});
test('Identical checklists on different websites cannot claim a fix',()=>{
  assert.equal(compareReports({version:'external',target:'https://a.example',scopeHash:'a'},{version:'external',target:'https://b.example',scopeHash:'a'}).comparable,false);
});

test('Concurrent public assets can share a download only within the same run',async()=>{
  let calls=0;
  const stub=async()=>({status:200,headers:{},body:Buffer.from(String(++calls))});
  const url='https://example.org/style.css';
  const load=createAssetLoader(stub);
  await Promise.all([load(url,'stylesheet'),load(url,'stylesheet')]);
  await load(url,'stylesheet');
  assert.equal(calls,1);
  for(const kind of ['document','xhr','fetch']) {
    await load(url,kind); await load(url,kind);
  }
  assert.equal(calls,7);
  await createAssetLoader(stub)(url,'stylesheet');
  assert.equal(calls,8);
});

test('Failed assets and redirects are not retained',async()=>{
  let attempts=0;
  const load=createAssetLoader(async()=>{
    if (++attempts===1) throw Error('offline');
    return {status:302,headers:{location:'/moved'},body:Buffer.alloc(0)};
  });
  const url='https://example.org/font';
  await assert.rejects(load(url,'font'),/offline/);
  await load(url,'font'); await load(url,'font');
  assert.equal(attempts,3);
});
