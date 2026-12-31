import React,{useEffect,useRef,useState} from 'react';
import {today,weekOf} from './pay.js';
import RevenueLogin from './RevenueLogin';
import {backendOrigin,revenueRequest} from './revenueBackend.js';
import {payrollChange,mergePayrollRecords,payrollReconciliation,payrollGroups} from './revenue.js';

const money=n=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(n/100);
const terminal=new Set(['completed','failed','expired','cancelled']);
export default function RevenueSync({data,onSave,accountName,enabled,canSync,onComplete}){
  const [session,setSession]=useState(null),[rows,setRows]=useState([]),[error,setError]=useState(''),[message,setMessage]=useState(''),[consent,setConsent]=useState(false),[starting,setStarting]=useState(false);
  const prefs=data.revenueSync||{};
  const [mapping,setMapping]=useState({rateId:prefs.rateId||'',frequency:prefs.frequency||'weekly',lag:prefs.lag??1,anchor:prefs.anchor||weekOf(today())});
  const sessionRef=useRef(null),completeRef=useRef(onComplete),mounted=useRef(true);completeRef.current=onComplete;sessionRef.current=session;
  const existing=data.payrollRecords||[],rates=data.rates.filter(r=>r.currency==='EUR');
  let backend='',configurationError='';try{backend=backendOrigin();}catch(e){configurationError=e.message;}
  const active=!!session&&!terminal.has(session.status);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const current=sessionRef.current;if(current&&!terminal.has(current.status))void revenueRequest('/'+current.id,{method:'DELETE',keepalive:true}).catch(()=>{});};},[]);
  useEffect(()=>{
    if(!session?.id)return;let disposed=false,timer;
    async function poll(){
      try{const next=await revenueRequest('/'+session.id);if(disposed)return;setSession(next);setMessage(next.message);
        if(terminal.has(next.status)){if(next.status==='completed')await completeRef.current?.();else if(next.status==='failed')setError(next.message);return;}}
      catch(e){if(!disposed)setError(e.message+' The server closes disconnected sessions automatically.');}
      if(!disposed)timer=setTimeout(poll,2000);
    }void poll();return()=>{disposed=true;clearTimeout(timer);};
  },[session?.id]);
  const update=(key,values)=>setRows(rs=>rs.map(r=>r.key===key?{...r,...values}:r));
  const start=async()=>{
    setError('');setRows([]);setStarting(true);setMessage('Opening a private Revenue browser…');
    try{const next=await revenueRequest('',{method:'POST',body:{year:Number(new Intl.DateTimeFormat('en',{timeZone:'Europe/Dublin',year:'numeric'}).format(new Date())),consent:true,mapping:{...mapping,lag:Number(mapping.lag)}}});
      if(!mounted.current){void revenueRequest('/'+next.id,{method:'DELETE',keepalive:true}).catch(()=>{});return;}setSession(next);setMessage(next.message);
    }catch(e){setError(e.message);setMessage('Sync could not start.');}finally{if(mounted.current)setStarting(false);}
  };
  const cancel=async()=>{try{const next=await revenueRequest('/'+session.id,{method:'DELETE'});setSession(next);setMessage(next.message);setError('');}catch(e){setError(e.message);}};
  const choose=async id=>{try{await revenueRequest('/'+session.id+'/employment',{method:'POST',body:{id}});setError('');}catch(e){setError(e.message);}};
  function save(){
    try{
      const selected=rows.filter(r=>r.selected);if(!selected.length)throw Error('Select at least one record');
      const next=mergePayrollRecords(data.payrollRecords||[],selected,data.rates);
      if(onSave({...data,payrollRecords:next})){setRows([]);setMessage(`${selected.length} payroll records saved locally. Check the header for cloud save confirmation.`);setError('');}
    }catch(e){setError(e.message);}
  }
  return <section className="panel revenue-panel" aria-labelledby="revenue-heading">
    <h2 id="revenue-heading">Revenue payroll sync <span className="pill">Private browser</span></h2>
    <p>Click Sync, log in to Revenue in the private browser below, and the backend automatically reads and saves your payroll records. No extension or helper popup is required.</p>
    <p>Records will be saved to <strong>{accountName}</strong>. Bank receipts remain separate. Only gross pay is compared with gross shift estimates.</p>
    {!backend&&<p role="status">Revenue sync is not available on this deployment yet.</p>}
    {!enabled&&<p>Sign in to your Shiftpay account to use Revenue sync.</p>}
    <div className="revenue-controls">
      <label>Matching job / EUR rate<select value={mapping.rateId} disabled={active||starting} onChange={e=>setMapping({...mapping,rateId:e.target.value})}><option value="">Choose job</option>{rates.map(rate=><option key={rate.id} value={rate.id}>{rate.name}</option>)}</select></label>
      <label>Pay frequency<select value={mapping.frequency} disabled={active||starting} onChange={e=>setMapping({...mapping,frequency:e.target.value})}><option value="weekly">Weekly</option><option value="fortnightly">Fortnightly</option><option value="monthly">Calendar month</option></select></label>
      <label>{mapping.frequency==='monthly'?'Calendar months before pay date':'Weeks before pay date'}<input type="number" min="0" max="4" disabled={active||starting} value={mapping.lag} onChange={e=>setMapping({...mapping,lag:Number(e.target.value)})}/></label>
      {mapping.frequency==='fortnightly'&&<label>First fortnight starts (Monday)<input type="date" disabled={active||starting} value={mapping.anchor} onChange={e=>setMapping({...mapping,anchor:e.target.value})}/></label>}
    </div>
    <p>Confirm the covered-period rule before syncing: weekly periods use Monday–Sunday; fortnightly periods use the anchor above; monthly periods use complete calendar months. An offset of 1 means the previous week or month. Existing records keep their confirmed mappings when their pay dates are unchanged.</p>
    <label className="revenue-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={active||starting}/> I confirm the job and covered-period rule, and allow this backend to temporarily process my Revenue login session and save this employment’s payroll data to my Shiftpay account.</label>
    <div className="revenue-controls"><button className="primary" disabled={!backend||!enabled||!canSync||active||starting||!consent||!mapping.rateId} onClick={start}>Sync payslips with Revenue</button>{active&&<button onClick={cancel}>Cancel sync</button>}</div>
    {enabled&&!canSync&&!active&&<p>Wait for your workspace to finish saving before starting Revenue sync.</p>}
    <p role="status">{message||'Your Revenue credentials are not deliberately saved or logged. The temporary browser closes after syncing, cancellation or expiry.'}</p>{(error||configurationError)&&<p className="error" role="alert">{error||configurationError}</p>}
    {session?.status==='needs_employer'&&<div><h3>Choose employment</h3>{session.choices.map(choice=><button key={choice.id} onClick={()=>choose(choice.id)}>{choice.label}</button>)}</div>}
    {session?.interactive&&<RevenueLogin session={session}/>}
    {!!rows.length&&<><h3>Review import</h3><p>Covered dates are suggested as the previous Monday–Sunday, not inferred from Revenue. Correct each period and choose the matching job. Only selected rows are saved. Corrections replace that imported record; manual payouts are untouched.</p><div className="table-wrap"><table><thead><tr><th>IMPORT</th><th>EMPLOYER / PAY DATE</th><th>GROSS / CHANGE</th><th>JOB / RATE</th><th>COVERED FROM / TO</th></tr></thead><tbody>{rows.map(r=><tr key={r.key}><td><input aria-label={`Import ${r.employerName} ${r.payDate}`} type="checkbox" checked={r.selected} onChange={e=>update(r.key,{selected:e.target.checked})}/></td><td>{r.employerName}<small>{r.payDate} · Employment {r.employmentId}</small></td><td>{money(r.gross)}<small>{payrollChange(r,existing)}</small></td><td><select aria-label={`Job for ${r.payDate}`} value={r.rateId} onChange={e=>update(r.key,{rateId:e.target.value})}><option value="">Choose job</option>{rates.map(rate=><option value={rate.id} key={rate.id}>{rate.name}</option>)}</select></td><td><input aria-label={`Covered from ${r.payDate}`} type="date" value={r.periodStart} onChange={e=>update(r.key,{periodStart:e.target.value})}/><input aria-label={`Covered to ${r.payDate}`} type="date" value={r.periodEnd} onChange={e=>update(r.key,{periodEnd:e.target.value})}/></td></tr>)}</tbody></table></div><div className="revenue-controls"><button className="primary" onClick={save}>Save selected payroll records</button><button onClick={()=>setRows([])}>Discard preview</button></div></>}
    {!!existing.length&&<><h3>Reported payroll reconciliation · EUR</h3><p>Reported net below excludes deductions Revenue does not receive. It is not a confirmed bank payment. Each row compares the selected job and covered dates.</p><div className="table-wrap"><table><thead><tr><th>EMPLOYER / PERIOD</th><th>SHIFT ESTIMATE</th><th>REPORTED GROSS</th><th>DIFFERENCE</th><th>STATUTORY DEDUCTIONS</th><th>REPORTED NET*</th><th>ACTION</th></tr></thead><tbody>{payrollGroups(existing).map(r=>{const x=payrollReconciliation(r,data.shifts);return <tr key={r.key}><td>{r.employerName}<small>Latest pay date {r.payDate} · {r.records.length} submission(s)</small><small>{r.periodStart} – {r.periodEnd}</small></td><td>{money(x.estimate)}</td><td>{money(r.gross)}</td><td className={x.difference<0?'negative':'positive'}>{money(x.difference)}</td><td><small>PAYE {money(r.incomeTax)} · USC {money(r.usc)}</small><small>PRSI {money(r.prsi)} · LPT {money(r.lpt)}</small></td><td>{money(x.reportedNet)}</td><td>{r.records.map(item=><div key={item.key}><small>{item.payDate} · {money(item.gross)}</small><button onClick={()=>setRows([{...item,selected:true}])}>Edit mapping</button><button onClick={()=>{if(confirm('Remove this imported payroll record from Shiftpay? The Revenue record is unchanged.'))onSave({...data,payrollRecords:existing.filter(p=>p.key!==item.key)});}}>Remove</button></div>)}</td></tr>;})}</tbody></table></div></>}
  </section>;
}
