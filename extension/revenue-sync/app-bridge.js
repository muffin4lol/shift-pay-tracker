(() => {
  if(window.top!==window)return;
  window.addEventListener('message',async event=>{
    const m=event.data;if(event.source!==window||event.origin!==location.origin||m?.channel!=='shiftpay-revenue-request'||!['PING','START','CANCEL','STATUS'].includes(m.type))return;
    if(typeof m.nonce!=='string'||!/^[a-f0-9]{32}$/.test(m.nonce))return;
    try{
      const response=await chrome.runtime.sendMessage({type:m.type,nonce:m.nonce,year:m.year});
      window.postMessage({channel:'shiftpay-revenue-response',nonce:m.nonce,...response},location.origin);
    }catch{window.postMessage({channel:'shiftpay-revenue-response',nonce:m.nonce,type:'ERROR',message:'Extension disconnected. Reload the extension and this page.'},location.origin);}
  });
})();
