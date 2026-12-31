import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist';
import workerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
GlobalWorkerOptions.workerSrc=workerURL;
// Reconstruct spatial rows; PDF content stream order need not match reading order.
export function textLines(items){
  const rows=[];
  for(const item of items){
    if(typeof item.str!=='string'||!item.str.trim())continue;
    const x=item.transform[4],y=item.transform[5];
    let row=rows.find(r=>Math.abs(r.y-y)<=2);if(!row){row={y,items:[]};rows.push(row);}row.items.push({x,text:item.str});
  }
  return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ')).join('\n');
}
export async function readPayslipPdf(file){
  if(!file||file.size>10_000_000||file.size===0)throw Error('Choose a PDF smaller than 10 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw Error('This file is not a valid PDF.');
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const fingerprint=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const task=getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
  const timeout=setTimeout(()=>void task.destroy(),20000);
  try{
    const pdf=await task.promise;
    if(pdf.numPages>10)throw Error('Use a single payslip PDF with no more than 10 pages.');
    let text='';
    for(let page=1;page<=pdf.numPages;page++){
      const p=await pdf.getPage(page),content=await p.getTextContent();text+=textLines(content.items)+'\n';p.cleanup();
      if(text.length>200000)throw Error('PDF contains too much text.');
    }
    if(text.trim().length<15)throw Error('This looks like a scanned PDF. Text recognition is not available yet; record the payout manually.');
    return {text,fingerprint};
  }catch(error){
    if(error.name==='PasswordException')throw Error('Password-protected PDF: unlock a copy on your device, then try again.');
    if(/scanned PDF|too much text|10 pages/.test(error.message))throw error;
    throw Error('Could not read this PDF. Try a text-based payslip PDF or record the payout manually.');
  }finally{clearTimeout(timeout);await task.destroy();}
}
