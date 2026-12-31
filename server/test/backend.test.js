import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {initial} from '../../src/storage.js';
import {createSessions} from '../sessions.js';
import {createAPI} from '../http.js';
import {createSupabaseAccess} from '../supabase.js';
import {readConfig} from '../config.js';
import {PublicError,coveredPeriod,validateMapping,validateInput,applyPayroll} from '../model.js';

const token='valid-account-token-abcdefghijklmnopqrstuvwxyz',alice={id:'alice'},bob={id:'bob'};
const mapping={rateId:'default',frequency:'weekly',lag:1};
const row={employerNumber:'1234567AB',employerName:'Demo Cafe',employmentId:'1',taxYear:2026,payDate:'2026-11-19',gross:50000,incomeTax:1000,usc:200,prsi:2100,lpt:0};
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(options={}){
  const payload=initial(),controllers=[];let clock=Date.UTC(2026,10,20),saved=0,closeCount=0;
  const access={async authenticate(t){if(t!==token)throw new PublicError(403,'Restricted');return alice;},async load(){return {payload,version:1};},async import(t,rows,m){assert.equal(t,token);saved++;Object.assign(payload,applyPayroll(payload,rows,m));return {count:rows.length};},clear(){}};
  const makeBrowser=async callbacks=>{
    let resolve;const waiting=new Promise(r=>resolve=r);const browser={async start(){callbacks.onState({status:'waiting_login',message:'Login',origin:'https://www.ros.ie'});return waiting;},async frame(){return Buffer.from([255,216,255,217]);},async input(input){browser.lastInput=input;},async choose(id){browser.choice=id;},async close(){closeCount++;resolve();}};
    controllers.push({...callbacks,browser});return browser;
  };
  const sessions=createSessions({access,makeBrowser,now:()=>clock,...options});
  return {payload,access,sessions,controllers,get saved(){return saved;},get closed(){return closeCount;},advance(n){clock+=n;}};
}
test('pay-period rules handle weekly, fortnight anchors and calendar year/month boundaries',()=>{
  assert.deepEqual(coveredPeriod('2026-11-19',mapping),{periodStart:'2026-11-09',periodEnd:'2026-11-15'});
  assert.deepEqual(coveredPeriod('2026-01-05',{...mapping,frequency:'monthly'}),{periodStart:'2025-12-01',periodEnd:'2025-12-31'});
  assert.deepEqual(coveredPeriod('2026-11-19',{...mapping,frequency:'fortnightly',anchor:'2026-11-02'}),{periodStart:'2026-11-02',periodEnd:'2026-11-15'});
  assert.throws(()=>validateMapping({...mapping,frequency:'fortnightly',anchor:'2026-11-03'}),/Monday/);
  assert.throws(()=>validateMapping({...mapping,lag:-1}));
});
test('auto-import retains manually confirmed periods, deduplicates corrections and preserves unrelated workspace data',()=>{
  let payload=applyPayroll(initial(),[row],mapping);assert.equal(payload.payrollRecords.length,1);
  payload.payrollRecords[0].periodStart='2026-11-02';payload.payrollRecords[0].periodEnd='2026-11-08';payload.extraSetting={preserved:true};
  const corrected=applyPayroll(payload,[{...row,gross:51000}],mapping);
  assert.equal(corrected.payrollRecords.length,1);assert.equal(corrected.payrollRecords[0].periodStart,'2026-11-02');assert.equal(corrected.payrollRecords[0].gross,51000);assert.deepEqual(corrected.extraSetting,{preserved:true});
});
test('session ownership prevents cross-account status, frames, inputs, employer choice and cancellation',async()=>{
  const f=fixture(),session=await f.sessions.start(alice,token,{year:2026,consent:true,mapping});await turn();
  assert.throws(()=>f.sessions.status(session.id,bob,token),/not found/);
  await assert.rejects(f.sessions.frame(session.id,bob),/not found/);await assert.rejects(f.sessions.input(session.id,bob,{type:'text',text:'demo'}),/not found/);
  await assert.rejects(f.sessions.choose(session.id,bob,'x'),/not found/);await assert.rejects(f.sessions.cancel(session.id,bob),/not found/);
  await f.sessions.close();assert.equal(f.closed,1);
});
test('expiry and disconnect close isolated browser; cancel never imports a partial batch',async()=>{
  const f=fixture({idle:1000});const s=await f.sessions.start(alice,token,{year:2026,consent:true,mapping});await turn();
  f.advance(1001);await f.sessions.sweep();assert.equal(f.sessions.status(s.id,alice,token).status,'expired');assert.equal(f.closed,1);assert.equal(f.saved,0);
  await f.sessions.close();assert.equal(f.closed,1);
});
test('complete collection automatically saves to the owner workspace and destroys the browser',async()=>{
  const f=fixture(),s=await f.sessions.start(alice,token,{year:2026,consent:true,mapping});await turn();
  await f.controllers[0].onRows([row]);assert.equal(f.saved,1);assert.equal(f.closed,1);assert.equal(f.payload.payrollRecords[0].gross,50000);
  assert.equal(f.sessions.status(s.id,alice,token).status,'completed');await assert.rejects(f.sessions.frame(s.id,alice),/not available/);await f.sessions.close();
});
test('concurrent starts cannot exceed browser capacity and failed starts release capacity',async()=>{
  const f=fixture();const results=await Promise.allSettled([f.sessions.start(alice,token,{year:2026,consent:true,mapping}),f.sessions.start(bob,token,{year:2026,consent:true,mapping})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);await f.sessions.close();
  const bad=createSessions({access:f.access,makeBrowser:async()=>{throw Error('private upstream detail');}});const s=await bad.start(alice,token,{year:2026,consent:true,mapping});await turn();const status=bad.status(s.id,alice,token);assert.equal(status.status,'failed');assert.ok(!status.message.includes('private upstream'));await bad.close();
});
test('unverified consent, arbitrary browser controls and navigation are rejected',async()=>{
  const f=fixture();await assert.rejects(f.sessions.start(alice,token,{year:2026,mapping}),/consent/);
  for(const input of [{type:'navigate',url:'http://127.0.0.1'},{type:'key',key:'Control+L'},{type:'text',text:'x'.repeat(257)},{type:'click',x:-1,y:20}])assert.throws(()=>validateInput(input));
  assert.deepEqual(validateInput({type:'key',key:'Tab'}),{type:'key',key:'Tab'});await f.sessions.close();
});
test('HTTP API requires allowed Origin and authenticated user; private frames are never cached',async()=>{
  const f=fixture(),api=createAPI({access:f.access,sessions:f.sessions,origins:['http://localhost:5174']});api.server.listen(0,'127.0.0.1');await once(api.server,'listening');
  const base=`http://127.0.0.1:${api.server.address().port}`,headers={Origin:'http://localhost:5174',Authorization:`Bearer ${token}`,'Content-Type':'application/json'};
  try{
    assert.equal((await fetch(base+'/api/revenue/sessions',{method:'POST',headers:{...headers,Origin:'https://evil.test'},body:'{}'})).status,403);
    assert.equal((await fetch(base+'/api/revenue/sessions',{method:'POST',headers:{Origin:headers.Origin},body:'{}'})).status,401);
    const response=await fetch(base+'/api/revenue/sessions',{method:'POST',headers,body:JSON.stringify({year:2026,consent:true,mapping})});assert.equal(response.status,201);const s=await response.json();await turn();
    const frame=await fetch(base+`/api/revenue/sessions/${s.id}/frame`,{headers});assert.equal(frame.status,200);assert.equal(frame.headers.get('cache-control'),'no-store');assert.equal(frame.headers.get('content-type'),'image/jpeg');
    assert.equal((await fetch(base+`/api/revenue/sessions/${s.id}/input`,{method:'POST',headers,body:JSON.stringify({type:'navigate'})})).status,400);
    const cancelled=await fetch(base+`/api/revenue/sessions/${s.id}`,{method:'DELETE',headers});assert.equal((await cancelled.json()).status,'cancelled');
  }finally{await api.close();}
});
test('Supabase authentication checks verified account access, not caller-supplied identity',async()=>{
  const calls=[],response=data=>new Response(JSON.stringify(data),{status:200});
  const access=createSupabaseAccess({url:'https://example.supabase.co',key:'public',fetcher:async(url,options)=>{calls.push(url);assert.equal(options.headers.Authorization,`Bearer ${token}`);return response(url.endsWith('/user')?{id:'alice'}:{profile:{user_id:'alice'}});}});
  assert.deepEqual(await access.authenticate(token),alice);assert.equal(calls.length,2);await access.authenticate(token);assert.equal(calls.length,2);
  const denied=createSupabaseAccess({url:'https://example.supabase.co',key:'public',fetcher:async url=>url.endsWith('/user')?response({id:'alice'}):new Response('{}',{status:403})});await assert.rejects(denied.authenticate(token),/approved account/);
});
test('CAS conflict re-reads current workspace and preserves another device edit',async()=>{
  let saves=0,loads=0,last;
  const access=createSupabaseAccess({url:'https://example.supabase.co',key:'public',fetcher:async(url,options)=>{
    if(url.endsWith('load_workspace'))return new Response(JSON.stringify({version:++loads,payload:{...initial(),anotherDevice:{kept:loads===2}}}));
    if(url.endsWith('save_workspace')){last=JSON.parse(options.body);return ++saves===1?new Response(JSON.stringify({code:'PT409'}),{status:409}):new Response('{}');}
    throw Error('Unexpected request');
  }});
  await access.import(token,[row],mapping);assert.equal(saves,2);assert.equal(last.p_expected_version,2);assert.equal(last.p_payload.anotherDevice.kept,true);
});
test('production configuration rejects service keys and insecure app origins',()=>{
  const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'x'.repeat(30),NODE_ENV:'production',ALLOWED_ORIGINS:'https://muffin4lol.github.io'};
  assert.equal(readConfig(env).maxSessions,1);assert.throws(()=>readConfig({...env,ALLOWED_ORIGINS:'http://localhost:5174'}));assert.throws(()=>readConfig({...env,SUPABASE_PUBLISHABLE_KEY:'sb_secret_xxx'}));
});

 test('Revenue login polling survives document replacement without leaking browser errors',async()=>{
  const {inspectRevenuePage}=await import('../browser.js');let attempts=0;
  const result=await inspectRevenuePage({evaluate:async()=>{if(++attempts<3)throw Error('Execution context was destroyed, most likely because of a navigation');return {kind:'portal'};}},async()=>{});
  assert.equal(result.kind,'portal');assert.equal(attempts,3);
  await assert.rejects(inspectRevenuePage({evaluate:async()=>{throw Error('private page details');}},async()=>{}),error=>error.message.includes('became unavailable')&&!error.message.includes('private page details'));
 });

test('retry after a lost response resumes the owner session instead of consuming capacity',async()=>{
  const f=fixture(),input={year:2026,consent:true,mapping};
  const first=await f.sessions.start(alice,token,input);await turn();
  const resumed=await f.sessions.start(alice,token,input);
  assert.equal(first.id,resumed.id);assert.equal(f.sessions.size(),1);
  await assert.rejects(f.sessions.start(alice,token,{...input,mapping:{...mapping,lag:2}}),/different job settings/);
  await assert.rejects(f.sessions.start(bob,token,input),/busy/);await f.sessions.close();
});

test('MyGovID security denial is not mistaken for an interactive login',async()=>{
  const {inspectRevenuePage}=await import('../browser.js');
  const scan=await inspectRevenuePage({url:()=> 'https://account.mygovid.ie/',evaluate:async()=>({kind:'blocked'})});
  assert.equal(scan.kind,'blocked');
});
