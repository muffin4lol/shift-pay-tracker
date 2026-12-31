import React,{useMemo,useState} from 'react';
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp} from 'lucide-react';
import {earningsReport,earningsPreset} from './reports.js';
import FloatingDatePicker from './components/FloatingDatePicker.jsx';
const money=(amount,currency)=>new Intl.NumberFormat('en-IE',{style:'currency',currency}).format(amount/100);
const monthName=month=>new Intl.DateTimeFormat('en-IE',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,month-1,1)));
const pageSize=24;
export default function EarningsReport({shifts,currency}){
  const [range,setRange]=useState({from:'',to:''}),[page,setPage]=useState(0),[expanded,setExpanded]=useState(false);
  const {report,error}=useMemo(()=>{try{return {report:earningsReport(shifts,{currency,...range})};}catch(e){return {error:e.message};}},[shifts,currency,range]);
  const change=next=>{setRange(next);setPage(0);};
  const activePage=Math.min(page,Math.max(0,Math.ceil((report?.months.length||0)/pageSize)-1));
  const visible=report?.months.slice(activePage*pageSize,(activePage+1)*pageSize)||[];
  const years=[...new Set(visible.map(m=>m.year))];
  return <section className="panel earnings-report" aria-labelledby="earnings-heading">
    <div className="earnings-grid">
      <div className="earnings-left">
        <p className="eyebrow">EARNINGS SUMMARY</p>
        <h2 id="earnings-heading">Total Money Earned</h2>
        <strong className="earnings-total" aria-live="polite">{report?money(report.total,currency):'—'}</strong>
      </div>
      <div className="earnings-controls">
        <form className="earnings-range" onSubmit={e=>e.preventDefault()} aria-label="Earnings date range">
          <label>From<FloatingDatePicker value={range.from} roleLabel="Start date" ariaLabel="Earnings from date" ariaInvalid={!!error} ariaDescribedBy={error?'earnings-error':undefined} onChange={v=>change({...range,from:v})}/></label>
          <label>To<FloatingDatePicker value={range.to} roleLabel="End date" ariaLabel="Earnings to date" ariaInvalid={!!error} ariaDescribedBy={error?'earnings-error':undefined} onChange={v=>change({...range,to:v})}/></label>
        </form>
        <div className="earnings-presets" aria-label="Quick earnings periods">{['This Month','Last Month','Last 3 Months','This Year'].map(name=><button key={name} type="button" onClick={()=>change(earningsPreset(name))}>{name}</button>)}</div>
        <button className="earnings-clear" type="button" onClick={()=>change({from:'',to:''})} disabled={!range.from&&!range.to}>Clear dates</button>
      </div>
    </div>
    <p className="earnings-help">Dates include both endpoints and use each shift’s recorded start date. Presets ending this month or year run through today. Last 3 Months includes this month and the previous two.</p>
    {error?<p id="earnings-error" className="error" role="alert">{error}</p>:<>
      <p className="earnings-result" role="status">{report.count?`${report.count} ${report.count===1?'shift':'shifts'}   ·   ${range.from||range.to?'Selected period':'All time'}`:'No earnings found for this period'}</p>
      <button className="earnings-toggle" type="button" aria-expanded={expanded} aria-controls="earnings-months" onClick={()=>setExpanded(!expanded)}>{expanded?'Hide':'Show'} monthly breakdown {expanded?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
      <div id="earnings-months" hidden={!expanded}>{years.map(year=><div className="earnings-year" key={year}><h3>{year}</h3><div className="table-wrap" style={{padding:0}}><table><thead><tr><th scope="col">MONTH</th><th scope="col">SHIFTS</th><th scope="col">EARNINGS ({currency})</th></tr></thead><tbody>{visible.filter(m=>m.year===year).map(m=><tr key={m.key}><th scope="row">{monthName(m.month)}</th><td>{m.count}</td><td>{money(m.total,currency)}</td></tr>)}</tbody></table></div></div>)}
      {!report.months.length&&<p className="earnings-help">Your monthly breakdown will appear when you add shifts or choose a date range.</p>}
      {report.months.length>pageSize&&<div className="pagination"><button disabled={activePage===0} onClick={()=>setPage(activePage-1)} aria-label="Previous earnings months"><ChevronLeft size={16}/></button><span>Months {activePage*pageSize+1}–{Math.min((activePage+1)*pageSize,report.months.length)} of {report.months.length}</span><button disabled={(activePage+1)*pageSize>=report.months.length} onClick={()=>setPage(activePage+1)} aria-label="Next earnings months"><ChevronRight size={16}/></button></div>}</div>
    </>}
  </section>;
}
