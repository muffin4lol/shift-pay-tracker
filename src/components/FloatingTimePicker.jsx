import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Clock3} from 'lucide-react';

const HOURS=Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
const MINUTES=Array.from({length:60},(_,i)=>String(i).padStart(2,'0'));

export default function FloatingTimePicker({value:controlled,defaultValue='09:00',onChange,name,id,ariaLabel,disabled=false}){
  const isControlled=controlled!==undefined;
  const [inner,setInner]=useState(defaultValue);
  const value=isControlled?controlled:inner;
  const [open,setOpen]=useState(false);
  const [pos,setPos]=useState({top:0,left:0,width:184});
  const [isDark,setIsDark]=useState(false);
  const [portalHost,setPortalHost]=useState(null);
  const triggerRef=useRef(null);
  const popRef=useRef(null);
  const hourListRef=useRef(null);
  const minListRef=useRef(null);
  const dialogId=useId();

  useEffect(()=>{if(!isControlled)setInner(defaultValue);},[defaultValue,isControlled]);

  const safe=/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'09:00';
  const [hour,minute]=safe.split(':');

  function setTime(h,m){
    const next=`${h}:${m}`;
    if(!isControlled)setInner(next);
    onChange?.(next);
  }

  function measure(){
    const rect=triggerRef.current?.getBoundingClientRect();
    if(!rect)return;
    const popW=Math.min(Math.max(184,rect.width),window.innerWidth-24);
    const popH=296;
    let left=rect.left;
    if(left+popW>window.innerWidth-12)left=Math.max(12,window.innerWidth-popW-12);
    if(left<12)left=12;
    let top=rect.bottom+6;
    if(top+popH>window.innerHeight-12&&rect.top>popH+12)top=rect.top-popH-6;
    else if(top+popH>window.innerHeight-12)top=Math.max(12,window.innerHeight-popH-12);
    setPos({top,left,width:popW});
    setIsDark(!!triggerRef.current?.closest('.app.dark, .account-screen.dark'));
    setPortalHost(triggerRef.current?.closest('dialog')||document.body);
  }

  function openPicker(){
    if(disabled)return;
    window.dispatchEvent(new CustomEvent('shiftpay:popover-open',{detail:dialogId}));
    measure();
    setOpen(true);
  }
  function closePicker(restoreFocus=false){
    setOpen(false);
    if(restoreFocus)requestAnimationFrame(()=>triggerRef.current?.focus());
  }

  useEffect(()=>{
    if(!open)return;
    requestAnimationFrame(()=>{
      hourListRef.current?.querySelector('.tp-item.is-selected')?.scrollIntoView({block:'center'});
      minListRef.current?.querySelector('.tp-item.is-selected')?.scrollIntoView({block:'center'});
    });
    const onDown=e=>{
      if(triggerRef.current?.contains(e.target)||popRef.current?.contains(e.target))return;
      closePicker(false);
    };
    const onKey=e=>{if(e.key==='Escape'){e.stopPropagation();closePicker(true);}};
    const onOther=e=>{if(e.detail!==dialogId)closePicker(false);};
    const onReposition=()=>measure();
    document.addEventListener('mousedown',onDown);
    document.addEventListener('keydown',onKey,true);
    window.addEventListener('shiftpay:popover-open',onOther);
    window.addEventListener('resize',onReposition);
    window.addEventListener('scroll',onReposition,true);
    return()=>{
      document.removeEventListener('mousedown',onDown);
      document.removeEventListener('keydown',onKey,true);
      window.removeEventListener('shiftpay:popover-open',onOther);
      window.removeEventListener('resize',onReposition);
      window.removeEventListener('scroll',onReposition,true);
    };
  },[open,dialogId]);

  const popover=open&&portalHost&&createPortal(
    <div
      id={dialogId}
      ref={popRef}
      role="dialog"
      aria-label={ariaLabel?`${ariaLabel} picker`:'Time picker'}
      className={'tp-popover'+(isDark?' is-dark':'')}
      style={{top:pos.top,left:pos.left,width:pos.width}}
    >
      <div className="tp-labels" aria-hidden="true"><span>Hour</span><span>Min</span></div>
      <div className="tp-cols">
        <div className="tp-col" ref={hourListRef} role="listbox" aria-label="Hour">
          {HOURS.map(h=><button
            key={h}
            type="button"
            role="option"
            aria-selected={h===hour}
            className={'tp-item'+(h===hour?' is-selected':'')}
            onClick={()=>setTime(h,minute)}
          >{h}</button>)}
        </div>
        <div className="tp-col" ref={minListRef} role="listbox" aria-label="Minute">
          {MINUTES.map(m=><button
            key={m}
            type="button"
            role="option"
            aria-selected={m===minute}
            className={'tp-item'+(m===minute?' is-selected':'')}
            onClick={()=>setTime(hour,m)}
          >{m}</button>)}
        </div>
      </div>
      <div className="tp-footer">
        <span className="tp-value">{safe}</span>
        <button type="button" className="tp-done" onClick={()=>closePicker(true)}>Done</button>
      </div>
    </div>,
    portalHost
  );

  return <div className={'tp-field'+(open?' is-open':'')}>
    {name&&<input type="hidden" name={name} value={safe}/>}
    <button
      id={id}
      ref={triggerRef}
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open?dialogId:undefined}
      className="tp-trigger"
      onClick={()=>open?closePicker(false):openPicker()}
    >
      <span>{safe}</span>
      <Clock3 size={15} className="tp-icon" aria-hidden="true"/>
    </button>
    {popover}
  </div>;
}
