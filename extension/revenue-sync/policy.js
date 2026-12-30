export function appURL(value){try{const u=new URL(value);return (u.origin==='https://muffin4lol.github.io'&&u.pathname.startsWith('/shift-pay-tracker/'))||(['http://localhost:5173','http://localhost:5174'].includes(u.origin));}catch{return false;}}
export function revenueURL(value){try{const u=new URL(value);return u.origin==='https://www.ros.ie';}catch{return false;}}
export function validNonce(value){return typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);}
export const MAX_SESSION_MS=30*60*1000; // Own collection window, not a Revenue token lifetime.
