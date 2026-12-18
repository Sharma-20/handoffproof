import mammoth from 'mammoth/mammoth.browser.js';
import PostalMime from 'postal-mime';
import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/build/pdf.mjs';
GlobalWorkerOptions.workerSrc='/pdf.worker.mjs';
const MAX_TEXT=50000;
self.onmessage=async({data:{extension,buffer}})=>{
 try{
  let text='',kind='text',warnings=[];
  if(extension==='docx'){
   const result=await mammoth.extractRawText({arrayBuffer:buffer});text=result.value;
   warnings.push('Formatting, images and comments are not included. Check the extracted text against the document.');
   if(result.messages.length)warnings.push('The document parser reported content it could not fully interpret.');
  }else if(extension==='pdf'){
   const task=getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:false});
   let rejectPassword;const passwordFailure=new Promise((_,reject)=>{rejectPassword=reject;});
   task.onPassword=()=>{rejectPassword(new Error('Password-protected PDFs are not supported. Upload an unlocked copy or paste the text.'));};
   try{
    const pdf=await Promise.race([task.promise,passwordFailure]);
    if(pdf.numPages>20)throw new Error('Use a PDF with no more than 20 pages.');
    for(let n=1;n<=pdf.numPages;n++){
     const content=await(await pdf.getPage(n)).getTextContent();
     const page=content.items.map(x=>x.str===undefined?'':x.str+(x.hasEOL?'\n':' ')).join('');
     if(!page.trim())warnings.push(`Page ${n} has no readable text; images and scans are not extracted.`);
     text+=page+'\n\n';if(text.length>MAX_TEXT)throw new Error('This file contains too much text. Upload a shorter excerpt.');
    }
    warnings.push('Check reading order and tables against the PDF. Images are not included.');
   }finally{await task.destroy().catch(()=>{});}
  }else if(extension==='eml'){
   const mail=await PostalMime.parse(buffer,{maxNestingDepth:30,maxHeadersSize:100000,maxRfc822NestingDepth:0});
   text=mail.text||mail.html||'';kind=mail.text?'text':'html';
   warnings.push('Email body only. Headers and attachments are not imported; remove signatures and quoted replies before continuing.');
  }else{
   text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);kind=['html','htm'].includes(extension)?'html':'text';
  }
  if(text.length>MAX_TEXT)throw new Error('This file contains too much text. Upload a shorter excerpt.');
  if(!text.trim())throw new Error('No readable text found. Paste the requirements instead; scanned documents need OCR.');
  self.postMessage({channel:"handoffproof-import",ok:true,text,kind,warnings});
 }catch(error){self.postMessage({channel:"handoffproof-import",ok:false,error:error?.message||String(error)||'Could not read this file. Paste the requirements instead.'});}
};
