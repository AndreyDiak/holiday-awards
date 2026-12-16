import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('launch controls keep rehearsal available after closing and gate live awards on all thirteen imports',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url)),directory=await mkdtemp(resolve(project,'.cache/launch-test-'));
 const dom=new JSDOM('<div id="root"></div>'),prior=new Map();let root;
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Node:dom.window.Node,IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 try{
  const source=(await readFile(resolve(project,'src/AwardsLaunch.jsx'),'utf8')).replace("'../shared/ceremony-rules.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/ceremony-rules.js')).href));
  const {code}=await transformWithEsbuild(source,'AwardsLaunch.jsx',{loader:'jsx',jsx:'transform'});await writeFile(resolve(directory,'launch.mjs'),code);
  const React=await import('react'),{createRoot}=await import('react-dom/client'),{AwardsLaunch}=await import(pathToFileURL(resolve(directory,'launch.mjs')).href);
  const starts=[],calls=[];let ready=false,refreshed=0;
  const api=async(...args)=>{calls.push(args);return {importedFiles:ready?13:12,requiredFiles:13,ready};};
  const props={api,refresh:async()=>refreshed++,onStart:mode=>starts.push(mode)};
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(AwardsLaunch,props)));
  const button=text=>[...document.querySelectorAll('button')].find(n=>n.textContent===text);
  assert.equal(document.querySelectorAll('button').length,2);
  assert.equal(button('Награждение').disabled,true);assert.equal(button('Репетиция').disabled,false);
  await React.act(async()=>button('Репетиция').click());assert.deepEqual(starts,['rehearsal']);
  assert.equal(calls.some(([path])=>path==='/admin/ceremony/start'),false);
  ready=true;
  await React.act(async()=>root.render(React.createElement(AwardsLaunch,{...props,key:'ready'})));
  assert.equal(button('Награждение').disabled,false);
  await React.act(async()=>button('Награждение').click());
  assert.deepEqual(starts,['rehearsal','live']);assert.equal(refreshed,1);
  assert.deepEqual(calls.at(-1),['/admin/ceremony/start',{method:'POST',body:'{}'}]);
  await React.act(async()=>button('Репетиция').click());assert.equal(starts.at(-1),'rehearsal');
 }finally{
  if(root)await (await import('react')).act(async()=>root.unmount());dom.window.close();for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
