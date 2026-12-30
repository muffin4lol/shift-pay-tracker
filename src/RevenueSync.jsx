import React,{useEffect,useRef,useState} from 'react';
import {addDays,weekOf} from './pay.js';
import {normalizePayrollBatch,payrollChange,mergePayrollRecords,payrollReconciliation,payrollGroups} from './revenue.js';

const money=n=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(n/100);
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export default function RevenueSync({data,onSave,accountName}){
  const token=useRef(nonce()),running=useRef(false),[available,setAvailable]=useState(false),[active,setActive]=useState(false),[year,setYear]=useState(new Date().getFullYear()),[message,setMessage]=useState('Checking for the Chrome extension…'),[rows,setRows]=useState([]),[error,setError]=useState(''),[consent,setConsent]=useState(false);
  const existing=data.payrollRecords||[],rates=data.rates.filter(r=>r.currency==='EUR');
  const send=(type,extra={})=>window.postMessage({channel:'shiftpay-revenue-request',type,nonce:token.current,...extra},location.origin);
  useEffect(()=>{
    const listener=event=>{
      const m=event.data;if(event.source!==window||event.origin!==location.origin||m?.channel!=='shiftpay-revenue-response'||m.nonce!==token.current)return;
      if(m.type==='READY'){setAvailable(true);setMessage(old=>old==='Checking for the Chrome extension…'||old.startsWith('Install the prototype')?'Extension connected. Start a sync to open Revenue.':old);}
      if(m.type==='STATUS')setMessage(m.message);
      if(['CANCELLED','EXPIRED','ERROR'].includes(m.type)){running.current=false;setActive(false);if(m.type==='ERROR')setError(m.message);else setMessage(m.message);}
      if(m.type==='RESULT'){
        running.current=false;setActive(false);
        try{const parsed=normalizePayrollBatch(m.rows);setRows(parsed.map(r=>{const old=(dataRef.current.payrollRecords||[]).find(p=>p.key===r.key);return {...r,selected:payrollChange(r,dataRef.current.payrollRecords||[])!=='unchanged',rateId:old?.rateId||'',periodStart:old?.periodStart||addDays(weekOf(r.payDate),-7),periodEnd:old?.periodEnd||addDays(weekOf(r.payDate),-1)};}));setMessage(`${parsed.length} records received. Assign a job and confirm the covered dates before saving.`);}
        catch(e){setError(e.message);}
      }
    };
    window.addEventListener('message',listener);send('PING');
    const timer=setInterval(()=>send(running.current?'STATUS':'PING'),3000);
    const missing=setTimeout(()=>setMessage(m=>m==='Checking for the Chrome extension…'?'Install the prototype extension, then reload this page.':m),4000);
    return()=>{clearInterval(timer);clearTimeout(missing);if(running.current)send('CANCEL');window.removeEventListener('message',listener);};
  },[]);
  const dataRef=useRef(data);dataRef.current=data;
  const update=(key,values)=>setRows(rs=>rs.map(r=>r.key===key?{...r,...values}:r));
  const start=()=>{setError('');setRows([]);running.current=true;setActive(true);send('START',{year:Number(year)});setMessage('Opening Revenue…');};
  function save(){
    try{
      const selected=rows.filter(r=>r.selected);if(!selected.length)throw Error('Select at least one record');
      const next=mergePayrollRecords(data.payrollRecords||[],selected,data.rates);
      if(onSave({...data,payrollRecords:next})){setRows([]);setMessage(`${selected.length} payroll records saved locally. Check the header for cloud save confirmation.`);setError('');}
    }catch(e){setError(e.message);}
  }
  return <section className="panel revenue-panel" aria-labelledby="revenue-heading">
    <h2 id="revenue-heading">Revenue payroll sync <span className="pill">Chrome prototype</span></h2>
    <p>Import employer-reported payroll after logging in directly on Revenue. This desktop extension reads payroll pages; it does not file returns or store Revenue credentials.</p>
    <p>Records will be reviewed and saved to <strong>{accountName}</strong>. Bank receipts remain separate. Only gross pay is compared with gross shift estimates.</p>
    <div className="revenue-controls"><label>Tax year<input type="number" min="2019" max="2100" value={year} disabled={active} onChange={e=>setYear(e.target.value)}/></label><button className="primary" disabled={!available||active||!consent||!rates.length} onClick={start}>Sync payslips with Revenue</button>{active&&<button onClick={()=>send('CANCEL')}>Cancel sync</button>}<a href={`${import.meta.env.BASE_URL}revenue-sync-extension.zip`} download>Download extension</a><a href={`${import.meta.env.BASE_URL}revenue-sync-setup.html`} target="_blank" rel="noreferrer">Setup guide</a></div>
    <label className="revenue-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={active}/> Allow this sync to transfer selected employer payroll dates, gross pay and statutory deductions from Revenue to this Shiftpay account for review.</label>
    {!rates.length&&<p>Add a EUR hourly rate in Settings before importing.</p>}
    <p role="status">{message}</p>{error&&<p className="error" role="alert">{error}</p>}
    {!!rows.length&&<><h3>Review import</h3><p>Covered dates are suggested as the previous Monday–Sunday, not inferred from Revenue. Correct each period and choose the matching job. Only selected rows are saved. Corrections replace that imported record; manual payouts are untouched.</p><div className="table-wrap"><table><thead><tr><th>IMPORT</th><th>EMPLOYER / PAY DATE</th><th>GROSS / CHANGE</th><th>JOB / RATE</th><th>COVERED FROM / TO</th></tr></thead><tbody>{rows.map(r=><tr key={r.key}><td><input aria-label={`Import ${r.employerName} ${r.payDate}`} type="checkbox" checked={r.selected} onChange={e=>update(r.key,{selected:e.target.checked})}/></td><td>{r.employerName}<small>{r.payDate} · Employment {r.employmentId}</small></td><td>{money(r.gross)}<small>{payrollChange(r,existing)}</small></td><td><select aria-label={`Job for ${r.payDate}`} value={r.rateId} onChange={e=>update(r.key,{rateId:e.target.value})}><option value="">Choose job</option>{rates.map(rate=><option value={rate.id} key={rate.id}>{rate.name}</option>)}</select></td><td><input aria-label={`Covered from ${r.payDate}`} type="date" value={r.periodStart} onChange={e=>update(r.key,{periodStart:e.target.value})}/><input aria-label={`Covered to ${r.payDate}`} type="date" value={r.periodEnd} onChange={e=>update(r.key,{periodEnd:e.target.value})}/></td></tr>)}</tbody></table></div><div className="revenue-controls"><button className="primary" onClick={save}>Save selected payroll records</button><button onClick={()=>setRows([])}>Discard preview</button></div></>}
    {!!existing.length&&<><h3>Reported payroll reconciliation · EUR</h3><p>Reported net below excludes deductions Revenue does not receive. It is not a confirmed bank payment. Each row compares the selected job and covered dates.</p><div className="table-wrap"><table><thead><tr><th>EMPLOYER / PERIOD</th><th>SHIFT ESTIMATE</th><th>REPORTED GROSS</th><th>DIFFERENCE</th><th>STATUTORY DEDUCTIONS</th><th>REPORTED NET*</th><th>ACTION</th></tr></thead><tbody>{payrollGroups(existing).map(r=>{const x=payrollReconciliation(r,data.shifts);return <tr key={r.key}><td>{r.employerName}<small>Latest pay date {r.payDate} · {r.records.length} submission(s)</small><small>{r.periodStart} – {r.periodEnd}</small></td><td>{money(x.estimate)}</td><td>{money(r.gross)}</td><td className={x.difference<0?'negative':'positive'}>{money(x.difference)}</td><td><small>PAYE {money(r.incomeTax)} · USC {money(r.usc)}</small><small>PRSI {money(r.prsi)} · LPT {money(r.lpt)}</small></td><td>{money(x.reportedNet)}</td><td>{r.records.map(item=><div key={item.key}><small>{item.payDate} · {money(item.gross)}</small><button onClick={()=>setRows([{...item,selected:true}])}>Edit mapping</button><button onClick={()=>{if(confirm('Remove this imported payroll record from Shiftpay? The Revenue record is unchanged.'))onSave({...data,payrollRecords:existing.filter(p=>p.key!==item.key)});}}>Remove</button></div>)}</td></tr>;})}</tbody></table></div></>}
  </section>;
}
