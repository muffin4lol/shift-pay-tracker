import React,{useEffect,useRef,useState} from 'react';
import {parsePayslip,moneyFromText,applyPayslip} from './payslip.js';
import FloatingSelect from './components/FloatingSelect.jsx';
import FloatingDatePicker from './components/FloatingDatePicker.jsx';
const currencyList=['EUR','GBP','USD','CAD','AUD'];
export default function PayslipImport({payouts,currency,onSave}){
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  async function upload(event){
    const file=event.target.files[0];event.target.value='';if(!file)return;
    setBusy(true);setError('');setMessage('');setDraft(null);
    try{
      const {readPayslipPdf}=await import('./payslipPdf.js');
      const {text,fingerprint}=await readPayslipPdf(file);if(!live.current)return;
      const parsed=parsePayslip(text),existing=payouts.find(p=>p.payslip?.fingerprint===fingerprint);
      setDraft({fingerprint,targetId:existing?.id||'',amount:existing?(existing.amount/100).toFixed(2):parsed.amount===null?'':(parsed.amount/100).toFixed(2),date:existing?.date||parsed.date,week:existing?.week||parsed.week||'',currency:existing?.currency||parsed.currency||currency,notes:existing?.notes||'Payslip PDF import',warnings:parsed.warnings,periodEnd:parsed.periodEnd,detectedWeek:parsed.week,weekSource:parsed.weekSource});
      if(existing)setMessage('This PDF was imported before. Saving will update its existing payout.');
    }catch(e){if(live.current)setError(e.message);}finally{if(live.current)setBusy(false);}
  }
  function submit(event){
    event.preventDefault();setError('');
    try{const next=applyPayslip(payouts,{...draft,amount:moneyFromText(draft.amount)});if(onSave(next)){setMessage(draft.targetId?'Payout updated. Check the header for cloud save status.':'Payout added. Check the header for cloud save status.');setDraft(null);}}catch(e){setError(e.message);}
  }
  const change=(key,value)=>setDraft(d=>({...d,[key]:value}));
  return <section className="panel payslip-import" aria-labelledby="payslip-heading">
    <h2 id="payslip-heading">Import a payslip PDF</h2>
    <p>Fill payout details from a payslip, then review and save. The PDF is read on this device and is not uploaded or stored. Only the payout fields and a duplicate-check fingerprint sync to your account.</p>
    <label className="file-cta">{busy?'Reading payslip…':'Choose payslip PDF'}<input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={upload}/></label>
    <p className="form-help">Text-based PDFs · up to 10 MB / 10 pages. Scans and payroll history tables are not automatically recognised. Manual entry remains available below.</p>
    {busy&&<p role="status" className="notice" style={{marginTop:14}}>Reading payslip on your device…</p>}
    {error&&<p className="error" role="alert" style={{marginTop:14}}>{error}</p>}
    {message&&<p role="status" className="notice" style={{marginTop:14}}>{message}</p>}
    {draft&&<form onSubmit={submit}>
      <h3>Review payout details</h3>
      {draft.warnings.length>0&&<ul>{draft.warnings.map(w=><li key={w}>{w}</li>)}</ul>}
      {draft.detectedWeek?<p role="status" style={{fontSize:12,color:'var(--muted)',margin:'0 0 14px'}}>Detected week starting {draft.detectedWeek} from the payslip’s {draft.weekSource}{draft.periodEnd?` (${draft.periodEnd})`:''}. {draft.week!==draft.detectedWeek?'Keeping your saved or edited week; review the difference.':'The covered week is filled in below; you can change it.'}</p>:draft.periodEnd&&<p style={{fontSize:12,color:'var(--muted)',margin:'0 0 14px'}}>Document period end: {draft.periodEnd}. Confirm which week this payout covers.</p>}
      <label>Add or update<FloatingSelect ariaLabel="Add or update payout" value={draft.targetId} onChange={v=>change('targetId',v)} options={[{value:'',label:'Add a new payout'},...payouts.map(p=>({value:p.id,label:`Update ${p.date} · ${p.currency} ${(p.amount/100).toFixed(2)} · week ${p.week}`}))]}/></label>
      <div className="form-row"><label>Net amount received<input required inputMode="decimal" value={draft.amount} onChange={e=>change('amount',e.target.value)} placeholder="273.45"/></label><label>Currency<FloatingSelect ariaLabel="Payslip currency" value={draft.currency} onChange={v=>change('currency',v)} options={currencyList}/></label></div>
      <div className="form-row"><label>Payment date<FloatingDatePicker roleLabel="Payment date" ariaLabel="Payment date" value={draft.date} onChange={v=>change('date',v)}/></label><label>Week covered (any date)<FloatingDatePicker roleLabel="Week covered" ariaLabel="Week covered" value={draft.week} onChange={v=>change('week',v)}/></label></div>
      <label>Notes<textarea maxLength="2000" value={draft.notes} onChange={e=>change('notes',e.target.value)}/></label>
      {payouts.some(p=>p.id!==draft.targetId&&p.date===draft.date&&p.currency===draft.currency&&(p.amount/100).toFixed(2)===draft.amount)&&<p className="notice">A payout with the same date and amount exists. Select it above to update rather than add another payment.</p>}
      <p className="form-help">Use the current-period net pay, not gross pay or year-to-date totals. A payslip is not proof of a bank deposit. Selecting an existing payout replaces its details when you save.</p>
      <div className="entry-actions"><button className="primary">{draft.targetId?'Update payout':'Add payout'}</button><button type="button" onClick={()=>setDraft(null)}>Cancel import</button></div>
    </form>}
  </section>;
}
