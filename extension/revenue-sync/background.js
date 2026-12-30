import {appURL,revenueURL,validNonce,MAX_SESSION_MS} from './policy.js';
const KEY='collection';
async function session(){const s=(await chrome.storage.session.get(KEY))[KEY];if(s&&Date.now()-s.started>MAX_SESSION_MS){await chrome.storage.session.remove(KEY);return null;}return s;}
async function save(s){await chrome.storage.session.set({[KEY]:s});}
async function handle(m,sender){
  if(sender.frameId!==0||!sender.tab)throw Error('Top-level tabs only');
  if(appURL(sender.url)){
    if(!validNonce(m.nonce))throw Error('Invalid request');
    if(m.type==='PING')return {type:'READY',version:'0.1.0'};
    if(m.type==='START'){
      if(!Number.isInteger(m.year)||m.year<2019||m.year>2100)throw Error('Invalid year');
      if(await session())throw Error('A sync is already open. Cancel it in the original Shiftpay tab first, or wait 30 minutes.');
      const tab=await chrome.tabs.create({url:'https://www.ros.ie/myaccount-web/sign_in.html?lang=en'});
      await save({appTab:sender.tab.id,nonce:m.nonce,year:m.year,revenueTab:tab.id,started:Date.now(),rows:[],pages:[],message:'Log in on Revenue, then choose Continue sync in the Shiftpay helper.'});
      return {type:'STATUS',message:'Revenue opened. Log in there, then use the Shiftpay helper at the bottom of the Revenue page.'};
    }
    const s=await session();if(!s||s.appTab!==sender.tab.id||s.nonce!==m.nonce)return {type:'EXPIRED',message:'No active sync. Start a new sync.'};
    if(m.type==='CANCEL'){await chrome.storage.session.remove(KEY);return {type:'CANCELLED',message:'Sync cancelled. Nothing was imported.'};}
    if(m.type==='STATUS'){
      if(s.done){await chrome.storage.session.remove(KEY);return {type:'RESULT',rows:s.rows,year:s.year,message:s.message};}
      return {type:'STATUS',message:s.message};
    }
  }
  if(revenueURL(sender.url)){
    const s=await session();if(!s||s.revenueTab!==sender.tab.id)return {active:false};
    // Never return the Shiftpay nonce or account details to Revenue content.
    if(m.type==='CONTEXT')return {active:!s.done,auto:!!s.auto,year:s.year,count:s.rows.length,message:s.message};
    if(m.type==='ARM'){s.auto=true;await save(s);return {active:true,message:'Navigation started. Select an employer if more than one is listed.'};}
    if(m.type==='COLLECT'){
      if(s.done)throw Error('Collection already finished');
      if(!sender.url.includes('/paye-online-web/'))throw Error('Payroll pages only');
      if(!Array.isArray(m.rows)||!m.rows.length||m.rows.length>2000||JSON.stringify(m.rows).length>1_000_000)throw Error('Invalid collection');
      const fingerprint=JSON.stringify(m.rows);
      if(s.pages.includes(fingerprint))throw Error('This page has already been collected');
      if(s.rows.length+m.rows.length>2000)throw Error('Batch exceeds 2,000 rows');
      s.rows.push(...m.rows);s.pages.push(fingerprint);s.message=`${s.rows.length} payroll rows collected. Continue to other employers/pages, or finish.`;await save(s);return {active:true,count:s.rows.length,message:s.message};
    }
    if(m.type==='FINISH'){
      if(!s.rows.length)throw Error('Collect at least one payroll page first');
      s.done=true;s.pages=[];s.message='Payroll records ready. Review them in Shiftpay before saving.';await save(s);await chrome.tabs.update(s.appTab,{active:true});return {active:false,message:'Return to Shiftpay to review the import.'};
    }
    if(m.type==='STOP'){await chrome.storage.session.remove(KEY);return {active:false,message:'Sync cancelled. No data saved.'};}
  }
  throw Error('Unsupported request');
}
// Returning true keeps messaging compatible with older MV3 Chrome versions.
chrome.runtime.onMessage.addListener((message,sender,reply)=>{handle(message,sender).then(reply).catch(error=>reply({type:'ERROR',message:error.message}));return true;});
chrome.tabs.onRemoved.addListener(async id=>{const s=await session();if(s&&(s.appTab===id||s.revenueTab===id&&!s.done))await chrome.storage.session.remove(KEY);});
// A reloaded/navigated app must not inherit another document's pending records.
chrome.tabs.onUpdated.addListener(async(id,change)=>{if(change.status!=='loading')return;const s=await session();if(s?.appTab===id)await chrome.storage.session.remove(KEY);});
