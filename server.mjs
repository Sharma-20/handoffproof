import http from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {sampleBrief,compareReports,validateChecks} from './planner.mjs';
import {createPlanner} from './ai-planner.mjs';
import {loadReport,listReports,saveReport,reportHTML,nextAction,reportIdPattern} from './reports.mjs';
import {runChecks} from './runner.mjs';
import {allowedHosts,validateTarget} from './network.mjs';
import {createAccess} from './access.mjs';
const root=dirname(fileURLToPath(import.meta.url));
export function fixture(version) {
 const fixed=version==='fixed';
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Northstar Studio · Test fixture</title><style>body{margin:0;background:#f5f1e7;color:#162d30;font:18px system-ui}main{max-width:900px;margin:auto;padding:32px}nav{font-weight:800;letter-spacing:2px}h1{font-size:clamp(35px,7vw,74px);max-width:680px;line-height:1.05}p{line-height:1.6}a{display:inline-block;padding:16px 24px;background:#164d48;color:white;border-radius:8px}section{margin-top:60px;padding:24px;background:white;border-radius:16px}input{display:block;box-sizing:border-box;max-width:100%;padding:15px;margin:12px 0;border:1px solid #aaa;border-radius:6px}footer{margin-top:30px;font-size:13px}.strip{${fixed?'max-width:100%':'width:900px'};padding:20px;box-sizing:border-box;background:#e6c987}.hidden{display:none}</style><main><nav>NORTHSTAR / STUDIO</nav><p>Independent design for growing businesses.</p><h1>${fixed?'Website design':'A brighter digital presence.'}</h1>${fixed?'':'<h2 class="hidden">Website design</h2>'}<p>Thoughtful websites. Built around your next chapter.</p><a href="${fixed?'#contact':'#missing'}">Request a quote</a><section><h2>Made for your next step</h2><div class="strip">Strategy · Design · Development · Launch</div></section><section id="contact"><h2>Tell us what you are building</h2><form onsubmit="event.preventDefault()"><label for="email">Email</label><input id="email" type="email" ${fixed?'required':''} placeholder="you@example.com"><button type="submit">Send request</button></form></section><footer>HandoffProof controlled fixture · ${fixed?'Corrected':'Deliberately broken'} · No emails sent</footer></main></html>`;
}
export function createApp({dataDir=join(root,'data'),planner=createPlanner(),access=createAccess()}={}) {
 let busy=false,planning=false;
 const plans=new Map();
 return http.createServer(async(req,res)=>{
  const send=(status,data,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});res.end(req.method==='HEAD'?undefined:type==='application/json'?JSON.stringify(data):data);};
  try {
   let identity;try{identity=access.identify(req,res);}catch(e){return send(403,{error:e.message});}
   const {owner,origin}=identity,storeDir=owner?join(dataDir,owner):dataDir;
   const path=new URL(req.url,origin).pathname;
   if(['GET','HEAD'].includes(req.method) && path==='/health')return send(200,{ok:true});
   if(['GET','HEAD'].includes(req.method) && path==='/api/config')return send(200,{sampleBrief,planner:planner.info,runner:'Chromium',externalTargets:true,allowedHosts:allowedHosts()});
   if(['GET','HEAD'].includes(req.method) && path==='/api/reports')return send(200,{reports:await listReports(storeDir)});
   if(['GET','HEAD'].includes(req.method) && path.startsWith('/api/reports/'))return send(200,await loadReport(storeDir,path.slice('/api/reports/'.length)));
   if(['GET','HEAD'].includes(req.method) && path.startsWith('/reports/'))return send(200,reportHTML(await loadReport(storeDir,path.slice('/reports/'.length))),'text/html; charset=utf-8');
   if(['GET','HEAD'].includes(req.method) && /^\/fixture\/(broken|fixed)$/.test(path))return send(200,fixture(path.split('/').pop()),'text/html; charset=utf-8');
   if(['GET','HEAD'].includes(req.method) && /^\/evidence\/[a-f0-9-]{36}\/(?:[1-5]\.png|report\.json)$/.test(path)){
    const parts=path.split('/'); const file=await readFile(join(storeDir,parts[2],parts[3]));
    return send(200,file,path.endsWith('.png')?'image/png':'application/octet-stream');
   }
   if(['GET','HEAD'].includes(req.method) && ['/', '/app.js','/style.css','/import.js','/import-worker.js','/pdf.worker.mjs'].includes(path)){
    const file=path==='/'?'index.html':path.slice(1);return send(200,await readFile(join(root,'public',file)),/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');
   }
   if(req.method!=='POST' || !['/api/plan','/api/run'].includes(path))return send(404,{error:'Not found'});
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
   let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>20000)return send(413,{error:'Request too large'});}
   const payload=JSON.parse(body);
   if(path==='/api/plan'){
    if(planning)return send(409,{error:'A brief is already being prepared. Try again shortly.'});
    if(payload.mode==='asi' && payload.allowAI!==true)return send(400,{error:'Confirm that this brief can be sent to ASI:One first.'});
    access.charge(owner,'plan');planning=true;
    try{
     const plan=await planner.plan(payload.brief,payload.mode||'rules');
     const planId=randomUUID();
     for(const [id,p] of plans)if(Date.now()-p.created>30*60*1000)plans.delete(id);
     if(plans.size>=200)plans.delete(plans.keys().next().value);
     plans.set(planId,{...plan,owner,created:Date.now()});
     return send(200,{...plan,planId});
    }finally{planning=false;}
   }
   if(payload.confirmed!==true)return send(400,{error:'Review and confirm the checks first.'});
   if(payload.version==='external'){
    if(payload.authorized!==true)return send(400,{error:'Confirm that you own this website or have permission to test it.'});
    payload.targetUrl=validateTarget(payload.targetUrl);
   }
   if(busy)return send(409,{error:'Another run is in progress. Try again shortly.'});
   const checks=validateChecks(payload.checks);
   let plan;
   if(payload.planId){
    plan=plans.get(payload.planId);
    if(!plan || plan.owner!==owner || Date.now()-plan.created>30*60*1000)return send(400,{error:'This plan expired. Prepare and review the checks again.'});
    if(checks.length!==plan.checks.length || checks.some((c,i)=>c.source!==plan.checks[i].source))return send(400,{error:'The source requirements changed. Prepare the brief again.'});
   }
   let previous;
   if(payload.previousId){
    if(!reportIdPattern.test(payload.previousId))return send(400,{error:'Invalid previous report.'});
    previous=await loadReport(storeDir,payload.previousId);
   }
   access.charge(owner,'run');busy=true;
   try{
    await mkdir(storeDir,{recursive:true});
    const fixtureOrigin=`http://127.0.0.1:${req.socket.localPort}`;
    const report=await runChecks({baseUrl:fixtureOrigin,version:payload.version,targetUrl:payload.targetUrl,checks,dataDir:storeDir});
    report.planner=plan?.planner||{mode:'manual',label:'User-supplied checklist'};
    report.confirmedAt=new Date().toISOString();
    report.results=report.results.map(r=>({...r,nextAction:nextAction(r)}));
    if(previous){report.previousId=previous.id;report.comparison=compareReports(previous,report);if(!plan&&report.comparison.comparable&&previous.planner)report.planner={...previous.planner,label:previous.planner.label+' · reused approved checklist'};}
    await saveReport(storeDir,report);
    return send(200,report);
   }finally{busy=false;}
  }catch(e){return send(e.code==='ENOENT'?404:400,{error:e.code==='ENOENT'?'Report not found in this session.':e.message.split('\n')[0]});}
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4387);createApp().listen(port,'127.0.0.1',()=>console.log(`HandoffProof: http://127.0.0.1:${port}`));
}
