import {readConfig} from './config.js';
import {createSupabaseAccess} from './supabase.js';
import {createSessions} from './sessions.js';
import {makeRevenueBrowser} from './browser.js';
import {createAPI} from './http.js';
// Playwright debug output can include typed text. Never enable it in the service.
process.env.DEBUG='';process.env.PWDEBUG='0';
const config=readConfig();
const access=createSupabaseAccess(config);
const sessions=createSessions({access,maxSessions:config.maxSessions,makeBrowser:options=>makeRevenueBrowser(options,{executablePath:config.executablePath})});
const api=createAPI({access,sessions,origins:config.origins});
api.server.listen(config.port,config.host,()=>console.log(`Revenue sync backend listening on port ${config.port}. Request bodies, screenshots and browser credentials are not logged.`));
let stopping=false;
async function stop(){if(stopping)return;stopping=true;await api.close();process.exitCode=0;}
process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop());
