import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';
import {browserAdminApi} from '../src/browser-admin.js';
import {createVoteFile} from '../shared/vote-file.js';
import {accountProof,catalogFingerprint} from '../shared/users-backup.js';

test('Pages admin exposes vote-file upload and ceremony without user JSON buttons',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url)),directory=await mkdtemp(resolve(project,'.cache/pages-admin-test-'));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.github.io/holiday-awards/'}),prior=new Map();let root;
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Node:dom.window.Node,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 try{
  for(const name of ['OfflineTools','AwardsLaunch','BrowserUsersAdmin']){
   let source=await readFile(resolve(project,'src',name+'.jsx'),'utf8');
   source=source.replace(/'\.\.\/shared\/([^']+)'/g,(_match,file)=>JSON.stringify(pathToFileURL(resolve(project,'shared',file)).href));
   for(const dependency of ['OfflineTools','AwardsLaunch'])source=source.replace("'./"+dependency+".jsx'",JSON.stringify(pathToFileURL(resolve(directory,dependency+'.mjs')).href));
   const {code}=await transformWithEsbuild(source,name+'.jsx',{loader:'jsx',jsx:'transform'});await writeFile(resolve(directory,name+'.mjs'),code);
  }
  const React=await import('react'),{createRoot}=await import('react-dom/client'),{BrowserUsersAdmin}=await import(pathToFileURL(resolve(directory,'BrowserUsersAdmin.mjs')).href);
  const hash='a'.repeat(32)+':'+ 'b'.repeat(128),users=Array.from({length:13},(_,i)=>({id:i+1,name:'Бро '+(i+1),login:'person'+(i+1),role:i<8?'participant':'voter',passwordHash:hash,avatar:'/photo.jpg'}));
  const event={eventId:'pages-admin',seed:'fixed',users,participants:users.slice(0,8),voters:users,nominations:Array.from({length:8},(_,i)=>({id:i+1,title:'Номинация '+(i+1)}))};
  event.catalogHash=catalogFingerprint(event.eventId,event.participants,event.nominations,[5,2,1]);
  const files=users.map(person=>createVoteFile(event,person.id,event.nominations.map(n=>({nominationId:n.id,ranking:event.participants.filter(p=>p.id!==person.id).slice(0,3).map(p=>({userId:p.id})),comment:''})),{identityProof:accountProof(event.eventId,hash)}));
  const modes=[];let refreshed=0;
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(BrowserUsersAdmin,{state:{users,closed:false},api:async(path,options)=>browserAdminApi(event,path,options),send:(method,body)=>({method,body:JSON.stringify(body)}),refresh:async()=>refreshed++,onCeremony:mode=>modes.push(mode)})));
  const tab=text=>[...document.querySelectorAll('.admin-tabs button')].find(n=>n.textContent===text);
  const click=async node=>{assert.ok(node);await React.act(async()=>node.click());};
  assert.deepEqual([...document.querySelectorAll('.admin-tabs button')].map(n=>n.textContent),['Участники','Файлы голосов','Награждение']);
  assert.equal(document.querySelectorAll('.browser-user-list img').length,13);
  assert.ok(!document.body.textContent.includes('бэкап'));
  assert.equal(document.querySelector('input[type="file"]'),null);
  await click(tab('Награждение'));
  assert.equal(document.querySelector('.show-settings .primary').disabled,true);
  await click([...document.querySelectorAll('.show-settings button')].find(n=>n.textContent==='Репетиция'));
  assert.deepEqual(modes,['rehearsal']);
  await click(tab('Файлы голосов'));
  const input=document.querySelector('input[type="file"]');assert.ok(input);assert.equal(input.multiple,true);
  Object.defineProperty(input,'files',{configurable:true,value:files.map((file,i)=>({name:'votes-'+i+'.json',size:2000,text:async()=>JSON.stringify(file)}))});
  await React.act(async()=>input.dispatchEvent(new dom.window.Event('change',{bubbles:true})));
  assert.match(document.querySelector('[role="status"]').textContent,/104/);assert.equal(refreshed,1);
  await click(tab('Награждение'));assert.equal(document.querySelector('.show-settings .primary').disabled,false);
  assert.match(document.querySelector('.show-settings').textContent,/13 \/ 13/);
  await click(document.querySelector('.show-settings .primary'));assert.deepEqual(modes,['rehearsal','live']);assert.equal(refreshed,2);
 }finally{
  if(root)await (await import('react')).act(async()=>root.unmount());dom.window.close();for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
