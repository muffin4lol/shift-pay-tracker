import {date,totals} from './pay.js';

const text=(value,max=160)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function validatePayrollRecord(r){
  if(!r||!text(r.employerNumber,20)||!/^[A-Z0-9]+$/.test(r.employerNumber)||!text(r.employerName)||!text(r.employmentId,30)||!Number.isInteger(r.taxYear)||r.taxYear<2019||r.taxYear>2100)throw Error('Invalid employer or tax year');
  date(r.payDate);if(Number(r.payDate.slice(0,4))!==r.taxYear)throw Error('Payroll date is outside the selected year');
  for(const key of ['gross','incomeTax','usc','prsi','lpt'])if(!Number.isSafeInteger(r[key])||Math.abs(r[key])>1_000_000_000)throw Error('Invalid payroll amount');
  if(r.reference!==undefined&&!text(r.reference,120))throw Error('Invalid submission reference');
  return r;
}
// A date can contain multiple submissions. Ambiguous same-day rows require a
// stable reference from the individual submission; never silently collapse them.
export function payrollKey(r){validatePayrollRecord(r);return JSON.stringify([r.employerNumber,r.employmentId,r.taxYear,r.payDate,r.reference||'']);}
export function normalizePayrollBatch(input){
  if(!Array.isArray(input)||!input.length||input.length>2000)throw Error('No payroll rows found, or the batch is too large');
  const seen=new Set();return input.map(raw=>{
    const r=Object.fromEntries(['employerNumber','employerName','employmentId','taxYear','payDate','gross','incomeTax','usc','prsi','lpt',...(raw?.reference!==undefined?['reference']:[])].map(k=>[k,raw?.[k]]));
    const key=payrollKey(r);if(seen.has(key))throw Error('Multiple submissions on the same pay date need unique submission references. Open individual submission details before importing.');seen.add(key);return {...r,key};
  });
}
export const reportedNet=r=>r.gross-r.incomeTax-r.usc-r.prsi-r.lpt;
const same=(a,b)=>['employerName','gross','incomeTax','usc','prsi','lpt'].every(k=>a[k]===b[k]);
export function payrollChange(record,existing){const old=existing.find(r=>r.key===record.key);return !old?'new':same(old,record)?'unchanged':'correction';}
export function mergePayrollRecords(existing,batch,rates){
  const map=new Map(existing.map(r=>[r.key,r]));
  for(const r of normalizePayrollBatch(batch)){
    const selection=batch.find(x=>x.key===r.key||payrollKey(x)===r.key);
    date(selection.periodStart);date(selection.periodEnd);
    if(selection.periodStart>selection.periodEnd)throw Error('Covered From date must be before To date');
    if(!rates.some(x=>x.id===selection.rateId&&x.currency==='EUR'))throw Error('Choose the matching EUR job/rate');
    const old=map.get(r.key);
    map.set(r.key,{...r,id:old?.id||crypto.randomUUID(),source:'revenue-browser',currency:'EUR',periodStart:selection.periodStart,periodEnd:selection.periodEnd,rateId:selection.rateId,importedAt:new Date().toISOString()});
  }
  if(map.size>50000)throw Error('Too many imported payroll records');
  const grouped=payrollGroups([...map.values()]),byJob=new Map();
  for(const group of grouped){const key=group.rateId;if(!byJob.has(key))byJob.set(key,[]);byJob.get(key).push(group);}
  for(const list of byJob.values()){
    list.sort((a,b)=>a.periodStart.localeCompare(b.periodStart));
    for(let i=1;i<list.length;i++)if(list[i].periodStart<=list[i-1].periodEnd)throw Error('Covered periods overlap for this job. Use identical dates for submissions belonging to the same period, or non-overlapping periods. Use separate rates for separate employers.');
  }
  return [...map.values()];
}
export function payrollReconciliation(record,shifts){
  const estimate=totals(shifts.filter(s=>s.pay.rate.currency==='EUR'&&s.pay.rate.id===record.rateId&&s.date>=record.periodStart&&s.date<=record.periodEnd));
  return {estimate:estimate.total,difference:record.gross-estimate.total,reportedNet:reportedNet(record)};
}
export function payrollGroups(records){
  const groups=new Map();
  for(const record of records){
    const key=JSON.stringify([record.employerNumber,record.employmentId,record.rateId,record.periodStart,record.periodEnd]);
    if(!groups.has(key))groups.set(key,{...record,key,gross:0,incomeTax:0,usc:0,prsi:0,lpt:0,records:[]});
    const group=groups.get(key);group.records.push(record);if(record.payDate>group.payDate)group.payDate=record.payDate;
    for(const field of ['gross','incomeTax','usc','prsi','lpt']){group[field]+=record[field];if(!Number.isSafeInteger(group[field]))throw Error('Payroll totals exceed supported precision');}
  }
  return [...groups.values()].sort((a,b)=>b.payDate.localeCompare(a.payDate));
}
export function validateSavedPayroll(records){
  if(!Array.isArray(records)||records.length>50000)throw Error('Invalid payroll records');const keys=new Set(),ids=new Set();
  for(const r of records){validatePayrollRecord(r);date(r.periodStart);date(r.periodEnd);if(r.key!==payrollKey(r)||keys.has(r.key)||!text(r.id,200)||ids.has(r.id)||!text(r.rateId,200)||r.periodStart>r.periodEnd||r.source!=='revenue-browser'||r.currency!=='EUR')throw Error('Invalid or duplicate payroll record');keys.add(r.key);ids.add(r.id);}
  return records;
}
