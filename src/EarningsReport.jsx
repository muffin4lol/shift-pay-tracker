import React,{useState,useRef} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {shortPeriodLabel,monthBounds} from './overview.js';
const money=(amount,currency)=>new Intl.NumberFormat('en-IE',{style:'currency',currency}).format(amount/100);
const monthName=month=>new Intl.DateTimeFormat('en-IE',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,month-1,1)));
const pageSize=24;
export default function EarningsReport({report,currency,onPeriodChange,unconfirmed=false}){
  const {period,label,total,count,months,projection}=report;
  const change=onPeriodChange;
  const jump=useRef(null),[jumpError,setJumpError]=useState('');
  function jumpToMonth(event){event.preventDefault();const next=String(new FormData(event.currentTarget).get('month')||'');try{monthBounds(next);change(next);setJumpError('');jump.current.open=false;jump.current.querySelector('summary')?.focus();}catch(e){setJumpError(e.message);}}
  return <>
    <section className="panel earnings-report overview-earnings" aria-labelledby="earnings-heading">
      <div className="earnings-top"><div><h2 id="earnings-heading">{period?`${label} earnings`:'All-time earnings'}</h2><strong className="earnings-total" aria-live="polite">{money(total,currency)}</strong><p className="earnings-result" role="status">{count} {count===1?'shift':'shifts'}</p></div>
        <div className="month-filter"><h3 id="month-filter-label">Filter by month</h3><div className="month-options" role="group" aria-labelledby="month-filter-label" aria-description="Scroll horizontally for more months. Each button includes its year.">
          {['',...months].map(value=><button type="button" className="month-option" key={value||'all'} aria-pressed={period===value} aria-label={value?new Intl.DateTimeFormat('en-IE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T00:00:00Z')):'All time'} onClick={()=>change(value)}>{shortPeriodLabel(value)}{period===value&&<span className="sr-only"> selected</span>}</button>)}
        </div><details className="month-jump" ref={jump}><summary>Choose any month</summary><form onSubmit={jumpToMonth}><label>Month and year<input key={period} name="month" type="month" min="0001-01" max="9999-12" pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="YYYY-MM" defaultValue={period} required aria-describedby="month-jump-help"/></label><button type="submit">Go</button></form><p id="month-jump-help">Choose any earlier or future month. Months without recorded shifts show zero.</p>{jumpError&&<p role="alert">{jumpError}</p>}</details></div>
      </div>
      {unconfirmed&&<p className="earnings-help" role="status">Showing this device’s data. Cloud data could not be confirmed; retry sync before treating a month as empty.</p>}
    </section>
    <section className="panel monthly-projection" aria-labelledby="projection-heading">
      <div className="projection-heading"><h2 id="projection-heading">Monthly Pay Projection</h2>{period&&<span>{label}</span>}</div>
      <div aria-live="polite">{projection.kind==='all-time'?<p>Select a month above to see its pay projection.</p>:projection.kind==='empty'?<p>{unconfirmed?'Cloud data could not be confirmed. Retry sync to check this month.':'No tracked shifts for this month.'}</p>:<><div className="projection-values"><div className="projection-total"><strong>{money(projection.total,currency)}</strong><span>Month-end estimate</span></div><div><span>Tracked shift pay</span><strong>{money(projection.tracked,currency)}</strong></div><div><span>Days left in month</span><strong>{projection.daysLeft}</strong></div></div><p className="projection-help">All recorded shifts, including future scheduled shifts. Estimated gross pay.</p></>}</div>
    </section>

  </>;
}

export function MonthlyBreakdown({report,currency,unconfirmed=false}){
  const [page,setPage]=useState(0),[expanded,setExpanded]=useState(false);
  const activePage=Math.min(page,Math.max(0,Math.ceil(report.breakdown.length/pageSize)-1));
  const visible=report.breakdown.slice(activePage*pageSize,(activePage+1)*pageSize),years=[...new Set(visible.map(m=>m.year))];
  return (
    <div className="overview-breakdown"><button className="earnings-toggle" aria-expanded={expanded} aria-controls="earnings-months" onClick={()=>setExpanded(!expanded)}>{expanded?'Hide':'Show'} monthly breakdown</button><div id="earnings-months" className="panel" hidden={!expanded}>{years.map(year=><div className="earnings-year" key={year}><h3>{year}</h3><div className="table-wrap"><table><thead><tr><th scope="col">MONTH</th><th scope="col">SHIFTS</th><th scope="col">EARNINGS ({currency})</th></tr></thead><tbody>{visible.filter(m=>m.year===year).map(m=><tr key={m.key}><th scope="row">{monthName(m.month)}</th><td>{m.count}</td><td>{money(m.total,currency)}</td></tr>)}</tbody></table></div></div>)}{!visible.length&&<p className="earnings-help">{unconfirmed?'Retry cloud sync to confirm this period.':'No earnings found for this period'}</p>}{report.breakdown.length>pageSize&&<div className="pagination"><button aria-label="Previous earnings months" disabled={activePage===0} onClick={()=>setPage(activePage-1)}><ChevronLeft size={16}/></button><span>Months {activePage*pageSize+1}–{Math.min((activePage+1)*pageSize,report.breakdown.length)} of {report.breakdown.length}</span><button aria-label="Next earnings months" disabled={(activePage+1)*pageSize>=report.breakdown.length} onClick={()=>setPage(activePage+1)}><ChevronRight size={16}/></button></div>}</div></div>
  );
}
