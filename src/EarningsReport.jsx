import React,{useMemo} from 'react';
import {earningsReport,monthRange} from './reports.js';
const money=(amount,currency)=>new Intl.NumberFormat('en-IE',{style:'currency',currency}).format(amount/100);
export default function EarningsReport({shifts,currency,selectedMonth='',onSelectMonth,monthOptions=[]}){
  const activeRange=useMemo(()=>selectedMonth?monthRange(selectedMonth):null,[selectedMonth]);
  const {report,error}=useMemo(()=>{try{return {report:earningsReport(shifts,{currency,from:activeRange?.from||'',to:activeRange?.to||''})};}catch(e){return {error:e.message};}},[shifts,currency,activeRange]);
  const heading=activeRange?`${activeRange.label} earnings`:'All-time earnings';
  return <section className="panel earnings-report" aria-labelledby="earnings-heading">
    <div className="earnings-month-layout">
      <div className="earnings-left">
        <h2 id="earnings-heading">{heading}</h2>
        <strong className="earnings-total" aria-live="polite">{report?money(report.total,currency):'—'}</strong>
        {!error&&<p className="earnings-result" role="status">{report.count} {report.count===1?'shift':'shifts'}</p>}
      </div>
      <div className="earnings-month-filter">
        <span className="earnings-filter-label" id="filter-by-month-label">Filter by month</span>
        <div className="earnings-month-group" role="group" aria-labelledby="filter-by-month-label">
          <button type="button" className={'earnings-month-btn'+(selectedMonth===''?' is-selected':'')} aria-pressed={selectedMonth===''} onClick={()=>onSelectMonth?.('')}>All time</button>
          {monthOptions.map(opt=><button key={opt.value} type="button" className={'earnings-month-btn'+(selectedMonth===opt.value?' is-selected':'')} aria-pressed={selectedMonth===opt.value} onClick={()=>onSelectMonth?.(opt.value)}>{opt.label}</button>)}
        </div>
      </div>
    </div>
    {error&&<p id="earnings-error" className="error" role="alert">{error}</p>}
  </section>;
}
