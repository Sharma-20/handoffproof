import copy
import time
import unittest
import httpx
from hosted import HostedAPI, handle_hosted, session_key
from test_bridge import FakeAPI

class Store:
    def __init__(self): self.data={}
    def get(self,k): return copy.deepcopy(self.data.get(k))
    def set(self,k,v): self.data[k]=copy.deepcopy(v)

class HostedTests(unittest.IsolatedAsyncioTestCase):
    async def test_new_invocations_retain_confirmation_and_isolate_senders(self):
        store=Store(); api=FakeAPI(); factory=lambda record:api
        result=await handle_hosted(store,'alice','chat','1','DEMO',factory)
        nonce=store.get('handoffproof_sessions')[session_key('alice','chat')]['state']['nonce']
        self.assertIn('Proposed checklist',result)
        self.assertIn('invalid',await handle_hosted(store,'bob','chat','2','CONFIRM '+nonce,factory))
        self.assertIn('1 fail',await handle_hosted(store,'alice','chat','3','CONFIRM '+nonce,factory))
        await handle_hosted(store,'alice','chat','3','CONFIRM '+nonce,factory)
        self.assertEqual(sum(p=='/api/run' for p,_ in api.calls),1)
        self.assertIn('invalid',await handle_hosted(store,'alice','chat','4','CONFIRM '+nonce,factory))
        self.assertIn('fixed fixture',await handle_hosted(store,'alice','chat','5','RERUN AFTER',factory))

    async def test_expired_session_cannot_confirm(self):
        store=Store(); api=FakeAPI();factory=lambda record:api
        await handle_hosted(store,'alice','chat','1','DEMO',factory)
        records=store.get('handoffproof_sessions');records[session_key('alice','chat')]['updated']=time.time()-1801
        nonce=records[session_key('alice','chat')]['state']['nonce'];store.set('handoffproof_sessions',records)
        self.assertIn('invalid',await handle_hosted(store,'alice','chat','2','CONFIRM '+nonce,factory))

    async def test_cookie_survives_client_reset_and_never_follows_redirect(self):
        seen=[]
        def responder(req):
            seen.append(req)
            self.assertEqual(req.url.host,'handoffproof.onrender.com')
            return httpx.Response(200,json={'ok':True},headers={'Set-Cookie':'hp_session=test-cookie; Secure; HttpOnly; Path=/'})
        record={}; transport=httpx.MockTransport(responder)
        await HostedAPI(record,transport).call('/api/config')
        await HostedAPI(record,transport).call('/api/plan',{'brief':'test'})
        self.assertNotIn('cookie',seen[0].headers)
        self.assertEqual(seen[1].headers['cookie'],'hp_session=test-cookie')
        redirect=httpx.MockTransport(lambda req:httpx.Response(302,headers={'location':'https://untrusted.example'}))
        with self.assertRaises(ValueError):await HostedAPI(record,redirect).call('/api/config')
        with self.assertRaises(ValueError):await HostedAPI(record,transport).call('https://untrusted.example')

    async def test_cold_start_returns_uncertainty_not_pass(self):
        transport=httpx.MockTransport(lambda req:httpx.Response(503,text='Starting',headers={'content-type':'text/html'}))
        with self.assertRaisesRegex(ValueError,'waking up'):
            await HostedAPI({},transport).call('/api/config')

if __name__=='__main__':unittest.main()
