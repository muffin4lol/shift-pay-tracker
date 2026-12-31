import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronDown,ChevronUp} from 'lucide-react';

export default function FloatingSelect({name,value:controlled,defaultValue='',onChange,options,placeholder='Select an option',required=false,ariaLabel,id,disabled=false,compact=false}){
  const isControlled=controlled!==undefined;
  const [inner,setInner]=useState(defaultValue);
  const value=isControlled?controlled:inner;
  const [open,setOpen]=useState(false);
  const [pos,setPos]=useState({top:0,left:0,minWidth:120,isUp:false});
  const [isDark,setIsDark]=useState(false);
  const [portalHost,setPortalHost]=useState(null);
  const [activeIndex,setActiveIndex]=useState(-1);
  const rootRef=useRef(null);
  const triggerRef=useRef(null);
  const listRef=useRef(null);
  const listId=useId();
  const normalized=options.map(o=>typeof o==='string'?{value:o,label:o}:o);
  const selectedIndex=normalized.findIndex(o=>o.value===value);
  const selected=selectedIndex>=0?normalized[selectedIndex]:null;

  useEffect(()=>{if(!isControlled)setInner(defaultValue);},[defaultValue,isControlled]);

  function measure(){
    const rect=triggerRef.current?.getBoundingClientRect();
    if(!rect)return;
    const estH=Math.min(240,normalized.length*42+16);
    const minW=Math.max(rect.width,compact?112:rect.width);
    const maxW=window.innerWidth-24;
    const w=Math.min(minW,maxW);
    let left=rect.left;
    if(left+w>window.innerWidth-12)left=Math.max(12,window.innerWidth-w-12);
    if(left<12)left=12;
    const spaceBelow=window.innerHeight-rect.bottom-12;
    const isUp=spaceBelow<estH&&rect.top>estH+12;
    const top=isUp?Math.max(12,rect.top-estH-6):rect.bottom+6;
    setPos({top,left,width:w,isUp,bottom:isUp?window.innerHeight-rect.top+6:undefined});
    setIsDark(!!triggerRef.current?.closest('.app.dark, .account-screen.dark'));
    setPortalHost(triggerRef.current?.closest('dialog')||document.body);
  }

  function openMenu(){
    if(disabled)return;
    window.dispatchEvent(new CustomEvent('shiftpay:popover-open',{detail:listId}));
    measure();
    setActiveIndex(selectedIndex>=0?selectedIndex:0);
    setOpen(true);
  }
  function closeMenu(restoreFocus=false){
    setOpen(false);
    if(restoreFocus)requestAnimationFrame(()=>triggerRef.current?.focus());
  }
  function selectOption(opt){
    if(!isControlled)setInner(opt.value);
    onChange?.(opt.value);
    closeMenu(true);
  }

  useEffect(()=>{
    if(!open)return;
    const onDown=e=>{
      if(rootRef.current?.contains(e.target)||listRef.current?.contains(e.target))return;
      closeMenu(false);
    };
    const onKey=e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu(true);}};
    const onOther=e=>{if(e.detail!==listId)closeMenu(false);};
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
  },[open,normalized.length]);

  function handleKeyDown(e){
    if(disabled)return;
    if(!open){
      if(['Enter',' ','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openMenu();}
      return;
    }
    if(e.key==='ArrowDown'){e.preventDefault();setActiveIndex(i=>(i+1)%normalized.length);}
    else if(e.key==='ArrowUp'){e.preventDefault();setActiveIndex(i=>(i-1+normalized.length)%normalized.length);}
    else if(e.key==='Home'){e.preventDefault();setActiveIndex(0);}
    else if(e.key==='End'){e.preventDefault();setActiveIndex(normalized.length-1);}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(activeIndex>=0&&normalized[activeIndex])selectOption(normalized[activeIndex]);}
    else if(e.key==='Tab'){closeMenu(false);}
  }

  const menu=open&&portalHost&&createPortal(
    <ul
      id={listId}
      ref={listRef}
      role="listbox"
      className={'fs-menu is-portal'+(isDark?' is-dark':'')+(pos.isUp?' is-up':'')}
      style={pos.isUp?{left:pos.left,bottom:pos.bottom,width:pos.width}:{left:pos.left,top:pos.top,width:pos.width}}
      tabIndex={-1}
    >
      {normalized.map((opt,idx)=>{
        const isSelected=opt.value===value;
        const isFocused=idx===activeIndex;
        return <li
          key={String(opt.value)}
          id={`${listId}-opt-${idx}`}
          role="option"
          aria-selected={isSelected}
          className={'fs-option'+(isSelected?' is-selected':'')+(isFocused?' is-focused':'')}
          onMouseEnter={()=>setActiveIndex(idx)}
          onMouseDown={e=>{e.preventDefault();selectOption(opt);}}
        >
          <span>{opt.label}</span>
          {isSelected&&<Check size={14} className="fs-check" aria-hidden="true"/>}
        </li>;
      })}
    </ul>,
    portalHost
  );

  return <div className={'floating-select'+(compact?' is-compact':'')+(open?' is-open':'')} ref={rootRef}>
    {name&&<input className="fs-hidden-input" tabIndex={-1} aria-hidden="true" name={name} value={value} required={required} onChange={()=>{}}/>}
    <button
      id={id}
      ref={triggerRef}
      type="button"
      role="combobox"
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={open&&activeIndex>=0?`${listId}-opt-${activeIndex}`:undefined}
      disabled={disabled}
      className={'fs-trigger'+(compact?' is-compact':'')+(!selected?' is-placeholder':'')}
      onClick={()=>open?closeMenu(false):openMenu()}
      onKeyDown={handleKeyDown}
    >
      <span className="fs-label">{selected?selected.label:placeholder}</span>
      {open?<ChevronUp size={15} className="fs-chevron" aria-hidden="true"/>:<ChevronDown size={15} className="fs-chevron" aria-hidden="true"/>}
    </button>
    {menu}
  </div>;
}
