import {mkdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'public','revenue-sync-extension.zip');
mkdirSync(path.dirname(output),{recursive:true});rmSync(output,{force:true});
const files=['manifest.json','background.js','policy.js','app-bridge.js','parser.js','revenue-content.js','README.md'];
const result=spawnSync('zip',['-q',output,...files],{cwd:path.join(root,'extension','revenue-sync'),stdio:'inherit'});
if(result.error||result.status!==0)throw Error('Packaging requires the zip command (available on macOS and GitHub Ubuntu runners).');
// Serve the same instructions in the static site without needing Markdown support.
const guide=readFileSync(path.join(root,'extension','revenue-sync','README.md'),'utf8').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
writeFileSync(path.join(root,'public','revenue-sync-setup.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Shiftpay Revenue Sync setup</title><style>body{font:16px/1.7 system-ui;max-width:850px;margin:40px auto;padding:20px;color:#263b35}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style><h1>Revenue Sync prototype setup</h1><p><a href="revenue-sync-extension.zip" download>Download the extension ZIP</a></p><pre>${guide}</pre></html>`);
console.log('Packaged Revenue Sync extension and setup guide.');
