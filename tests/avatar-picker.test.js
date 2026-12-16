import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('avatar picker fetches fresh photos on open and refresh, including voter-only account editing',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url));
 const directory=await mkdtemp(resolve(project,'.cache/avatar-test-'));
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/'}),prior=new Map();let root;
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Node:dom.window.Node,IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 try{
  const {code}=await transformWithEsbuild(await readFile(resolve(project,'src/AvatarPicker.jsx'),'utf8'),'AvatarPicker.jsx',{loader:'jsx',jsx:'transform'});
  await writeFile(resolve(directory,'picker.mjs'),code);
  const React=await import('react'),{createRoot}=await import('react-dom/client');
  const {AvatarPicker}=await import(pathToFileURL(resolve(directory,'picker.mjs')).href);
  let files=[{filename:'alex.jpg',url:'/media/avatars/alex.jpg'}],fail=false;const requests=[],choices=[];
  const api=async path=>{requests.push(path);if(fail)throw new Error('Нет соединения');return {avatars:files};};
  const props={person:{id:99,role:'voter',name:'Гость',avatar:'/media/avatars/alena.jpg'},api,onChoose:filename=>choices.push(filename)};
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(AvatarPicker,props)));
  assert.equal(document.querySelectorAll('.avatar-choice').length,1);
  files=[...files,{filename:'alena.jpg',url:'/media/avatars/alena.jpg'}];
  await React.act(async()=>[...document.querySelectorAll('button')].find(n=>n.textContent==='Обновить список').click());
  assert.equal(document.querySelectorAll('.avatar-choice').length,2);
  const fresh=document.querySelector('[aria-label="Выбрать alena.jpg"]');assert.equal(fresh.getAttribute('aria-pressed'),'true');
  await React.act(async()=>fresh.click());assert.deepEqual(choices,['alena.jpg']);
  fail=true;
  await React.act(async()=>[...document.querySelectorAll('button')].find(n=>n.textContent==='Обновить список').click());
  assert.equal(document.querySelector('[role="alert"]').textContent,'Нет соединения');
  assert.equal(document.querySelectorAll('.avatar-choice').length,0);
  fail=false;files=[...files,{filename:'dasha.jpg',url:'/media/avatars/dasha.jpg'}];
  await React.act(async()=>root.unmount());root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(AvatarPicker,props)));
  assert.equal(document.querySelectorAll('.avatar-choice').length,3);
  assert.deepEqual(requests,Array(4).fill('/admin/avatars'));
 }finally{
  if(root)await (await import('react')).act(async()=>root.unmount());dom.window.close();
  for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
