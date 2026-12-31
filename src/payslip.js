import {date,weekOf} from './pay.js';
const currencies=['EUR','GBP','USD','CAD','AUD'];
export function moneyFromText(value){
  const clean=String(value).trim().replace(/^(?:EUR|GBP|USD|CAD|AUD|€|£)\s*/i,'').replace(/\s*(?:EUR|GBP|USD|CAD|AUD)$/i,'');
  if(!/^(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/.test(clean))throw Error('Use an amount with two decimal places, e.g. 273.45.');
  const [whole,fraction]=clean.replaceAll(',','').split('.'),amount=Number(whole)*100+Number(fraction);
  if(!Number.isSafeInteger(amount)||amount<0||amount>1_000_000_000)throw Error('Payout amount is outside the supported range.');
  return amount;
}
function calendar(value){
  const clean=value.trim();let iso=clean;
  const match=clean.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if(match)iso=`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`;
  try{date(iso);return iso;}catch{return '';}
}
// Only labelled net pay is a payout. Gross and YTD totals are never substitutes.
export function parsePayslip(text){
  if(typeof text!=='string'||text.length>200000)throw Error('Payslip text is too large.');
  const lines=text.replace(/\u00a0/g,' ').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const amounts=[],dates=[],ends=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const net=line.match(/^(?:total\s+)?(?:net\s+pay(?:ment)?|net\s+wages|take[ -]?home\s+pay|amount\s+(?:paid|payable)|payment\s+amount)\b\s*[:\-]?\s*(.*)$/i);
    if(net&&!/\b(?:ytd|year.to.date)\b/i.test(line)){
      const tail=net[1]||lines[i+1]||'';
      // A spatial row may include a labelled deduction from the adjacent YTD
      // column. Accept only a known new label after net pay, never a second
      // unlabelled amount (which could be current/YTD ambiguity).
      const current=tail.split(/\s+(?=(?:USC|PAYE|PRSI|LPT|Income Tax|Tax(?: Paid)?|Pension)\b)/i)[0];
      try{amounts.push(moneyFromText(current));}catch{}
    }
    const paid=line.match(/^Paid\s+by\s+(?:credit\s+transfer|bank\s+transfer|cheque|cash)\s+(\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}|\d{4}-\d{2}-\d{2})$/i);
    if(paid){const d=calendar(paid[1]);if(d)dates.push(d);}
    for(const [label,target] of [[/^(?:pay(?:ment)?\s+date|date\s+paid)\s*:?\s*(.*)$/i,dates],[/^(?:pay\s+)?period\s+end(?:ing)?\s*:?\s*(.*)$/i,ends]]){
      const match=line.match(label);if(match){const d=calendar(match[1]||lines[i+1]||'');if(d)target.push(d);}
    }
  }
  const unique=xs=>[...new Set(xs)],amount=unique(amounts),payDate=unique(dates),periodEnd=unique(ends);
  const foundCurrencies=currencies.filter(c=>new RegExp(`\\b${c}\\b`,'i').test(text)||(c==='EUR'&&text.includes('€'))||(c==='GBP'&&text.includes('£')));
  const warnings=[];
  if(amount.length!==1)warnings.push(amount.length?'Multiple net pay amounts found. Enter the correct amount.':'Net pay was not recognised. Enter it from your payslip.');
  if(payDate.length!==1)warnings.push('Confirm the payment date from your payslip.');
  if(foundCurrencies.length!==1)warnings.push('Confirm the payslip currency.');
  warnings.push('Confirm the week covered. A pay date does not identify the work week.');
  return {amount:amount.length===1?amount[0]:null,date:payDate.length===1?payDate[0]:'',currency:foundCurrencies.length===1?foundCurrencies[0]:'',periodEnd:periodEnd.length===1?periodEnd[0]:'',warnings};
}
export function applyPayslip(payouts,{targetId='',amount,date:payDate,week,currency,notes='',fingerprint}){
  date(payDate);const monday=weekOf(week);
  if(!currencies.includes(currency)||!Number.isSafeInteger(amount)||amount<0||amount>1_000_000_000||typeof notes!=='string'||notes.length>2000||!/^[a-f0-9]{64}$/.test(fingerprint))throw Error('Check the payout fields.');
  if(targetId&&!payouts.some(p=>p.id===targetId))throw Error('The selected payout no longer exists.');
  const duplicate=payouts.find(p=>p.payslip?.fingerprint===fingerprint);
  if(duplicate&&duplicate.id!==targetId)throw Error('This PDF is already linked to a payout. Select that entry to update it.');
  const payout={id:targetId||crypto.randomUUID(),amount,date:payDate,week:monday,currency,notes:notes.trim(),payslip:{fingerprint,source:'pdf'}};
  return targetId?payouts.map(p=>p.id===targetId?{...p,...payout}:p):[...payouts,payout];
}
