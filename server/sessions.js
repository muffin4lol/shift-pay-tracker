import {randomUUID} from 'node:crypto';
import {PublicError,TERMINAL,validateMapping,validateInput} from './model.js';

export function createSessions({access,makeBrowser,now=()=>Date.now(),maxSessions=1,ttl=15*60*1000,idle=3*60*1000}){
  const sessions=new Map(),starts=new Map();
  const snapshot=s=>({id:s.id,status:s.status,message:s.message,expiresAt:s.expiresAt,count:s.count||0,origin:s.origin||'',choices:s.status==='needs_employer'?s.choices:[],interactive:s.status==='waiting_login'});
  async function destroy(s,status,message){
    if(s.closed)return;s.closed=true;s.status=status;s.message=message;s.finishedAt=now();access.forget?.(s.token);s.token=null;s.choices=[];
    try{await s.browser?.close();}catch{}s.browser=null;
  }
  function get(id,user){const s=sessions.get(id);if(!s||s.userId!==user.id)throw new PublicError(404,'Sync session not found.');return s;}
  return {
    async start(user,token,input){
      if(input?.consent!==true||!Number.isInteger(input.year)||input.year<2019||input.year>2100)throw new PublicError(400,'Confirm the private-browser consent and tax year.');
      const mapping=validateMapping(input.mapping),active=[...sessions.values()].filter(s=>!TERMINAL.has(s.status));
      const owned=active.find(s=>s.userId===user.id);
      // A refresh or lost start response must not strand the owner's browser.
      if(owned){
        if(owned.year!==input.year||JSON.stringify(owned.mapping)!==JSON.stringify(mapping))throw new PublicError(409,'Your earlier sync is still active with different job settings. Wait for it to expire before changing jobs.');
        owned.token=token;owned.touchedAt=now();return snapshot(owned);
      }
      if(active.length>=maxSessions)throw new PublicError(429,'The sync server is busy. Please retry shortly.');
      const recent=(starts.get(user.id)||[]).filter(t=>t>now()-15*60*1000);if(recent.length>=3)throw new PublicError(429,'Too many sync attempts. Retry in 15 minutes.');
      const workspace=await access.load(token);if(!workspace.payload.rates.some(r=>r.id===mapping.rateId&&r.currency==='EUR'))throw new PublicError(400,'Choose a saved EUR rate.');
      const current=[...sessions.values()].filter(s=>!TERMINAL.has(s.status));if(current.length>=maxSessions||current.some(s=>s.userId===user.id))throw new PublicError(429,'A sync is already running. Retry shortly.');
      // Reserve capacity before yielding to the browser launch.
      const s={id:randomUUID(),userId:user.id,token,year:input.year,mapping,status:'starting',message:'Opening a private Revenue browser…',expiresAt:now()+ttl,touchedAt:now(),choices:[],closed:false};
      sessions.set(s.id,s);starts.set(user.id,[...recent,now()]);if(starts.size>1000)starts.delete(starts.keys().next().value);
      void (async()=>{
        let browser;
        try{
          browser=await makeBrowser({year:s.year,preference:workspace.payload.revenueSync,onState:update=>{if(!s.closed)Object.assign(s,update);},onRows:async rows=>{
            if(s.closed)throw new PublicError(410,'Sync session closed.');
            s.status='saving';s.message='Saving payroll records to your private workspace…';
            const result=await access.import(s.token,rows,s.mapping);await destroy(s,'completed',`${result.count} payroll records synced to Payouts.`);s.count=result.count;
          }});
          if(s.closed){await browser.close();return;}s.browser=browser;await browser.start();
        }catch(error){if(!s.closed)await destroy(s,'failed',error instanceof PublicError?error.message:'Revenue automation could not complete. No incomplete batch was saved. Retry or contact the app owner.');else try{await browser?.close();}catch{}}
      })();return snapshot(s);
    },
    status(id,user,token){const s=get(id,user);s.touchedAt=now();if(!s.closed)s.token=token;return snapshot(s);},
    async frame(id,user){const s=get(id,user);if(s.closed||!s.browser)throw new PublicError(409,'The private browser is not available.');return s.browser.frame();},
    async input(id,user,input){const s=get(id,user);if(s.closed||!s.browser||s.status!=='waiting_login')throw new PublicError(409,'Browser input is only available during login.');await s.browser.input(validateInput(input));},
    async choose(id,user,key){const s=get(id,user);if(s.closed||s.status!=='needs_employer'||!s.choices.some(c=>c.id===key))throw new PublicError(400,'Choose an employment from this session.');await s.browser.choose(key);s.choices=[];},
    async cancel(id,user){const s=get(id,user);if(s.status==='saving')throw new PublicError(409,'Payroll is already being saved. Wait for the result.');await destroy(s,'cancelled','Sync cancelled. The private browser was closed.');return snapshot(s);},
    async sweep(){access.prune?.();for(const [id,s] of sessions){if(!s.closed&&(now()>s.expiresAt||now()-s.touchedAt>idle))await destroy(s,'expired','Sync expired or the app disconnected. Start again.');if(s.closed&&now()-(s.finishedAt||0)>60000)sessions.delete(id);}},
    async close(){await Promise.all([...sessions.values()].map(s=>destroy(s,'cancelled','Server stopped.')));sessions.clear();access.clear?.();},
    size(){return sessions.size;}
  };
}
