// Local-only browser test harness. Never served by the production application.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createApp} from '../server.mjs';
const app=createApp();app.listen(4411,'127.0.0.1');
let probes=0;
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/qa/probe'){probes++;res.end('probe');return;}
 if(path==='/qa/probes'){res.end(String(probes));return;}
 if(path==='/qa'){res.setHeader('Content-Type','text/html');res.end(await readFile(new URL('../test/import-qa.html',import.meta.url)));return;}
 if(/^\/qa\/fixtures\/[\w.-]+$/.test(path)){try{res.end(await readFile(new URL('../test/fixtures/import/'+path.split('/').pop(),import.meta.url)));}catch{res.statusCode=404;res.end();}return;}
 const upstream=http.request({hostname:'127.0.0.1',port:4411,path:req.url,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});req.pipe(upstream);
}).listen(4410,'127.0.0.1',()=>console.log('Import QA: http://127.0.0.1:4410/qa'));
