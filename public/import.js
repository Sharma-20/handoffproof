const MAX_FILE=5*1024*1024;
// A template is inert: never attach imported markup, scripts or remote resources to the page.
export function htmlText(html){
 const template=document.createElement('template');template.innerHTML=html;
 const skip=new Set(['SCRIPT','STYLE','NOSCRIPT','IFRAME','OBJECT','EMBED','SVG','TEMPLATE','HEAD']);
 const block=new Set(['P','DIV','LI','H1','H2','H3','H4','H5','H6','TR','SECTION','ARTICLE','BLOCKQUOTE']);
 const walk=node=>{
  if(node.nodeType===3)return node.textContent;
  if(node.nodeType===1&&(skip.has(node.tagName)||node.hasAttribute('hidden')||node.getAttribute('aria-hidden')==='true'))return '';
  if(node.nodeName==='BR')return '\n';
  return [...node.childNodes].map(walk).join('')+(block.has(node.nodeName)?'\n':'');
 };
 return walk(template.content).replace(/[\t ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
export async function readRequirements(file){
 if(file.size>MAX_FILE)throw new Error('Choose a file smaller than 5 MB.');
 const extension=file.name.split('.').pop().toLowerCase();
 if(!['txt','md','html','htm','docx','pdf','eml'].includes(extension))throw new Error('Use TXT, Markdown, HTML, DOCX, PDF or EML. For other formats, paste the text.');
 const buffer=await file.arrayBuffer();
 return new Promise((resolve,reject)=>{
  const worker=new Worker('/import-worker.js',{type:'module'});
  const finish=(error,result)=>{clearTimeout(timer);worker.terminate();error?reject(error):resolve(result);};
  const timer=setTimeout(()=>finish(new Error('This file took too long to read. Try a smaller excerpt or paste the text.')),15000);
  worker.onerror=()=>finish(new Error('Could not read this file. Try a smaller file or paste the text.'));
  worker.onmessage=({data})=>{
   if(data?.channel!=="handoffproof-import")return;
   if(!data.ok)return finish(new Error(data.error));
   try{
    const text=data.kind==='html'?htmlText(data.text):data.text.trim();
    if(!text)throw new Error('No readable text found. Paste the requirements instead.');
    finish(null,{text,warnings:data.warnings});
   }catch(e){finish(e);}
  };
  worker.postMessage({extension,buffer},[buffer]);
 });
}
export function bindImporter(prefix,{onUse,onBusy=()=>{}}){
 const el=id=>document.getElementById(prefix+'-'+id),file=el('file'),preview=el('preview'),message=el('message');
 file.onchange=async()=>{
  const selected=file.files[0];if(!selected)return;
  onBusy(true);el('panel').hidden=true;message.textContent='Reading the file on your device…';
  try{const result=await readRequirements(selected);preview.value=result.text;message.textContent=result.warnings.join(' ');el('name').textContent=selected.name;el('panel').hidden=false;preview.focus();}
  catch(e){message.textContent=e.message;}
  finally{file.value='';onBusy(false);}
 };
 el('use').onclick=()=>{
  const text=preview.value.trim(),lines=text.split('\n').filter(s=>s.trim());
  if(!text||text.length>6000||lines.length>5){message.textContent='Keep 1–5 requirements, one per line, within 6,000 characters. Nothing has been sent or discarded.';preview.focus();return;}
  onUse(text);el('panel').hidden=true;preview.value='';message.textContent='Your reviewed text is in the requirements box. No checks have run yet.';
 };
 el('cancel').onclick=()=>{preview.value='';el('panel').hidden=true;message.textContent='Import discarded. Your existing requirements are unchanged.';};
}
