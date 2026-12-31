import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Calendar,ChevronLeft,ChevronRight} from 'lucide-react';
import {today,addDays} from '../pay.js';

const WEEKDAYS=['Mo','Tu','We','Th','Fr','Sa','Su'];
const monthLabel=(year,month)=>new Intl.DateTimeFormat('en-IE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month,1)));
const prettyLong=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-IE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dmy=iso=>iso?`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`:'';
const pad2=n=>String(n).padStart(2,'0');
const makeIso=(y,m,d)=>`${y}-${pad2(m+1)}-${pad2(d)}`;

function parseMonth(iso){
  const ref=iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?iso:today();
  return {year:Number(ref.slice(0,4)),month:Number(ref.slice(5,7))-1};
}

function buildGrid(year,month){
  const first=new Date(Date.UTC(year,month,1));
  const offset=(first.getUTCDay()+6)%7; // Monday = 0
  const startIso=addDays(makeIso(year,month,1),-offset);
  const lastDay=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  const totalCells=Math.ceil((offset+lastDay)/7)*7;
  return Array.from({length:totalCells},(_,i)=>{
    const iso=addDays(startIso,i);
    const inMonth=Number(iso.slice(5,7))-1===month&&Number(iso.slice(0,4))===year;
    return {iso,day:Number(iso.slice(8,10)),inMonth};
  });
}

export default function FloatingDatePicker({value:controlled,defaultValue='',onChange,roleLabel='Date',ariaLabel,ariaInvalid=false,ariaDescribedBy,name,id,disabled=false,placeholder='dd/mm/yyyy'}){
  const isControlled=controlled!==undefined;
  const [inner,setInner]=useState(defaultValue);
  const value=isControlled?controlled:inner;
  const [open,setOpen]=useState(false);
  const [view,setView]=useState(()=>parseMonth(value));
  const [focusIso,setFocusIso]=useState(()=>value||today());
  const [pos,setPos]=useState({top:0,left:0,width:347});
  const [isDark,setIsDark]=useState(false);
  const [portalHost,setPortalHost]=useState(null);
  const triggerRef=useRef(null);
  const popRef=useRef(null);
  const dialogId=useId();

  useEffect(()=>{if(!isControlled)setInner(defaultValue);},[defaultValue,isControlled]);

  const days=useMemo(()=>buildGrid(view.year,view.month),[view.year,view.month]);

  function measure(){
    const rect=triggerRef.current?.getBoundingClientRect();
    if(!rect)return;
    const popW=Math.min(347,window.innerWidth-24);
    const popH=360;
    let left=rect.left;
    if(left+popW>window.innerWidth-12)left=Math.max(12,window.innerWidth-popW-12);
    if(left<12)left=12;
    let top=rect.bottom+8;
    if(top+popH>window.innerHeight-12&&rect.top>popH+12)top=rect.top-popH-8;
    else if(top+popH>window.innerHeight-12)top=Math.max(12,window.innerHeight-popH-12);
    setPos({top,left,width:popW});
    setIsDark(!!triggerRef.current?.closest('.app.dark, .account-screen.dark'));
    setPortalHost(triggerRef.current?.closest('dialog')||document.body);
  }

  function openPicker(){
    if(disabled)return;
    window.dispatchEvent(new CustomEvent('shiftpay:popover-open',{detail:dialogId}));
    const initial=value||today();
    setView(parseMonth(initial));
    setFocusIso(initial);
    measure();
    setOpen(true);
  }
  function closePicker(restoreFocus=false){
    setOpen(false);
    if(restoreFocus)requestAnimationFrame(()=>triggerRef.current?.focus());
  }
  function pick(iso){
    if(!isControlled)setInner(iso);
    onChange?.(iso);
    closePicker(true);
  }
  function shiftMonth(delta){
    setView(v=>{
      const d=new Date(Date.UTC(v.year,v.month+delta,1));
      return {year:d.getUTCFullYear(),month:d.getUTCMonth()};
    });
  }

  useEffect(()=>{
    if(!open)return;
    const onDown=e=>{
      if(triggerRef.current?.contains(e.target)||popRef.current?.contains(e.target))return;
      closePicker(false);
    };
    const onKey=e=>{
      if(e.key==='Escape'){e.stopPropagation();closePicker(true);}
    };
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
  },[open]);

  function onGridKeyDown(e){
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
    if(step!==undefined){
      e.preventDefault();
      const next=addDays(focusIso,step);
      setFocusIso(next);
      setView(parseMonth(next));
      return;
    }
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      pick(focusIso);
    }
  }

  const todayIso=today();
  const footerText=value?`${roleLabel}: ${prettyLong(value)}`:'Choose a date';

  const popover=open&&portalHost&&createPortal(
    <div
      id={dialogId}
      ref={popRef}
      role="dialog"
      aria-label={`${roleLabel} picker`}
      className={'fp-popover'+(isDark?' is-dark':'')}
      style={{top:pos.top,left:pos.left,width:pos.width}}
    >
      <div className="fp-header">
        <button type="button" className="fp-nav" aria-label="Previous month" onClick={()=>shiftMonth(-1)}><ChevronLeft size={16}/></button>
        <strong className="fp-month">{monthLabel(view.year,view.month)}</strong>
        <button type="button" className="fp-nav" aria-label="Next month" onClick={()=>shiftMonth(1)}><ChevronRight size={16}/></button>
      </div>
      <div className="fp-weekdays" aria-hidden="true">{WEEKDAYS.map(w=><span key={w}>{w}</span>)}</div>
      <div className="fp-grid" role="grid" onKeyDown={onGridKeyDown}>
        {days.map(cell=>{
          const isSelected=cell.iso===value;
          const isToday=cell.iso===todayIso;
          const isFocused=cell.iso===focusIso;
          return <button
            key={cell.iso}
            type="button"
            className={'fp-day'+(!cell.inMonth?' is-out':'')+(isSelected?' is-selected':'')+(isToday?' is-today':'')+(isFocused?' is-focused':'')}
            aria-label={prettyLong(cell.iso)}
            aria-pressed={isSelected}
            onClick={()=>pick(cell.iso)}
          >{cell.day}</button>;
        })}
      </div>
      <div className="fp-footer">
        <span className="fp-status">{footerText}</span>
        <button type="button" className="fp-cancel" onClick={()=>closePicker(true)}>Cancel</button>
      </div>
    </div>,
    portalHost
  );

  return <div className={'fp-field'+(open?' is-open':'')}>
    {name&&<input type="hidden" name={name} value={value}/>}
    <button
      id={id}
      ref={triggerRef}
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open?dialogId:undefined}
      aria-invalid={ariaInvalid||undefined}
      aria-describedby={ariaDescribedBy}
      className={'fp-trigger'+(!value?' is-placeholder':'')+(ariaInvalid?' is-invalid':'')}
      onClick={()=>open?closePicker(false):openPicker()}
    >
      <span>{value?dmy(value):placeholder}</span>
      <Calendar size={16} className="fp-icon" aria-hidden="true"/>
    </button>
    {popover}
  </div>;
}
