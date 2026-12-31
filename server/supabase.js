import {PublicError,applyPayroll} from './model.js';

export function createSupabaseAccess({url,key,fetcher=fetch,now=()=>Date.now()}){
  const cache=new Map();
  async function request(path,token,body){
    let response;try{response=await fetcher(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});}catch{throw new PublicError(503,'Account service unavailable. Retry when online.');}
    if(!response.ok){let code;try{code=(await response.json()).code;}catch{}
      if(code==='PT409')throw new PublicError(409,'Workspace changed on another device.');
      if(response.status===401||response.status===403||code==='42501')throw new PublicError(403,'Sign in with an approved account to sync Revenue.');
      throw new PublicError(503,'Account service could not complete the request.');}
    return response.json();
  }
  const rpc=(name,token,args={})=>request('/rest/v1/rpc/'+name,token,args);
  return {
    async authenticate(token){
      if(typeof token!=='string'||token.length<20||token.length>8192)throw new PublicError(401,'Sign in to Shiftpay first.');
      const cached=cache.get(token);if(cached&&cached.until>now())return cached.user;
      const user=await request('/auth/v1/user',token),account=await rpc('account_bootstrap',token);
      if(!user?.id||account?.profile?.user_id!==user.id)throw new PublicError(403,'Account access is restricted.');
      if(cache.size>=200)cache.delete(cache.keys().next().value);
      cache.set(token,{user:{id:user.id},until:now()+10000});return {id:user.id};
    },
    async load(token){const result=await rpc('load_workspace',token);if(!result?.payload)throw new PublicError(409,'Open your Shiftpay workspace before syncing Revenue.');return result;},
    async import(token,rows,mapping){
      // Re-read and merge on CAS conflicts so unrelated shift edits survive.
      for(let attempt=0;attempt<3;attempt++){
        const current=await this.load(token),payload=applyPayroll(current.payload,rows,mapping);
        try{await rpc('save_workspace',token,{p_payload:payload,p_expected_version:current.version});return {count:rows.length};}
        catch(error){if(error.status!==409||attempt===2)throw error;}
      }
    },
    forget(token){cache.delete(token);},
    prune(){for(const [token,item] of cache)if(item.until<=now())cache.delete(token);},
    clear(){cache.clear();}
  };
}
