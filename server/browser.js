import {randomUUID} from 'node:crypto';
import {readRevenueDOM,clickRevenueControl} from './revenue-dom.js';
import {parseTable} from '../src/payrollParser.js';
import {normalizePayrollBatch} from '../src/revenue.js';
import {PublicError,allowedRevenueURL} from './model.js';

export async function makeRevenueBrowser({year,preference,onState,onRows},{chromium:provided,executablePath,routeOverride}={}){
  const chromium=provided||(await import('playwright')).chromium;
  let browser;
  try{browser=await chromium.launch({headless:true,chromiumSandbox:true,...(executablePath?{executablePath}:{})});}
  catch{throw new PublicError(503,'The private Revenue browser could not start. Ask the app owner to check the Chromium installation and sandbox support.');}
  try{
  const context=await browser.newContext({viewport:{width:1100,height:800},acceptDownloads:false,serviceWorkers:'block',locale:'en-IE'});
  let page=await context.newPage(),closed=false,chosen=null,jobs=[],rows=[],lastPage='',pages=0,mode='waiting_login',blockedNavigation=false;
  const change=(status,message,extra={})=>{mode=status;onState({status,message,origin:allowedRevenueURL(page.url())?new URL(page.url()).origin:'',...extra});};
  const pause=()=>new Promise(resolve=>setTimeout(resolve,900));
  await context.route('**/*',async route=>{
    const request=route.request(),url=request.url();
    if(allowedRevenueURL(url))return routeOverride?routeOverride(route):route.continue();
    if(!request.isNavigationRequest()&&url.startsWith('data:'))return route.continue();
    if(request.isNavigationRequest()&&request.frame()===page.mainFrame())blockedNavigation=true;
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket('**/*',route=>route.close());
  context.on('page',async popup=>{if(popup!==page)await popup.close().catch(()=>{});});
  const inspect=()=>inspectRevenuePage(page,pause);
  async function click(control){
    if(!await page.evaluate(clickRevenueControl,control))throw new PublicError(422,'Revenue navigation changed. No incomplete batch was saved.');
    await pause();
  }
  async function collect(scan){
    if(!scan.rows.length)throw new PublicError(422,'No payroll records were reported for this employment in the selected year.');
    let parsed;try{parsed=parseTable(scan.headers,scan.rows,scan.employer,year);}catch{throw new PublicError(422,'Revenue payroll columns, employer details or year were not recognised. No data was saved.');}
    const fingerprint=JSON.stringify(parsed);if(fingerprint===lastPage)throw new PublicError(422,'Revenue pagination did not advance. No partial batch was saved.');
    lastPage=fingerprint;rows.push(...parsed);if(++pages>100||rows.length>2000)throw new PublicError(422,'Payroll history exceeds the supported batch size.');
    change('fetching',`Reading payroll page ${pages}…`);
    if(scan.next){await click({kind:'next'});return false;}
    let normalized;try{normalized=normalizePayrollBatch(rows);}catch{throw new PublicError(422,'Payroll contains ambiguous same-day submissions. Stable submission references are needed before importing.');}
    await onRows(normalized);return true;
  }
  return {
    async start(){
      try{
        change('waiting_login','Log in to Revenue in the private browser below. Complete verification yourself.');
        try{await page.goto('https://www.ros.ie/myaccount-web/sign_in.html?lang=en',{waitUntil:'domcontentloaded',timeout:30000});}
        catch{throw new PublicError(503,'The private browser could not reach Revenue. Check this Mac’s internet connection and retry.');}
        let lastNavigation='',unchanged=0,unknown=0;
        while(!closed){
          if(blockedNavigation)throw new PublicError(422,'This login destination is not enabled. Only Revenue and the verified MyGovID login host are allowed.');
          const scan=await inspect();
          if(scan.kind==='blocked')throw new PublicError(403,'Revenue or MyGovID blocked this browser through its security service (Access denied / Error 15). Sync stopped without saving payroll. Contact the service for supported access; retrying or deploying elsewhere is not a confirmed fix.');
          if(scan.kind==='unknown'){change('starting','Waiting for the Revenue page to load…');if(++unknown>10)throw new PublicError(422,'This Revenue page is not recognised. No data was saved.');await pause();continue;}unknown=0;
          if(scan.kind==='login'){change('waiting_login','Log in to Revenue and complete verification. Navigation and fetching continue automatically afterward.');await pause();continue;}
          if(scan.kind==='portal'){
            if(year!==new Date().getUTCFullYear())throw new PublicError(422,'Automatic navigation currently supports the current tax year only.');
            const key=page.url()+'|portal';if(lastNavigation===key){if(++unchanged>10)throw new PublicError(422,'Revenue did not open the tax service. Please retry.');await pause();continue;}
            lastNavigation=key;unchanged=0;change('fetching','Opening PAYE Services…');await click({kind:'manage'});continue;
          }
          if(scan.kind==='employments'){
            if(!scan.jobs.length)throw new PublicError(422,'No employment was found for this year.');
            if(!jobs.length){jobs=scan.jobs.map(j=>({...j,id:randomUUID()}));
              if(jobs.length===1&&!preference?.employerName)chosen=jobs[0].id;
              else if(typeof preference?.employerName==='string'&&preference.employerName.length<=160&&typeof preference.employmentId==='string'){const match=jobs.filter(j=>j.employerName?.toLowerCase()===preference.employerName.toLowerCase()&&j.employmentId===preference.employmentId);if(match.length===1)chosen=match[0].id;}
            }
            if(!chosen){change('needs_employer','Choose the employment to sync. Future syncs remember this selection.',{choices:jobs.map(({id,label})=>({id,label}))});await pause();continue;}
            const target=jobs.find(j=>j.id===chosen);if(!target)throw new PublicError(422,'Employment selection expired.');
            const key=page.url()+'|'+target.id;if(lastNavigation===key){if(++unchanged>10)throw new PublicError(422,'Revenue did not open the employment. Please retry.');await pause();continue;}
            lastNavigation=key;unchanged=0;change('fetching','Opening employer payroll records…');await click({kind:'employment',index:target.index,fingerprint:target.fingerprint});continue;
          }
          if(scan.kind==='payroll'){if(await collect(scan))return;continue;}
          throw new PublicError(422,'This Revenue page is not recognised. The private browser was closed without saving an incomplete batch.');
        }
      }catch(error){if(!closed)throw error;}
    },
    async choose(id){if(mode!=='needs_employer'||!jobs.some(j=>j.id===id))throw new PublicError(400,'Employment selection is not available.');chosen=id;change('fetching','Opening payroll records…');},
    async input(input){
      if(closed||mode!=='waiting_login'||(await inspect()).kind!=='login')throw new PublicError(409,'Login is complete. Manual browser controls are disabled.');
      if(input.type==='click')await page.mouse.click(input.x,input.y);
      if(input.type==='scroll')await page.mouse.wheel(0,input.delta);
      if(input.type==='text')await page.keyboard.insertText(input.text);
      if(input.type==='key')await page.keyboard.press(input.key);
    },
    async frame(){if(closed)throw new PublicError(410,'Browser session closed.');return page.screenshot({type:'jpeg',quality:60,timeout:5000});},
    async close(){if(closed)return;closed=true;rows=[];jobs=[];await context.close().catch(()=>{});await browser.close().catch(()=>{});}
  };
  }catch(error){await browser.close().catch(()=>{});throw error;}
}

// Login redirects replace the document while polling; retry only that transient
// condition. Never return raw Playwright errors: they can contain page details.
export async function inspectRevenuePage(page,pause=()=>new Promise(resolve=>setTimeout(resolve,200))){
  for(let attempt=0;attempt<5;attempt++){
    try{
      // MyGovID remains manual throughout authentication; never parse payroll or
      // automate account actions on the identity provider.
      const scan=await page.evaluate(readRevenueDOM);
      if(scan.kind==='blocked')return scan;
      if(new URL(page.url?.()||'https://www.ros.ie').hostname==='account.mygovid.ie')return {kind:'login'};
      return scan;
    }
    catch(error){
      const navigating=/execution context was destroyed|cannot find context with specified id|most likely because of a navigation/i.test(String(error?.message));
      if(navigating&&attempt<4){await pause();continue;}
      throw new PublicError(503,navigating?'Revenue kept redirecting during login. Please start a new sync.':'The private Revenue page became unavailable. Please start a new sync.');
    }
  }
}
