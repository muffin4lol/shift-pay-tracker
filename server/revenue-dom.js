// Executed inside the private Revenue page. Never read credentials, cookies,
// hidden inputs or arbitrary page HTML. Only known payroll/navigation elements.
export function readRevenueDOM(){
  const normal=value=>String(value||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
  const visible=node=>node.getClientRects().length>0&&!node.disabled&&node.getAttribute('aria-disabled')!=='true';
  const controls=[...document.querySelectorAll('a,button')].filter(visible);
  const heading=normal([...document.querySelectorAll('h1,h2')].map(n=>n.textContent).join(' ')).toLowerCase();
  if(/error\s*15|access denied/.test(heading))return {kind:'blocked'};
  const table=[...document.querySelectorAll('table')].find(t=>{const h=normal(t.querySelector('thead')?.textContent).toLowerCase();return h.includes('pay date')&&h.includes('gross pay')&&h.includes('employee prsi');});
  function metadata(label){
    const node=[...document.querySelectorAll('dt,th,strong,b,label,span,p')].find(n=>normal(n.textContent).toLowerCase()===label.toLowerCase());if(!node)return '';
    const tr=node.closest('tr');if(tr){const cells=[...tr.querySelectorAll('td')];if(cells.length)return normal(cells.at(-1).textContent);}
    const sibling=node.nextElementSibling;if(sibling&&normal(sibling.textContent)&&normal(sibling.textContent).length<=160)return normal(sibling.textContent);
    const parent=node.parentElement;if(!parent)return '';const remainder=normal(parent.textContent).slice(normal(node.textContent).length).trim();
    return remainder&&remainder.length<=160?remainder:normal(parent.nextElementSibling?.textContent);
  }
  const isNext=n=>/^(next|next page|›|»|>)$/i.test(normal(n.getAttribute('aria-label')||n.textContent));
  if(table)return {kind:'payroll',headers:[...table.querySelectorAll('thead tr:last-child th')].map(n=>normal(n.textContent)),rows:[...table.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(td=>normal(td.textContent))),employer:{name:metadata('Name of employer/pension provider'),number:metadata('Employer/pension provider’s number')||metadata("Employer/pension provider's number"),employmentId:metadata('Employment ID')},next:controls.some(isNext)};
  if(heading.includes('your jobs and pensions')){
    const views=controls.filter(n=>normal(n.textContent).toLowerCase()==='view');
    return {kind:'employments',jobs:views.map((view,index)=>{
      let card=view.parentElement;for(let i=0;i<6&&card;i++,card=card.parentElement){const text=normal(card.textContent);if(/employment id/i.test(text)&&card.querySelectorAll('a,button').length<=3)return {index,label:text.replace(/\bview\b/ig,'').trim().slice(0,200),fingerprint:text,employmentId:text.match(/employment id\s*:?\s*([A-Za-z0-9_-]+)/i)?.[1]||'',employerName:normal(card.querySelector('h2,h3,h4,strong,p')?.textContent)};}
      return {index,label:`Employment ${index+1}`,fingerprint:normal(view.parentElement?.textContent)};
    })};
  }
  if(controls.some(n=>/^manage your tax(?:\s+(?:for\s+)?(?:the\s+)?(?:current year|\d{4}))?$/i.test(normal(n.textContent))))return {kind:'portal'};
  const login=!!document.querySelector('input[type="password"],input[autocomplete="one-time-code"]')||/sign in|log in|verification|security code|verify your|two.factor/.test(heading);
  return {kind:login?'login':'unknown'};
}

export function clickRevenueControl({kind,index,fingerprint}){
  const normal=value=>String(value||'').replace(/\s+/g,' ').trim();
  const controls=[...document.querySelectorAll('a,button')].filter(n=>n.getClientRects().length>0&&!n.disabled&&n.getAttribute('aria-disabled')!=='true');
  let node;
  if(kind==='manage')node=controls.find(n=>/^manage your tax(?:\s+(?:for\s+)?(?:the\s+)?(?:current year|\d{4}))?$/i.test(normal(n.textContent)));
  if(kind==='next')node=controls.find(n=>/^(next|next page|›|»|>)$/i.test(normal(n.getAttribute('aria-label')||n.textContent)));
  if(kind==='employment'){
    node=controls.filter(n=>normal(n.textContent).toLowerCase()==='view')[index];
    if(node){let card=node.parentElement,matched=false;for(let i=0;i<6&&card;i++,card=card.parentElement)if(normal(card.textContent)===fingerprint){matched=true;break;}if(!matched)return false;}
  }
  if(!node)return false;node.click();return true;
}
