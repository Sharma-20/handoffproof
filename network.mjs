import https from 'node:https';
import {resolve4} from 'node:dns/promises';
import {isIP} from 'node:net';

export const allowedHosts = () => (process.env.HANDOFFPROOF_ALLOWED_HOSTS || 'witlabs.org,www.witlabs.org').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);

export function publicIPv4(address) {
  if(isIP(address)!==4)return false;
  const [a,b,c]=address.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 || a===169&&b===254 || a===172&&b>=16&&b<=31 ||
    a===192&&(b===168||b===0||b===2) || a===100&&b>=64&&b<=127 || a===198&&(b===18||b===19||b===51&&c===100) || a===203&&b===0&&c===113);
}

export function httpsURL(value) {
  if(typeof value!=='string'||value.length>2048)throw new Error('Enter a public HTTPS website URL.');
  let u;try{u=new URL(value);}catch{throw new Error('Enter a complete HTTPS website URL.');}
  if(u.protocol!=='https:'||u.username||u.password||u.port||isIP(u.hostname)||u.hostname.startsWith('[')||!u.hostname.includes('.'))
    throw new Error('Use a public HTTPS hostname without credentials or a custom port.');
  u.hash='';return u;
}

export function validateTarget(value,hosts=allowedHosts()) {
  const u=httpsURL(value);
  if(!hosts.includes(u.hostname.toLowerCase()))throw new Error(`This preview checks approved sites only: ${hosts.join(', ')}. Ask the operator to add your own staging hostname.`);
  return u.href;
}

// Every browser request is fetched here with a validated, pinned DNS answer.
// The browser never connects directly to a requested external hostname.
export async function fetchPublic(value,{lookup=resolve4,maxBytes=5*1024*1024,agent=false}={}) {
  const u=httpsURL(value),addresses=await lookup(u.hostname);
  if(!addresses.length||addresses.some(a=>!publicIPv4(a)))throw new Error('Private or reserved network destinations are blocked.');
  return new Promise((resolve,reject)=>{
    const req=https.request(u,{method:'GET',agent,lookup:(_host,opts,cb)=>opts.all?cb(null,[{address:addresses[0],family:4}]):cb(null,addresses[0],4),
      headers:{'User-Agent':'HandoffProof/0.3 (website acceptance check)','Accept':'*/*','Accept-Encoding':'identity'}},res=>{
      const chunks=[];let size=0;
      res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes)req.destroy(new Error('Website resource exceeded the size limit.'));else chunks.push(chunk);});
      res.on('error',reject);
      res.on('end',()=>{
        const headers={};
        for(const name of ['content-type','location','content-security-policy','access-control-allow-origin'])if(typeof res.headers[name]==='string')headers[name]=res.headers[name];
        resolve({status:res.statusCode,headers,body:Buffer.concat(chunks)});
      });
    });
    const timer=setTimeout(()=>req.destroy(new Error('Website resource timed out.')),10000);
    req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end();
  });
}

// Keep validated connections and DNS results strictly inside a single report.
// fetchPublic validates every address before using or opening a socket.
export function createRunNetwork() {
  const agent=new https.Agent({keepAlive:true,maxSockets:8,maxFreeSockets:4});
  const dns=new Map();
  const lookup=hostname=>{
    if (!dns.has(hostname)) dns.set(hostname,resolve4(hostname));
    return dns.get(hostname);
  };
  return {
    load:createAssetLoader(url=>fetchPublic(url,{lookup,agent})),
    close:()=>agent.destroy()
  };
}

// Each run gets its own bounded cache. Only share identical public asset GETs.
// Each page still enforces its own destination, request and byte limits.
export function createAssetLoader(fetchOne=fetchPublic) {
  const cache=new Map();
  let stored=0;
  return async (url,type)=>{
    if (!['image','stylesheet','script','font'].includes(type)) return fetchOne(url);
    const key=type+' '+url;
    if (cache.has(key)) return cache.get(key);
    if (cache.size>=80 || stored>=12*1024*1024) return fetchOne(url);
    const pending=fetchOne(url);
    cache.set(key,pending);
    try {
      const resource=await pending;
      if (resource.status!==200 || resource.headers.location ||
          stored+resource.body.length>12*1024*1024) cache.delete(key);
      else stored+=resource.body.length;
      return resource;
    } catch (err) {
      cache.delete(key);
      throw err;
    }
  };
}

export async function installExternalRoutes(context,target,load=createAssetLoader()) {
  let requests=0,bytes=0,blocked=0;
  const origin=new URL(target).origin;
  await context.routeWebSocket('**/*',socket=>{blocked++;socket.close();});
  await context.route('**/*',async route=>{
    try {
      const request=route.request();
      if(request.method()!=='GET'||++requests>100||bytes>25*1024*1024)throw new Error('Request limit.');
      const url=httpsURL(request.url());
      if(request.isNavigationRequest()&&url.origin!==origin)throw new Error('Cross-origin navigation is blocked.');
      const resource=await load(url.href,request.resourceType());
      const result={...resource,headers:{...resource.headers}};
      if(result.headers.location){
        const next=httpsURL(new URL(result.headers.location,url).href);
        if(request.isNavigationRequest()&&next.origin!==origin)throw new Error('Cross-origin redirect is blocked. Use the final website URL.');
        result.headers.location=next.href;
      }
      bytes+=result.body.length;
      await route.fulfill(result);
    }catch {blocked++;await route.abort().catch(()=>{});}
  });
  return ()=>({requests,bytes,blocked});
}
