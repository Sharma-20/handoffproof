import test from 'node:test';
import assert from 'node:assert/strict';
import {publicIPv4,httpsURL,validateTarget,fetchPublic} from '../network.mjs';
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
