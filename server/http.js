import {createServer} from 'node:http';
import {PublicError} from './model.js';

async function jsonBody(request){
  let length=0;const chunks=[];
  for await(const chunk of request){length+=chunk.length;if(length>16384)throw new PublicError(413,'Request is too large.');chunks.push(chunk);}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new PublicError(400,'Invalid JSON request.');}
}
export function createAPI({access,sessions,origins}){
  const limits=new Map();
  const server=createServer(async(request,response)=>{
    response.setHeader('Cache-Control','no-store');response.setHeader('Pragma','no-cache');response.setHeader('Referrer-Policy','no-referrer');response.setHeader('X-Content-Type-Options','nosniff');
    const reply=(status,data)=>{if(response.destroyed)return;response.writeHead(status,{'Content-Type':'application/json'});response.end(JSON.stringify(data));};
    try{
      const path=new URL(request.url,'http://internal').pathname;
      if(path==='/healthz'&&request.method==='GET')return reply(200,{ok:true,service:'shiftpay-revenue-backend'});
      const origin=request.headers.origin;if(!origins.includes(origin))throw new PublicError(403,'This app origin is not allowed.');
      response.setHeader('Access-Control-Allow-Origin',origin);response.setHeader('Vary','Origin');
      if(request.method==='OPTIONS'){response.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');response.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');response.setHeader('Access-Control-Max-Age','600');response.writeHead(204);return response.end();}
      const ip=request.socket.remoteAddress,minute=Math.floor(Date.now()/60000),rate=limits.get(ip);
      if(!rate||rate.minute!==minute)limits.set(ip,{minute,count:1});else if(++rate.count>600)throw new PublicError(429,'Too many requests. Retry shortly.');
      if(limits.size>1000)limits.delete(limits.keys().next().value);
      const authorization=request.headers.authorization;if(!authorization?.startsWith('Bearer '))throw new PublicError(401,'Sign in to Shiftpay first.');
      const token=authorization.slice(7),user=await access.authenticate(token);
      if(path==='/api/revenue/sessions'&&request.method==='POST')return reply(201,await sessions.start(user,token,await jsonBody(request)));
      const match=path.match(/^\/api\/revenue\/sessions\/([a-f0-9-]{36})(?:\/(frame|input|employment))?$/);
      if(!match)throw new PublicError(404,'Endpoint not found.');const [,id,action]=match;
      if(!action&&request.method==='GET')return reply(200,sessions.status(id,user,token));
      if(!action&&request.method==='DELETE')return reply(200,await sessions.cancel(id,user));
      if(action==='frame'&&request.method==='GET'){
        const frame=await sessions.frame(id,user);if(frame.length>2_000_000)throw new PublicError(503,'Browser frame unavailable.');
        response.writeHead(200,{'Content-Type':'image/jpeg','X-Browser-Width':'1100','X-Browser-Height':'800'});return response.end(frame);
      }
      if(action==='input'&&request.method==='POST'){await sessions.input(id,user,await jsonBody(request));return reply(200,{ok:true});}
      if(action==='employment'&&request.method==='POST'){const body=await jsonBody(request);await sessions.choose(id,user,body.id);return reply(200,{ok:true});}
      throw new PublicError(405,'Method not allowed.');
    }catch(error){
      if(response.headersSent){response.end();return;}
      reply(error instanceof PublicError?error.status:500,{error:error instanceof PublicError?error.message:'The sync server could not complete this request.'});
    }
  });
  server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  const sweep=setInterval(()=>void sessions.sweep().catch(()=>{}),5000);sweep.unref();
  return {server,async close(){clearInterval(sweep);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await sessions.close();}};
}
