import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePayslip,moneyFromText,applyPayslip} from '../src/payslip.js';
import {initial,validate} from '../src/storage.js';
const fingerprint='a'.repeat(64),draft={amount:123456,date:'2026-12-31',week:'2026-12-25',currency:'EUR',notes:'Reviewed',fingerprint};
test('labelled current net pay and Irish pay date are extracted in integer cents',()=>{
  const p=parsePayslip('Gross Pay 1,500.00\nNet Pay: EUR 1,234.56\nPay Date: 31/12/2026\nPeriod Ending: 27/12/2026\nNet Pay YTD: 14,000.00');
  assert.equal(p.amount,123456);assert.equal(p.date,'2026-12-31');assert.equal(p.currency,'EUR');assert.equal(p.periodEnd,'2026-12-27');
});
test('separate label/value lines and ISO dates are supported; zero is retained',()=>{
  const p=parsePayslip('Net Payment\n€0.00\nPayment Date\n2026-01-01');assert.equal(p.amount,0);assert.equal(p.date,'2026-01-01');
});
test('gross, YTD, malformed values and ambiguous multiple payslips are never guessed as actual pay',()=>{
  for(const text of ['Gross Pay: €500.00\nNet Pay YTD: €5,000.00','Net Pay: €12,34.00','Net Pay: -€45.00','Net Pay: €50.00\nNet Pay: €60.00','Net Pay Current YTD\n500.00 4000.00'])assert.equal(parsePayslip(text).amount,null);
  assert.equal(parsePayslip('Net Pay: €50.00\nPay Date: 31/02/2026').date,'');
  assert.equal(parsePayslip('Net Pay: €50.00\nPay Date: 01/01/2026\nPay Date: 02/01/2026').date,'');
  assert.equal(parsePayslip('Net Pay: 50.00\nUSD CAD').currency,'');
});
test('money parsing avoids floating point drift and rejects unsupported formats',()=>{
  assert.equal(moneyFromText('0.29'),29);assert.equal(moneyFromText('€1,234.56'),123456);
  for(const v of ['12,34.56','1e3','1.999','-1.00','Infinity','10000000.01'])assert.throws(()=>moneyFromText(v));
});
test('PDF creates one payout with confirmed covered week and repeat imports update that ID',()=>{
  const first=applyPayslip([] ,draft);assert.equal(first.length,1);assert.equal(first[0].week,'2026-12-21');assert.equal(first[0].amount,123456);
  assert.throws(()=>applyPayslip(first,draft),/already linked/);
  const second=applyPayslip(first,{...draft,targetId:first[0].id,amount:123457});assert.equal(second.length,1);assert.equal(second[0].id,first[0].id);assert.equal(second[0].amount,123457);
  assert.equal(first[0].amount,123456);
});
test('explicit update preserves other manual payouts and validation round-trips cloud/backup metadata',()=>{
  const manual={id:'manual',amount:25000,date:'2026-12-01',week:'2026-11-30',currency:'EUR',notes:'Bank'};
  const result=applyPayslip([manual],{...draft,targetId:'manual'});assert.equal(result.length,1);assert.equal(result[0].id,'manual');
  const data={...initial(),payouts:result};assert.deepEqual(validate(JSON.parse(JSON.stringify(data))).payouts,result);
  assert.throws(()=>validate({...data,payouts:[...result,{...result[0],id:'copy'}]}),/Duplicate payslip/);
  assert.throws(()=>applyPayslip([manual],{...draft,targetId:'missing'}),/no longer/);
  assert.throws(()=>applyPayslip([],{...draft,week:''}));assert.throws(()=>applyPayslip([],{...draft,amount:1.23}));
});

test('side-by-side payslip net pay and a credit-transfer date ignore adjacent labelled YTD deductions',()=>{
 const result=parsePayslip('This Week Year to Date Payment\nTaxable gross pay € 500.00 Taxable gross pay € 5,000.00\nNet pay € 432.10 USC € 20.00\nPaid by Credit transfer 31/12/2026');
 assert.equal(result.amount,43210);assert.equal(result.date,'2026-12-31');assert.equal(result.currency,'EUR');
 assert.equal(parsePayslip('Net pay € 432.10 € 5,000.00').amount,null);
 assert.equal(parsePayslip('Net pay € 432.10 YTD € 5,000.00').amount,null);
});

test('week-ending label with fragmented PDF text and month name fills Monday automatically',()=>{
 const result=parsePayslip('Example Person Week Endi ng 15 No v 2026\nNet Pay: EUR 432.10');
 assert.equal(result.week,'2026-11-09');assert.equal(result.periodEnd,'2026-11-15');assert.equal(result.weekSource,'week-ending date');assert.ok(!result.warnings.some(w=>w.includes('week')));
});
test('week-ending numeric dates and named dates span calendar years without timezone shifts',()=>{
 for(const label of ['Week ending: 03/01/2027','Week End: 3 January 2027','Week Ending\n2027-01-03'])assert.equal(parsePayslip(label).week,'2026-12-28');
});
test('explicit seven-day Monday to Sunday periods fill automatically',()=>{
 for(const label of ['Pay Period: 2026-12-28 to 2027-01-03','Period from 28/12/2026 - 03/01/2027','Period Start: 28/12/2026\nPeriod End: 03/01/2027'])assert.equal(parsePayslip(label).week,'2026-12-28');
});
test('payment dates, generic period ends, long periods and conflicting periods do not guess a week',()=>{
 for(const label of ['Pay Date: 19/11/2026','Period Ending: 15/11/2026','Monthly\nWeek Ending: 15/11/2026','Bi-weekly\nWeek Ending: 15/11/2026','Pay frequency 2 weekly\nWeek Ending: 15/11/2026','Week Ending: 14/11/2026','Week Ending: 31/02/2026','Week Ending: 15/11/2026\nWeek Ending: 22/11/2026','Period: 01/11/2026 to 30/11/2026','Period: 10/11/2026 to 16/11/2026']){const result=parsePayslip(label);assert.equal(result.week,'',label);assert.ok(result.warnings.some(w=>/week|period/i.test(w)),label);}
});
