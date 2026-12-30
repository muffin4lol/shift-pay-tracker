import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {normalizePayrollBatch,payrollChange,mergePayrollRecords,payrollReconciliation,validateSavedPayroll,reportedNet,payrollGroups} from '../src/revenue.js';
import {initial,validate,csv} from '../src/storage.js';
import {appURL,revenueURL,validNonce} from '../extension/revenue-sync/policy.js';

const record={employerNumber:'1234567AB',employerName:'Example Café Ltd',employmentId:'1',taxYear:2026,payDate:'2026-11-19',gross:50000,incomeTax:3000,usc:600,prsi:2100,lpt:0};
const rates=[{id:'job',name:'Café',currency:'EUR'}];
const selected=()=>({...normalizePayrollBatch([record])[0],rateId:'job',periodStart:'2026-11-09',periodEnd:'2026-11-15'});
test('Revenue parser reads screenshot-style columns, not year-to-date totals',async()=>{
  const context=vm.createContext({});vm.runInContext(await readFile(new URL('../extension/revenue-sync/parser.js',import.meta.url),'utf8'),context);
  const p=context.ShiftpayRevenueParser;
  const rows=p.parseTable(['Pay date','Gross pay','Pay for Income Tax','Income Tax paid','Pay for USC','USC paid','Employee PRSI paid','LPT deducted','Action'],[['19/11/2026','€500.00','€500.00','€30.00','€500.00','€6.00','€21.00','€0.00','View']],{name:'Example Café Ltd',number:'1234567AB',employmentId:'1'},2026);
  assert.equal(rows[0].gross,50000);assert.equal(rows[0].prsi,2100);assert.equal(rows[0].payDate,'2026-11-19');
  assert.equal(p.money('€1,569.26'),156926);assert.equal(p.money('-€1.25'),-125);
  assert.throws(()=>p.money('1.234,56'));assert.throws(()=>p.money('1,23.00'));assert.throws(()=>p.calendar('31/02/2026'));
  assert.throws(()=>p.parseTable(['Gross pay'],[],{},2026),/columns/);
  assert.throws(()=>p.parseTable(['Pay date','Gross pay','Income Tax paid','USC paid','Employee PRSI paid','LPT deducted'],[['19/11/2025','5','0','0','0','0']],{name:'Example',number:'1234567AB',employmentId:'1'},2026),/different tax year/);
});
test('idempotent import and corrections preserve IDs and manual payouts',()=>{
  const batch=[selected()],saved=mergePayrollRecords([],batch,rates),again=mergePayrollRecords(saved,batch,rates);
  assert.equal(saved[0].id,again[0].id);assert.equal(again.length,1);assert.equal(payrollChange(batch[0],again),'unchanged');
  const correction={...batch[0],gross:51000};assert.equal(payrollChange(correction,again),'correction');
  const updated=mergePayrollRecords(again,[correction],rates);assert.equal(updated[0].gross,51000);assert.equal(updated[0].id,saved[0].id);
  const data=initial();data.payouts=[{id:'manual',date:'2026-11-19',week:'2026-11-09',currency:'EUR',amount:44000,notes:'Bank receipt'}];data.rates=[{...rates[0],amount:15}];data.payrollRecords=updated;
  assert.equal(validate(JSON.parse(JSON.stringify(data))).payouts[0].amount,44000);assert.equal(data.payouts.length,1);assert.match(csv(data),/Revenue payroll/);
});
test('gross reconciliation isolates jobs, currency and confirmed covered dates',()=>{
  const r=selected(),shift=(id,day,currency,total)=>({date:day,pay:{rate:{id,currency},hours:1,base:total,extra:0,total}});
  const x=payrollReconciliation(r,[shift('job','2026-11-09','EUR',30000),shift('job','2026-11-15','EUR',20000),shift('other','2026-11-10','EUR',99999),shift('job','2026-11-16','EUR',99999),shift('job','2026-11-10','GBP',99999)]);
  assert.equal(x.estimate,50000);assert.equal(x.difference,0);assert.equal(reportedNet(r),44300);
});
test('ambiguous same-day submissions fail closed; explicit reference distinguishes them',()=>{
  assert.throws(()=>normalizePayrollBatch([record,record]),/submission references/);
  assert.equal(normalizePayrollBatch([{...record,reference:'A'},{...record,reference:'B'}]).length,2);
  assert.notEqual(normalizePayrollBatch([record])[0].key,normalizePayrollBatch([{...record,employmentId:'2'}])[0].key);
});
test('invalid input, mappings and backup duplicates are rejected without mutation',()=>{
  assert.throws(()=>normalizePayrollBatch([{...record,gross:1.5}]),/amount/);
  assert.throws(()=>normalizePayrollBatch([{...record,payDate:'2025-11-19'}]),/year/);
  assert.throws(()=>mergePayrollRecords([],[{...selected(),periodEnd:'2026-10-01'}],rates),/From date/);
  assert.throws(()=>mergePayrollRecords([],[{...selected(),rateId:'unknown'}],rates),/EUR job/);
  const saved=mergePayrollRecords([],[selected()],rates);assert.throws(()=>validateSavedPayroll([...saved,...saved]),/duplicate/);
  const normalized=normalizePayrollBatch([{...record,password:'secret',ppsn:'private'}])[0];assert.equal(normalized.password,undefined);assert.equal(normalized.ppsn,undefined);
});
test('bridge allowlist excludes other GitHub projects, lookalike domains and unsafe nonce',()=>{
  assert.ok(appURL('https://muffin4lol.github.io/shift-pay-tracker/'));assert.ok(appURL('http://localhost:5174/'));
  assert.equal(appURL('https://muffin4lol.github.io/other/'),false);assert.equal(appURL('https://muffin4lol.github.io.evil.test/shift-pay-tracker/'),false);
  assert.ok(revenueURL('https://www.ros.ie/paye-online-web/pos_overview'));assert.equal(revenueURL('https://www.ros.ie.evil.test/'),false);
  assert.ok(validNonce('ab'.repeat(16)));assert.equal(validNonce('abc'),false);
});
test('multiple submissions for one covered period are aggregated and overlapping periods rejected',()=>{
  const first=selected(),second={...first,payDate:'2026-11-20',gross:10000};delete second.key;
  const records=mergePayrollRecords([],[first,second],rates),groups=payrollGroups(records);
  assert.equal(groups.length,1);assert.equal(groups[0].gross,60000);assert.equal(groups[0].records.length,2);
  assert.throws(()=>mergePayrollRecords(records,[{...first,periodStart:'2026-11-10'}],rates),/overlap/);
});
test('extension worker binds a collection to its originating tab/nonce and clears delivery',async()=>{
  let handler,onRemoved,onUpdated,stored={},now=0;const created=[];
  const source=(await readFile(new URL('../extension/revenue-sync/background.js',import.meta.url),'utf8')).replace(/^import .*?;\n/,'');
  const context=vm.createContext({appURL,revenueURL,validNonce,MAX_SESSION_MS:1000,Date:{now:()=>now},chrome:{
    storage:{session:{async get(){return structuredClone(stored);},async set(value){stored=structuredClone(value);},async remove(){stored={};}}},
    runtime:{onMessage:{addListener(fn){handler=fn;}}},
    tabs:{async create(options){created.push(options);return {id:20};},async update(){},onRemoved:{addListener(fn){onRemoved=fn;}},onUpdated:{addListener(fn){onUpdated=fn;}}}
  }});
  vm.runInContext(source,context);
  const app={url:'https://muffin4lol.github.io/shift-pay-tracker/',frameId:0,tab:{id:10}},revenue={url:'https://www.ros.ie/paye-online-web/pos_overview',frameId:0,tab:{id:20}},nonce='ab'.repeat(16);
  const send=(m,sender=app)=>new Promise(resolve=>handler(m,sender,resolve));
  assert.equal((await send({type:'START',year:2026,nonce})).type,'STATUS');assert.match(created[0].url,/^https:\/\/www\.ros\.ie\/myaccount/);
  assert.equal((await send({type:'CONTEXT'},revenue)).nonce,undefined);
  assert.equal((await send({type:'COLLECT',rows:[record]}, {...revenue,tab:{id:99}})).active,false);
  await send({type:'COLLECT',rows:[record]},revenue);await send({type:'FINISH'},revenue);
  assert.equal((await send({type:'STATUS',nonce:'cd'.repeat(16)})).type,'EXPIRED');
  const result=await send({type:'STATUS',nonce});assert.equal(result.type,'RESULT');assert.equal(result.rows.length,1);assert.equal(Object.keys(stored).length,0);
  assert.equal((await send({type:'STATUS',nonce})).type,'EXPIRED');
  await send({type:'START',year:2026,nonce});await onUpdated(10,{status:'loading'});assert.equal(Object.keys(stored).length,0);
  await send({type:'START',year:2026,nonce});await onRemoved(20);assert.equal(Object.keys(stored).length,0);
  await send({type:'START',year:2026,nonce});now=1001;assert.equal((await send({type:'STATUS',nonce})).type,'EXPIRED');
  assert.equal((await send({type:'START',year:2026,nonce},{...app,url:'https://evil.test'})).type,'ERROR');
});
