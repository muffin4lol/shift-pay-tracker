import {date,today} from './pay.js';

// Calendar dates are recorded on shifts. Never convert them to local timestamps:
// an overnight shift belongs to its start date, just like the existing pay views.
const monthIndex=value=>Number(value.slice(0,4))*12+Number(value.slice(5,7))-1;
const monthKey=index=>`${String(Math.floor(index/12)).padStart(4,'0')}-${String(index%12+1).padStart(2,'0')}`;
const firstOfMonth=value=>value.slice(0,7)+'-01';
const checkedSum=(a,b)=>{const sum=a+b;if(!Number.isSafeInteger(sum))throw Error('Earnings total is too large to report accurately.');return sum;};

export function earningsReport(shifts,{currency='EUR',from='',to=''}={}){
  if(from)date(from);if(to)date(to);
  if(from&&to&&from>to)throw Error('Choose a From date on or before the To date.');
  const buckets=new Map();let total=0,count=0,first=null,last=null;
  // One pass over the workspace; no per-month scans or sorting of shift records.
  for(const shift of shifts){
    if(shift.pay.rate.currency!==currency)continue;
    const day=shift.date;date(day);
    if(first===null||day<first)first=day;if(last===null||day>last)last=day;
    if((from&&day<from)||(to&&day>to))continue;
    const amount=shift.pay.total;
    if(!Number.isSafeInteger(amount)||amount<0)throw Error('A shift contains an invalid earnings amount.');
    total=checkedSum(total,amount);count++;
    const key=day.slice(0,7),bucket=buckets.get(key)||{total:0,count:0};
    buckets.set(key,{total:checkedSum(bucket.total,amount),count:bucket.count+1});
  }
  // Explicit endpoints define the report span, even if that whole span is empty.
  // Open ends use recorded bounds, clamped to the specified end for empty periods.
  const start=from||(first&&(!to||first<to)?first:to)||null;
  const end=to||(last&&(!from||last>from)?last:from)||null;
  const months=[];
  if(start&&end)for(let i=monthIndex(start);i<=monthIndex(end);i++){
    const key=monthKey(i),bucket=buckets.get(key)||{total:0,count:0};
    months.push({key,year:Number(key.slice(0,4)),month:Number(key.slice(5,7)),...bucket});
  }
  return {total,count,currency,from,to,months};
}

export function earningsPreset(name,asOf=today()){
  date(asOf);const current=monthIndex(asOf),year=asOf.slice(0,4);
  if(name==='This Month')return {from:firstOfMonth(asOf),to:asOf};
  if(name==='Last Month'){
    const first=monthKey(current-1)+'-01';
    const last=new Date(date(firstOfMonth(asOf)));last.setUTCDate(0);
    return {from:first,to:last.toISOString().slice(0,10)};
  }
  if(name==='Last 3 Months')return {from:monthKey(current-2)+'-01',to:asOf};
  if(name==='This Year')return {from:year+'-01-01',to:asOf};
  throw Error('Unknown earnings preset.');
}

const monthLabelLong=(year,monthNum)=>new Intl.DateTimeFormat('en-IE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,monthNum-1,1)));
const monthLabelShort=(year,monthNum)=>new Intl.DateTimeFormat('en-IE',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,monthNum-1,1)));
const parseMonthKey=value=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))throw Error('Invalid month');return {year:Number(value.slice(0,4)),monthNum:Number(value.slice(5,7))};};

export function monthRange(value){
  const {year,monthNum}=parseMonthKey(value);
  const daysInMonth=new Date(Date.UTC(year,monthNum,0)).getUTCDate();
  return {from:`${value}-01`,to:`${value}-${String(daysInMonth).padStart(2,'0')}`,label:monthLabelLong(year,monthNum),shortLabel:monthLabelShort(year,monthNum),daysInMonth};
}

export function availableMonthOptions(shifts,currency='EUR',asOf=today()){
  date(asOf);
  const curIdx=monthIndex(asOf);
  const keys=new Set([monthKey(curIdx),monthKey(curIdx-1)]);
  for(const shift of shifts){
    if(shift.pay.rate.currency!==currency)continue;
    date(shift.date);
    keys.add(shift.date.slice(0,7));
  }
  return [...keys].sort((a,b)=>b.localeCompare(a)).map(key=>{
    const {year,monthNum}=parseMonthKey(key);
    return {value:key,label:monthLabelShort(year,monthNum),longLabel:monthLabelLong(year,monthNum)};
  });
}

export function monthlyProjection(shifts,currency='EUR',asOf=today(),targetMonth=null){
  date(asOf);
  const currentKey=asOf.slice(0,7);
  const key=targetMonth||currentKey;
  const {year,monthNum}=parseMonthKey(key);
  const daysInMonth=new Date(Date.UTC(year,monthNum,0)).getUTCDate();
  const dayOfMonth=Number(asOf.slice(8,10));
  const daysLeft=key<currentKey?0:key>currentKey?daysInMonth:Math.max(0,daysInMonth-dayOfMonth);
  const monthLabel=monthLabelLong(year,monthNum);
  let tracked=0,trackedToDate=0,shiftCount=0;
  for(const shift of shifts){
    if(shift.pay.rate.currency!==currency)continue;
    if(shift.date.slice(0,7)!==key)continue;
    const amount=shift.pay.total;
    if(!Number.isSafeInteger(amount)||amount<0)throw Error('A shift contains an invalid earnings amount.');
    tracked=checkedSum(tracked,amount);shiftCount++;
    if(shift.date<=asOf)trackedToDate=checkedSum(trackedToDate,amount);
  }
  const projected=key<currentKey||key>currentKey||daysLeft===0?tracked:Math.max(tracked,Math.round((trackedToDate/dayOfMonth)*daysInMonth));
  return {monthLabel,tracked,projected,daysLeft,daysInMonth,dayOfMonth,shiftCount};
}
