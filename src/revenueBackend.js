import {supabase} from './account/client.js';
export function backendOrigin(value=import.meta.env.VITE_REVENUE_BACKEND_URL){
  if(!value)return '';
  const url=new URL(value);if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||!(url.protocol==='https:'||(import.meta.env.DEV&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))))throw Error('Revenue backend must be an HTTPS origin (loopback HTTP is supported in development).');
  return url.origin;
}
export async function revenueRequest(path,{method='GET',body,binary=false,signal,keepalive=false}={}){
  const base=backendOrigin();if(!base||!supabase)throw Error('Revenue sync requires a configured backend and a signed-in Shiftpay account.');
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in to Shiftpay to sync Revenue.');
  const response=await fetch(base+'/api/revenue/sessions'+path,{method,signal:signal||AbortSignal.timeout(20000),keepalive,cache:'no-store',headers:{Authorization:`Bearer ${session.access_token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!response.ok){let error;try{error=(await response.json()).error;}catch{}throw Error(error||'Revenue sync server unavailable.');}
  return binary?response.blob():response.json();
}
