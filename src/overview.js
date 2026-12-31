import {date,today} from './pay.js';
import {earningsReport} from './reports.js';
const index=value=>Number(value.slice(0,4))*12+Number(value.slice(5,7))-1;
const key=value=>`${String(Math.floor(value/12)).padStart(4,'0')}-${String(value%12+1).padStart(2,'0')}`;
export const periodLabel=period=>period?new Intl.DateTimeFormat('en-IE',{month:'long',year:'numeric',timeZone:'UTC'}).format(date(period+'-01')):'All time';
export const shortPeriodLabel=period=>period?new Intl.DateTimeFormat('en-IE',{month:'short',year:'numeric',timeZone:'UTC'}).format(date(period+'-01')):'All time';
export function monthBounds(period){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw Error('Choose a valid year and month.');
  const start=period+'-01';date(start);
  // ISO calendar strings compare directly; the final supported year has no
  // representable next-month date in the app's four-digit year contract.
  const endExclusive=period==='9999-12'?null:key(index(period)+1)+'-01';
  return {start,endExclusive};
}
export function overviewReport(shifts,{currency='EUR',period='',asOf=today()}={}){
  date(asOf);const bounds=period?monthBounds(period):null;
  const all=earningsReport(shifts,{currency});
  const selected=shifts.filter(s=>s.pay.rate.currency===currency&&(!bounds||(s.date>=bounds.start&&(!bounds.endExclusive||s.date<bounds.endExclusive))));
  const bucket=period?all.months.find(m=>m.key===period):all;
  const total=bucket?.total||0,count=bucket?.count||0;
  // Offer complete calendar years (including empty months), drawn from the
  // workspace and today's year. Retain the selected month across currency edits.
  let firstYear=Number(asOf.slice(0,4)),lastYear=firstYear;
  for(const month of all.months){firstYear=Math.min(firstYear,month.year);lastYear=Math.max(lastYear,month.year);}
  const first=firstYear*12,last=lastYear*12+11,months=[];
  for(let n=last;n>=first;n--)months.push(key(n));
  if(period&&!months.includes(period)){const year=Number(period.slice(0,4));for(let n=year*12+11;n>=year*12;n--)months.push(key(n));months.sort().reverse();}
  let daysLeft=null;
  if(period){
    const end=bounds.endExclusive?new Date(+date(bounds.endExclusive)-86400000):date('9999-12-31');
    daysLeft=asOf<bounds.start?end.getUTCDate():Math.max(0,Math.round((+end-+date(asOf))/86400000));
  }
  // Approved projection: stored pay for every recorded shift in this month,
  // including future scheduled shifts. No extrapolation or recomputation.
  return {period,label:periodLabel(period),months,shifts:selected,total,count,
    projection:{kind:!period?'all-time':count?'ready':'empty',total,tracked:total,daysLeft},
    breakdown:period?[bucket||{key:period,year:Number(period.slice(0,4)),month:Number(period.slice(5,7)),total:0,count:0}]:all.months};
}
