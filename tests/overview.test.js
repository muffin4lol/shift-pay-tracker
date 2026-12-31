import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {monthBounds,overviewReport} from '../src/overview.js';
const shift=(day,total,currency='EUR')=>({date:day,start:'23:30',end:'01:00',pay:{total,rate:{currency}}});
const data=[shift('2025-12-31',100),shift('2026-01-01',200),shift('2026-12-21',12000),shift('2026-12-31',18000),shift('2026-12-31',50000,'GBP')];
test('all time links all accessible shifts and earnings but never creates an all-time projection',()=>{
 const report=overviewReport(data,{asOf:'2026-12-01'});assert.equal(report.total,30300);assert.equal(report.count,4);assert.equal(report.shifts.length,4);assert.equal(report.projection.kind,'all-time');assert.equal(report.projection.daysLeft,null);assert.equal(report.label,'All time');
});
test('selected month links earnings, projection and shifts including future scheduled snapshots',()=>{
 const report=overviewReport(data,{period:'2026-12',asOf:'2026-12-01'});assert.equal(report.total,30000);assert.equal(report.count,2);assert.deepEqual(report.shifts,data.slice(2,4));assert.equal(report.projection.kind,'ready');assert.equal(report.projection.total,report.total);assert.equal(report.projection.tracked,report.total);assert.equal(report.projection.daysLeft,30);assert.equal(report.label,'December 2026');
});
test('populated → empty → all time recomputes all three areas without carrying forward data',()=>{
 const populated=overviewReport(data,{period:'2026-12',asOf:'2026-12-31'}),empty=overviewReport(data,{period:'2026-11',asOf:'2026-12-31'}),all=overviewReport(data,{asOf:'2026-12-31'});
 assert.equal(populated.projection.daysLeft,0);assert.equal(empty.total,0);assert.equal(empty.count,0);assert.deepEqual(empty.shifts,[]);assert.equal(empty.projection.kind,'empty');assert.equal(empty.projection.total,0);assert.equal(empty.breakdown[0].total,0);assert.equal(all.count,4);assert.equal(all.projection.kind,'all-time');
});
test('month bounds are inclusive/exclusive across December/January and leap years',()=>{
 assert.deepEqual(monthBounds('2026-12'),{start:'2026-12-01',endExclusive:'2027-01-01'});assert.deepEqual(monthBounds('2024-02'),{start:'2024-02-01',endExclusive:'2024-03-01'});
 const boundary=[shift('2026-12-31',101),shift('2027-01-01',202)];assert.equal(overviewReport(boundary,{period:'2026-12'}).total,101);assert.equal(overviewReport(boundary,{period:'2027-01'}).total,202);
 for(const period of ['2026-00','2026-13','2026-1','2026-02-01','invalid'])assert.throws(()=>monthBounds(period));
});
test('same month in different years remains distinct and options include empty calendar months',()=>{
 const r=overviewReport(data,{period:'2025-12',asOf:'2026-12-01'});assert.equal(r.total,100);assert.ok(r.months.includes('2025-12'));assert.ok(r.months.includes('2026-12'));assert.ok(r.months.includes('2026-11'));assert.ok(r.months.includes('2025-01'));assert.equal(new Set(r.months).size,r.months.length);assert.equal(r.months[0],'2026-12');
});
test('empty workspaces offer current-year months; currency changes preserve the selected period with zero matches',()=>{
 const blank=overviewReport([],{asOf:'2026-04-15'});assert.equal(blank.months.length,12);assert.equal(blank.total,0);assert.equal(blank.projection.kind,'all-time');
 const eur=overviewReport(data,{period:'2026-12',asOf:'2026-12-01',currency:'EUR'}),gbp=overviewReport(data,{period:'2026-12',asOf:'2026-12-01',currency:'GBP'}),usd=overviewReport(data,{period:'2026-12',asOf:'2026-12-01',currency:'USD'});assert.equal(eur.total,30000);assert.equal(gbp.total,50000);assert.equal(usd.total,0);assert.equal(usd.period,'2026-12');assert.ok(usd.months.includes(usd.period));
});
test('days remaining excludes today; past months show zero and future months show their full duration',()=>{
 const asOf='2026-12-10';assert.equal(overviewReport(data,{period:'2026-12',asOf}).projection.daysLeft,21);assert.equal(overviewReport(data,{period:'2026-11',asOf}).projection.daysLeft,0);assert.equal(overviewReport(data,{period:'2027-01',asOf}).projection.daysLeft,31);assert.equal(overviewReport(data,{period:'2024-02',asOf:'2024-02-01'}).projection.daysLeft,28);
});
test('zero-pay shifts are tracked rather than treated as empty; integer cents remain exact and snapshots are unchanged',()=>{
 const recorded=[shift('2026-01-01',29),shift('2026-01-31',0)],before=structuredClone(recorded);const report=overviewReport(recorded,{period:'2026-01',asOf:'2026-01-01'});assert.equal(report.count,2);assert.equal(report.total,29);assert.equal(report.projection.kind,'ready');assert.deepEqual(recorded,before);
});
test('month boundaries and overnight start dates are identical in Dublin, Los Angeles and Auckland',()=>{
 const code=`import {overviewReport} from './src/overview.js';console.log(JSON.stringify(overviewReport(${JSON.stringify(data)},{period:'2026-12',asOf:'2026-12-31'})));`;
 const results=['Europe/Dublin','America/Los_Angeles','Pacific/Auckland'].map(TZ=>execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),env:{...process.env,TZ},encoding:'utf8'}));assert.equal(results[0],results[1]);assert.equal(results[1],results[2]);
});

test('direct month selection supports October 2026 and arbitrary earlier years without inventing earnings',()=>{
 const october=overviewReport([shift('2026-10-31',12000),...data],{period:'2026-10',asOf:'2026-12-31'});assert.equal(october.total,12000);assert.equal(october.count,1);assert.equal(october.projection.total,12000);
 const earlier=overviewReport(data,{period:'1995-03',asOf:'2026-12-31'});assert.equal(earlier.total,0);assert.equal(earlier.count,0);assert.equal(earlier.label,'March 1995');assert.equal(earlier.projection.kind,'empty');assert.ok(earlier.months.includes('1995-03'));assert.ok(earlier.months.length<100);
});
