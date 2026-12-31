import {configurationProblem} from '../src/account/model.js';
export function readConfig(env=process.env){
  const production=env.NODE_ENV==='production',url=env.SUPABASE_URL?.trim(),key=env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if(configurationProblem(url,key,true,false))throw Error('Configure the existing public Supabase URL and publishable key. Secret/service-role keys are not supported.');
  const origins=(env.ALLOWED_ORIGINS||'https://muffin4lol.github.io,http://localhost:5174').split(',').map(s=>s.trim());
  for(const origin of origins){const u=new URL(origin);if(u.origin!==origin||u.username||u.password||!(u.protocol==='https:'||(!production&&u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname))))throw Error('ALLOWED_ORIGINS must contain exact HTTPS origins (loopback HTTP is allowed for development).');}
  const maxSessions=Number(env.MAX_BROWSER_SESSIONS||1),port=Number(env.PORT||8787);if(!Number.isInteger(maxSessions)||maxSessions<1||maxSessions>5||!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid backend resource limits.');
  return {production,url,key,origins,maxSessions,port,host:production?'0.0.0.0':'localhost',executablePath:production?undefined:env.REVENUE_CHROMIUM_PATH};
}
