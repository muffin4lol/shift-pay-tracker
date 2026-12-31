import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {earningsReport,earningsPreset,availableMonthOptions,monthRange,monthlyProjection} from '../src/reports.js';
const shift=(date,total,currency='EUR')=>({date,start:'23:30',end:'01:00',pay:{total,rate:{currency}}});

test('all-time earnings sum gross snapshots in cents and isolate currencies',()=>{
 const shifts=[shift('2026-01-02',101),shift('2026-01-03',202),shift('2026-03-01',10000,'GBP')];
 const r=earningsReport(shifts,{currency:'EUR'});assert.equal(r.total,303);assert.equal(r.count,2);assert.deepEqual(r.months.map(m=>m.key),['2026-01']);assert.equal(earningsReport(shifts,{currency:'GBP'}).total,10000);
});
test('months are chronological, grouped by year and include every zero month between records',()=>{
 const r=earningsReport([shift('2026-03-31',350),shift('2025-12-31',100),shift('2026-01-01',200)]);
 assert.deepEqual(r.months,[{key:'2025-12',year:2025,month:12,total:100,count:1},{key:'2026-01',year:2026,month:1,total:200,count:1},{key:'2026-02',year:2026,month:2,total:0,count:0},{key:'2026-03',year:2026,month:3,total:350,count:1}]);
 const years=earningsReport([shift('2025-01-01',10),shift('2026-01-01',20)]);assert.equal(years.months.length,13);assert.equal(years.months[0].total,10);assert.equal(years.months[12].total,20);
});
test('range is inclusive at both ends, with same-day and partial-month ranges',()=>{
 const shifts=[shift('2026-01-14',1),shift('2026-01-15',10),shift('2026-02-01',20),shift('2026-03-15',30),shift('2026-03-16',100)];
 const r=earningsReport(shifts,{from:'2026-01-15',to:'2026-03-15'});assert.equal(r.total,60);assert.equal(r.count,3);assert.deepEqual(r.months.map(m=>m.total),[10,20,30]);assert.equal(earningsReport(shifts,{from:'2026-03-15',to:'2026-03-15'}).total,30);
});
test('empty data and fully empty explicit ranges preserve zero months',()=>{
 assert.deepEqual(earningsReport([]).months,[]);assert.equal(earningsReport([]).total,0);
 const r=earningsReport([shift('2025-01-01',100)],{from:'2026-01-01',to:'2026-03-31'});assert.equal(r.count,0);assert.equal(r.total,0);assert.deepEqual(r.months.map(m=>m.total),[0,0,0]);
 const zero=earningsReport([shift('2026-01-01',0)]);assert.equal(zero.count,1);assert.equal(zero.total,0);
});
test('single-ended filters are open-ended and clear returns all-time data',()=>{
 const shifts=[shift('2026-01-01',10),shift('2026-03-01',30)];assert.equal(earningsReport(shifts,{from:'2026-02-01'}).total,30);assert.equal(earningsReport(shifts,{to:'2026-02-01'}).total,10);assert.equal(earningsReport(shifts,{from:'',to:''}).total,40);
 assert.equal(earningsReport(shifts,{from:'2027-02-01'}).months.length,1);assert.equal(earningsReport(shifts,{to:'2025-12-01'}).months.length,1);
});
test('invalid ranges, impossible dates and unsafe money fail clearly',()=>{
 assert.throws(()=>earningsReport([],{from:'2026-02-02',to:'2026-02-01'}),/From date on or before/);assert.throws(()=>earningsReport([],{from:'2026-02-30'}),/Invalid date/);assert.throws(()=>earningsReport([],{to:'invalid'}),/Invalid date/);assert.throws(()=>earningsReport([shift('2026-01-01',0.1)]),/invalid earnings/);assert.throws(()=>earningsReport([shift('2026-01-01',Number.MAX_SAFE_INTEGER),shift('2026-01-02',1)]),/too large/);
});
test('presets use complete prior month, calendar three months and current periods through today',()=>{
 const day='2026-11-04';assert.deepEqual(earningsPreset('This Month',day),{from:'2026-11-01',to:day});assert.deepEqual(earningsPreset('Last Month',day),{from:'2026-10-01',to:'2026-10-31'});assert.deepEqual(earningsPreset('Last 3 Months',day),{from:'2026-09-01',to:day});assert.deepEqual(earningsPreset('This Year',day),{from:'2026-01-01',to:day});
 assert.deepEqual(earningsPreset('Last Month','2026-01-02'),{from:'2025-12-01',to:'2025-12-31'});assert.deepEqual(earningsPreset('Last Month','2024-03-15'),{from:'2024-02-01',to:'2024-02-29'});assert.deepEqual(earningsPreset('Last 3 Months','2026-01-02'),{from:'2025-11-01',to:'2026-01-02'});assert.throws(()=>earningsPreset('Other',day),/Unknown/);
});
test('overnight and boundary shifts stay in their recorded calendar month in all timezones',()=>{
 const code=`import {earningsReport} from './src/reports.js';console.log(JSON.stringify(earningsReport(${JSON.stringify([shift('2026-03-31',10),shift('2026-04-01',20)])})));`;
 const outputs=['Europe/Dublin','America/Los_Angeles','Pacific/Auckland'].map(TZ=>execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),env:{...process.env,TZ},encoding:'utf8'}));assert.equal(outputs[0],outputs[1]);assert.equal(outputs[1],outputs[2]);assert.deepEqual(JSON.parse(outputs[0]).months.map(m=>m.total),[10,20]);
});
test('large workspaces aggregate without floating-point drift or mutating records',()=>{
 const shifts=Array.from({length:50000},(_,i)=>shift(i%2?'2026-01-31':'2026-03-01',i%2?101:202));const before=shifts[0];const r=earningsReport(shifts);assert.equal(r.total,7575000);assert.equal(r.count,50000);assert.deepEqual(r.months.map(m=>m.total),[2525000,0,5050000]);assert.equal(shifts[0],before);
});
test('monthly projection matches month-end tracked total and paces mid-month estimates safely',()=>{
 const shifts=[shift('2026-12-05',15000),shift('2026-12-10',30000),shift('2026-12-20',33000),shift('2026-12-10',99999,'GBP'),shift('2026-11-30',50000)];
 const end=monthlyProjection(shifts,'EUR','2026-12-31');
 assert.equal(end.monthLabel,'December 2026');
 assert.equal(end.tracked,78000);
 assert.equal(end.projected,78000);
 assert.equal(end.daysLeft,0);
 const mid=monthlyProjection(shifts,'EUR','2026-12-15');
 assert.equal(mid.tracked,78000);
 assert.equal(mid.projected,93000); // 45000 earned through Dec 15 * 31/15
 assert.equal(mid.daysLeft,16);
 const futureOnly=monthlyProjection([shift('2026-12-28',20000)],'EUR','2026-12-15');
 assert.equal(futureOnly.projected,20000); // never lower than already-tracked pay
 const past=monthlyProjection(shifts,'EUR','2027-01-05','2026-12');
 assert.equal(past.daysLeft,0);
 assert.equal(past.projected,78000);
 const emptyMonth=monthlyProjection(shifts,'EUR','2026-12-31','2026-10');
 assert.equal(emptyMonth.shiftCount,0);
 assert.equal(emptyMonth.tracked,0);
 assert.equal(emptyMonth.projected,0);
 const dec2025=monthlyProjection([shift('2025-12-15',12345),shift('2026-12-15',54321)],'EUR','2026-12-31','2025-12');
 assert.equal(dec2025.tracked,12345); // distinct across years
});
test('availableMonthOptions lists distinct year-month periods newest first and keeps Dec to Jan distinct',()=>{
 const shifts=[shift('2025-12-31',100),shift('2026-01-01',200),shift('2026-12-20',300),shift('2024-05-10',999,'GBP')];
 const opts=availableMonthOptions(shifts,'EUR','2026-12-31');
 assert.deepEqual(opts.map(o=>o.value),['2026-12','2026-11','2026-01','2025-12']);
 assert.deepEqual(monthRange('2026-12'),{from:'2026-12-01',to:'2026-12-31',label:'December 2026',shortLabel:'Dec 2026',daysInMonth:31});
 assert.deepEqual(monthRange('2024-02'),{from:'2024-02-01',to:'2024-02-29',label:'February 2024',shortLabel:'Feb 2024',daysInMonth:29});
 assert.throws(()=>monthRange('2026-13'),/Invalid month/);
});
