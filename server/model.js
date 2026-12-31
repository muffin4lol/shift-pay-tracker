import {date,addDays,weekOf} from '../src/pay.js';
import {mergePayrollRecords,normalizePayrollBatch} from '../src/revenue.js';

export class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
export function validateMapping(input){
  if(!input||typeof input.rateId!=='string'||input.rateId.length>200||!input.rateId)throw new PublicError(400,'Choose a EUR job/rate.');
  if(!['weekly','fortnightly','monthly'].includes(input.frequency))throw new PublicError(400,'Choose a supported pay frequency.');
  if(!Number.isInteger(input.lag)||input.lag<0||input.lag>4)throw new PublicError(400,'Pay-period offset must be between zero and four.');
  if(input.frequency==='fortnightly'){date(input.anchor);if(weekOf(input.anchor)!==input.anchor)throw new PublicError(400,'The fortnightly anchor must be a Monday.');}
  return {rateId:input.rateId,frequency:input.frequency,lag:input.lag,...(input.frequency==='fortnightly'?{anchor:input.anchor}:{})};
}
export function coveredPeriod(payDate,mapping){
  date(payDate);
  if(mapping.frequency==='monthly'){
    const d=date(payDate);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-mapping.lag);const start=d.toISOString().slice(0,10);d.setUTCMonth(d.getUTCMonth()+1);return {periodStart:start,periodEnd:addDays(d.toISOString().slice(0,10),-1)};
  }
  let start=addDays(weekOf(payDate),-mapping.lag*7);
  if(mapping.frequency==='fortnightly'){const days=Math.round((date(start)-date(mapping.anchor))/86400000);start=addDays(mapping.anchor,Math.floor(days/14)*14);}
  return {periodStart:start,periodEnd:addDays(start,mapping.frequency==='weekly'?6:13)};
}
export function applyPayroll(payload,rows,mapping){
  const clean=normalizePayrollBatch(rows),job=payload.rates.find(r=>r.id===mapping.rateId&&r.currency==='EUR');
  if(!job)throw new PublicError(409,'The selected EUR job no longer exists. Check Settings and retry.');
  const employers=new Set(clean.map(r=>`${r.employerNumber}/${r.employmentId}`));if(employers.size!==1)throw new PublicError(409,'A sync must contain exactly one employment.');
  const records=clean.map(r=>{const old=payload.payrollRecords?.find(p=>p.key===r.key);return {...r,rateId:job.id,...(old?.rateId===job.id?{periodStart:old.periodStart,periodEnd:old.periodEnd}:coveredPeriod(r.payDate,mapping))};});
  return {...payload,payrollRecords:mergePayrollRecords(payload.payrollRecords||[],records,payload.rates),revenueSync:{...mapping,employerName:clean[0].employerName,employmentId:clean[0].employmentId}};
}
export const TERMINAL=new Set(['completed','failed','expired','cancelled']);
export function allowedRevenueURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&['www.ros.ie','www.revenue.ie','account.mygovid.ie'].includes(u.hostname)&&(!u.port||u.port==='443');}catch{return false;}}
export function validateInput(input){
  if(!input||typeof input!=='object')throw new PublicError(400,'Invalid browser input.');
  if(input.type==='click'&&Number.isFinite(input.x)&&Number.isFinite(input.y)&&input.x>=0&&input.x<1100&&input.y>=0&&input.y<800)return {type:'click',x:Math.round(input.x),y:Math.round(input.y)};
  if(input.type==='scroll'&&Number.isFinite(input.delta))return {type:'scroll',delta:Math.max(-1200,Math.min(1200,input.delta))};
  if(input.type==='text'&&typeof input.text==='string'&&input.text.length>0&&input.text.length<=256)return {type:'text',text:input.text};
  if(input.type==='key'&&['Tab','Shift+Tab','Enter','Escape','Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','ControlOrMeta+A'].includes(input.key))return {type:'key',key:input.key};
  throw new PublicError(400,'Unsupported browser input.');
}
