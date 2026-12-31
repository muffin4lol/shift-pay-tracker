import assert from 'node:assert/strict';
import {makeRevenueBrowser} from '../browser.js';
const year=new Date().getUTCFullYear(),hits=[],states=[];let imported;
const html=body=>`<!doctype html><html lang="en"><meta charset="utf-8"><body>${body}</body></html>`;
const login=html('<h1>Sign in to myAccount</h1><form action="/myaccount-web/verify" method="post"><input name="username" style="position:absolute;left:20px;top:80px;width:220px;height:30px"><input name="password" type="password" style="position:absolute;left:20px;top:130px;width:220px;height:30px"><button>Sign in</button></form>');
const verify=html('<h1>Verification code</h1><form action="/myaccount-web/home" method="post"><input autocomplete="one-time-code" name="code" style="position:absolute;left:20px;top:80px;width:220px;height:30px"><button>Verify</button></form>');
const portal=html('<h1>PAYE Services</h1><a href="/paye-online-web/jobs">Manage your tax for the current year</a>');
const jobs=html('<h1>Your jobs and pensions</h1><article><p>Demo Cafe Limited</p><p>Employment ID: 1</p><a href="/paye-online-web/payroll?page=1">View</a></article>');
function payroll(page){
  const rows=(page===1?[19,12]:[5]).map(day=>`<tr><td>${String(day).padStart(2,'0')}/11/${year}</td><td>€500.00</td><td>€500.00</td><td>€10.00</td><td>€500.00</td><td>€2.00</td><td>€21.00</td><td>€0.00</td><td>View</td></tr>`).join('');
  return html(`<h1>Your job/pension</h1><dl><dt>Name of employer/pension provider</dt><dd>Demo Cafe Limited</dd><dt>Employer/pension provider’s number</dt><dd>1234567AB</dd><dt>Employment ID</dt><dd>1</dd></dl><table><thead><tr>${['Pay date','Gross pay','Pay for Income Tax','Income Tax paid','Pay for USC','USC paid','Employee PRSI paid','LPT deducted','Action'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table>${page===1?'<a href="/paye-online-web/payroll?page=2" aria-label="Next page">Next</a>':''}`);
}
const wait=async predicate=>{const deadline=Date.now()+25000;while(!predicate()){if(Date.now()>deadline)throw Error('Synthetic browser test timed out');await new Promise(r=>setTimeout(r,80));}};
const browser=await makeRevenueBrowser({year,onState:s=>states.push(s),onRows:async rows=>{imported=rows;}},{executablePath:process.env.REVENUE_CHROMIUM_PATH,routeOverride:async route=>{
  const url=new URL(route.request().url());hits.push(url.pathname+url.search);
  const content=url.pathname.includes('sign_in')?login:url.pathname.endsWith('/verify')?verify:url.pathname.endsWith('/home')?portal:url.pathname.endsWith('/jobs')?jobs:payroll(Number(url.searchParams.get('page')));
  await route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:content});
}});
const work=browser.start();let failure;work.catch(e=>{failure=e;});
try{
  await wait(()=>hits.some(p=>p.includes('sign_in'))&&states.some(s=>s.status==='waiting_login'));
  // Drive the same bounded input API used by the inline login view. Dummy data only.
  await browser.input({type:'click',x:100,y:95});await browser.input({type:'text',text:'demo-user'});
  await browser.input({type:'click',x:100,y:145});await browser.input({type:'text',text:'demo-password'});await browser.input({type:'key',key:'Enter'});
  await wait(()=>hits.includes('/myaccount-web/verify'));await new Promise(r=>setTimeout(r,100));
  await browser.input({type:'click',x:100,y:95});await browser.input({type:'text',text:'123456'});await browser.input({type:'key',key:'Enter'});
  await wait(()=>imported||failure);if(failure)throw failure;
  assert.equal(imported.length,3);assert.equal(imported[0].gross,50000);assert.equal(imported[0].employerName,'Demo Cafe Limited');
  assert.ok(hits.includes('/paye-online-web/payroll?page=2'));assert.ok(!states.some(s=>s.status==='needs_employer'));
  await work;console.log('PASS: isolated Chromium login + verification + automatic PAYE navigation + two-page payroll collection. Synthetic pages only; no Revenue connection.');
}finally{await browser.close();}
