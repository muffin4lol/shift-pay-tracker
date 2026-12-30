(() => {
  if(window.top!==window)return;
  const {normalize,parseTable}=globalThis.ShiftpayRevenueParser;
  let context=null,busy=false,armed=false,lastAction='',lastCollected='',blocked=false;
  const host=document.createElement('div');host.id='shiftpay-revenue-helper';
  const shadow=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');style.textContent=':host{position:fixed;bottom:16px;right:16px;z-index:2147483647;font:14px Arial,sans-serif;color:#263b35}section{background:white;border:2px solid #254e41;box-shadow:0 6px 30px #0003;border-radius:12px;padding:18px;width:340px;max-width:85vw}h2{font-size:17px;margin:0 0 8px}p{line-height:1.5}button{background:#254e41;color:white;border:0;padding:10px;border-radius:6px;margin:4px 5px 0 0;cursor:pointer}button:disabled{opacity:.5}small{display:block;line-height:1.5;color:#56685e}';shadow.append(style);
  const panel=document.createElement('section'),title=document.createElement('h2'),message=document.createElement('p'),note=document.createElement('small');
  title.textContent='Shiftpay payroll sync · Prototype';note.textContent='Log in yourself. Reads payroll pages only; no tax changes are submitted. Choose each employer if prompted.';
  panel.append(title,message,note);shadow.append(panel);
  const send=async m=>{const r=await chrome.runtime.sendMessage(m);if(r?.type==='ERROR')throw Error(r.message);return r;};
  const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){blocked=true;message.textContent=e.message;}finally{b.disabled=false;}};panel.append(b);return b;};
  button('Continue / retry',async()=>{await send({type:'ARM'});armed=true;blocked=false;lastAction='';await step();});
  button('Collect this page',async()=>{blocked=false;await collect();});
  button('Finish & review in Shiftpay',async()=>{const r=await send({type:'FINISH'});message.textContent=r.message;armed=false;blocked=true;});
  button('Cancel',async()=>{await send({type:'STOP'});host.remove();armed=false;});
  const visible=element=>element.getClientRects().length>0&&!element.disabled&&element.getAttribute('aria-disabled')!=='true';
  const controls=()=>[...document.querySelectorAll('a,button')].filter(visible);
  function metadata(label){
    const nodes=[...document.querySelectorAll('dt,th,strong,b,label,span,p')];
    const found=nodes.find(n=>normalize(n.textContent).toLowerCase()===label.toLowerCase());if(!found)return '';
    const tr=found.closest('tr');if(tr){const cells=[...tr.querySelectorAll('td')];if(cells.length)return normalize(cells.at(-1).textContent);}
    if(found.nextElementSibling){const value=normalize(found.nextElementSibling.textContent);if(value&&value.length<=160)return value;}
    const parent=found.parentElement;if(!parent)return '';
    const remainder=normalize(parent.textContent).slice(normalize(found.textContent).length).trim();
    if(remainder&&remainder.length<=160)return remainder;
    const sibling=parent.nextElementSibling;return sibling?normalize(sibling.textContent):'';
  }
  function payrollTable(){return [...document.querySelectorAll('table')].find(t=>{const text=normalize(t.querySelector('thead')?.textContent).toLowerCase();return text.includes('pay date')&&text.includes('gross pay')&&text.includes('employee prsi');});}
  async function collect(){
    if(!context?.active||!location.pathname.startsWith('/paye-online-web/'))throw Error('Open the payroll detail page for the requested year first');
    const table=payrollTable();if(!table)throw Error('No supported payroll table found. Open View beside an employer.');
    const headers=[...table.querySelectorAll('thead tr:last-child th')].map(n=>n.textContent);
    const rows=[...table.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(td=>td.textContent));
    const employer={name:metadata('Name of employer/pension provider'),number:metadata('Employer/pension provider’s number')||metadata("Employer/pension provider's number"),employmentId:metadata('Employment ID')};
    const records=parseTable(headers,rows,employer,context.year);const fingerprint=JSON.stringify(records);
    if(fingerprint===lastCollected)return false;
    const r=await send({type:'COLLECT',rows:records});lastCollected=fingerprint;message.textContent=r.message;return true;
  }
  async function step(){
    if(busy||blocked)return;busy=true;
    try{
      context=await send({type:'CONTEXT'});if(!context.active){host.remove();return;}
      if(!host.isConnected)document.documentElement.append(host);
      message.textContent=context.message;armed=armed||context.auto;if(!armed)return;
      // Do not inspect form values, cookies, hidden fields, or authentication tokens.
      if(document.querySelector('input[type="password"]')){message.textContent='Complete login and verification yourself, then click Continue / retry.';return;}
      if(payrollTable()){
        await collect();
        const next=controls().find(c=>/^(next|next page|›|»)$/i.test(normalize(c.getAttribute('aria-label')||c.textContent)));
        if(next){const key=location.href+'|'+lastCollected;if(lastAction!==key){lastAction=key;next.click();}return;}
        message.textContent=`${context.count||0} rows collected (including earlier pages). Select another employer manually or Finish & review. Check all pages were included.`;return;
      }
      const manage=controls().find(c=>/^manage your tax(?:\s+(?:for\s+)?(?:the\s+)?(?:current year|\d{4}))?$/i.test(normalize(c.textContent)));
      const heading=normalize([...document.querySelectorAll('h1,h2')].map(n=>n.textContent).join(' ')).toLowerCase();
      const candidates=heading.includes('your jobs and pensions')?controls().filter(c=>normalize(c.textContent).toLowerCase()==='view'):[];
      const next=manage||(candidates.length===1?candidates[0]:null);
      if(next){const key=location.href+'|'+normalize(next.textContent);if(lastAction!==key){lastAction=key;next.click();}return;}
      message.textContent=candidates.length>1?'Choose View beside the employer you want to import. Sync resumes on its payroll page.':`Open PAYE Services → Manage your tax for ${context.year}. If a page changed, navigate manually; sync resumes when payroll rows appear.`;
    }catch(error){blocked=true;message.textContent=error.message;}finally{busy=false;}
  }
  void step();setInterval(()=>void step(),2500);
})();
