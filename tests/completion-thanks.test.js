import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('thanks opens after all eight distinct nominations, persists dismissal and separates accounts',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url));
 const directory=await mkdtemp(resolve(project,'data/thanks-test-'));
 const dom=new JSDOM('<div id="test-root"></div>',{url:'http://localhost/'});
 const prior=new Map();
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 let root;
 try{
  const downloadSource=(await readFile(resolve(project,'src/VoteDownload.jsx'),'utf8')).replace(/import ['"][^'"]+\.css['"];?/g,'').replace("'../shared/vote-file.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/vote-file.js')).href));
  const downloadCode=await transformWithEsbuild(downloadSource,'VoteDownload.jsx',{loader:'jsx',jsx:'transform'});
  await writeFile(resolve(directory,'download.mjs'),downloadCode.code);
  const source=(await readFile(resolve(project,'src/CompletionThanks.jsx'),'utf8')).replace(/import ['"][^'"]+\.css['"];?/g,'').replace("'./VoteDownload.jsx'","'./download.mjs'").replace("'../shared/vote-file.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/vote-file.js')).href));
  const compiled=await transformWithEsbuild(source,'CompletionThanks.jsx',{loader:'jsx',jsx:'transform'});
  await writeFile(resolve(directory,'thanks.mjs'),compiled.code);
  const React=await import('react'),{createRoot}=await import('react-dom/client');
  const {CompletionThanks}=await import(pathToFileURL(resolve(directory,'thanks.mjs')).href);
  root=createRoot(document.getElementById('test-root'));
  const downloads=[];
  dom.window.HTMLAnchorElement.prototype.click=function(){downloads.push(this.download);};
  const nominations=Array.from({length:8},(_,index)=>({id:index+1}));
  const ballots=nominations.map(n=>({nominationId:n.id}));
  const render=async(id,entries,role='participant',key=id)=>React.act(async()=>root.render(React.createElement(CompletionThanks,{key,api:async()=>({voter:{id},ballots:entries}),state:{user:{id,role},nominations,ballots:entries}})));
  const dialog=()=>document.querySelector('dialog[open]');
  await render(501,ballots.slice(0,7));
  assert.equal(dialog(),null);
  await render(501,[...ballots.slice(0,7),ballots[0]]);
  assert.equal(dialog(),null,'a duplicate does not replace the missing eighth nomination');
  await render(501,ballots);
  assert.ok(dialog());
  assert.equal(localStorage.getItem('awards-thanks:2026:501'),null,'flag is written only on dismissal');
  await React.act(async()=>document.querySelector('.vote-download-button').click());
  assert.deepEqual(downloads,['chekhov-slay-501.json']);
  assert.equal(localStorage.getItem('awards-thanks:2026:501'),null,'downloading does not dismiss the modal');
  await React.act(async()=>document.querySelector('.thanks-done').click());
  assert.equal(dialog(),null);
  assert.equal(localStorage.getItem('awards-thanks:2026:501'),'1');
  await render(501,ballots,'participant','fresh-mount');
  assert.equal(dialog(),null);
  await render(502,ballots);
  assert.ok(dialog(),'another participant gets their own thank-you');
  await React.act(async()=>dialog().dispatchEvent(new dom.window.Event('cancel',{bubbles:true,cancelable:true})));
  assert.equal(localStorage.getItem('awards-thanks:2026:502'),'1');
  await render(503,ballots,'root');
  assert.equal(dialog(),null);
  await render(504,ballots);
  assert.ok(dialog());
  await React.act(async()=>document.querySelector('.thanks-close').click());
  assert.equal(localStorage.getItem('awards-thanks:2026:504'),'1');
  await render(505,ballots,'voter');
  assert.ok(dialog(),'voter-only accounts also get thanks and export');
 }finally{
  if(root){const React=await import('react');await React.act(async()=>root.unmount());}
  dom.window.close();
  for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
