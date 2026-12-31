import React,{useEffect,useRef,useState} from 'react';
import {revenueRequest} from './revenueBackend.js';

export default function RevenueLogin({session}){
  const [image,setImage]=useState(''),[error,setError]=useState(''),[paused,setPaused]=useState(false),keyboard=useRef(null),imageRef=useRef(null),sequence=useRef(Promise.resolve()),live=useRef(true),inputAbort=useRef(new AbortController());
  useEffect(()=>{live.current=true;inputAbort.current=new AbortController();return()=>{live.current=false;inputAbort.current.abort();};},[]);
  useEffect(()=>{
    if(!session.interactive)return;let disposed=false,url='',timer,abort=new AbortController();
    const frame=async()=>{
      try{const blob=await revenueRequest(`/${session.id}/frame`,{binary:true,signal:abort.signal});if(disposed)return;const next=URL.createObjectURL(blob);if(url)URL.revokeObjectURL(url);url=next;setImage(next);setError('');}
      catch(e){if(!disposed)setError(e.message);}
      if(!disposed)timer=setTimeout(frame,1000);
    };void frame();return()=>{disposed=true;clearTimeout(timer);abort.abort();if(url)URL.revokeObjectURL(url);};
  },[session.id,session.interactive]);
  const send=(body,force=false)=>{if((paused&&!force)||!session.interactive)return;sequence.current=sequence.current.catch(()=>{}).then(()=>{if(live.current)return revenueRequest(`/${session.id}/input`,{method:'POST',body,signal:inputAbort.current.signal});}).catch(e=>{if(live.current)setError(e.message);});};
  function key(event){
    if(paused)return;
    if(event.key==='Escape'){event.preventDefault();setPaused(true);return;}
    const special=['Tab','Enter','Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a'){event.preventDefault();send({type:'key',key:'ControlOrMeta+A'});}
    else if(special.includes(event.key)){event.preventDefault();send({type:'key',key:event.key==='Tab'&&event.shiftKey?'Shift+Tab':event.key});}
    else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.isComposing){event.preventDefault();send({type:'text',text:event.key});}
  }
  if(!session.interactive)return <p>Login controls are closed while the backend reads payroll records.</p>;
  return <section className="revenue-login" aria-label="Private Revenue login browser">
    <p><strong>Revenue browser on the sync server</strong> · {session.origin||'Opening Revenue…'}</p>
    <p>Your keystrokes and login session pass through this backend to Revenue. They are processed temporarily, not deliberately saved or logged. Use Revenue credentials or the MyGovID login option. MyGovID support is experimental and still needs a complete live login test. Complete verification yourself.</p>
    <p>Click a field in the browser image, then type. Use Tab to move between fields. Use the buttons below to scroll Revenue; scrolling this page does not control Revenue. Escape releases keyboard control. On a phone, use the typing box below the image.</p>
    {image?<img ref={imageRef} src={image} alt="Live private Revenue browser" tabIndex={0} role="application" aria-label="Revenue login controls; Escape exits keyboard capture" onKeyDown={key} onClick={event=>{setPaused(false);const box=event.currentTarget.getBoundingClientRect();event.currentTarget.focus({preventScroll:true});send({type:'click',x:(event.clientX-box.left)*1100/box.width,y:(event.clientY-box.top)*800/box.height},true);}}/>:<p role="status">Opening login view…</p>}
    <div className="revenue-controls"><button type="button" onClick={()=>send({type:'scroll',delta:-450},true)}>Scroll Revenue up</button><button type="button" onClick={()=>send({type:'scroll',delta:450},true)}>Scroll Revenue down</button></div>
    <label>Keyboard input for mobile or paste (tap a Revenue field first)<input ref={keyboard} type="password" autoComplete="off" aria-label="Type into the selected Revenue field" onFocus={()=>setPaused(false)} onChange={event=>{const text=event.target.value;event.target.value='';if(text)send({type:'text',text});}} onKeyDown={event=>{if(['Enter','Tab','Backspace','Delete'].includes(event.key))key(event);}}/></label>
    {paused&&<button onClick={()=>{setPaused(false);imageRef.current?.focus();}}>Resume keyboard control</button>}
    {error&&<p role="alert" className="error">{error}</p>}
  </section>;
}
