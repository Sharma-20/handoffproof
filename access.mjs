import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';

export function createAccess({publicUrl=process.env.HANDOFFPROOF_PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||'',secret=process.env.HANDOFFPROOF_SESSION_SECRET||randomBytes(32).toString('hex')}={}) {
  const publicOrigin=publicUrl?new URL(publicUrl).origin:'';
  if(publicOrigin&&!publicOrigin.startsWith('https://'))throw new Error('Public deployment requires an HTTPS URL.');
  const sign=value=>createHmac('sha256',secret).update(value).digest('hex');
  const counters=new Map();let day='',runs=0,plans=0;
  return {
    publicOrigin,
    identify(req,res){
      const local=/^127\.0\.0\.1:\d+$/.test(req.headers.host||'');
      if(!local&&(!publicOrigin||req.headers.host!==new URL(publicOrigin).host))throw new Error('Unexpected request host.');
      const origin=local?`http://${req.headers.host}`:publicOrigin;
      if(req.headers.origin&&req.headers.origin!==origin)throw new Error('Cross-origin requests are not allowed.');
      if(!publicOrigin)return {owner:null,origin};
      let value=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('hp_session='))?.slice(11)||'';
      const [id,mac]=value.split('.');
      const valid=/^[a-f0-9]{64}$/.test(id||'')&&/^[a-f0-9]{64}$/.test(mac||'')&&timingSafeEqual(Buffer.from(sign(id),'hex'),Buffer.from(mac,'hex'));
      if(!valid){value=randomBytes(32).toString('hex');res.setHeader('Set-Cookie',`hp_session=${value}.${sign(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${local?'':'; Secure'}`);}
      return {owner:valid?id:value,origin};
    },
    charge(owner,kind){
      if(!publicOrigin)return;
      const now=Date.now(),today=new Date().toISOString().slice(0,10);
      if(day!==today){day=today;runs=0;plans=0;}
      for(const [key,v] of counters)if(now-v.start>600000)counters.delete(key);
      const key=`${owner}:${kind}`,v=counters.get(key)||{start:now,count:0};
      if(v.count>=(kind==='plan'?10:5)||kind==='run'&&runs>=Number(process.env.HANDOFFPROOF_DAILY_RUN_LIMIT||100)||kind==='plan'&&plans>=Number(process.env.HANDOFFPROOF_DAILY_PLAN_LIMIT||100))throw new Error('The preview has reached its check limit. Please try again later.');
      v.count++;counters.set(key,v);if(kind==='run')runs++;else plans++;
    }
  };
}
