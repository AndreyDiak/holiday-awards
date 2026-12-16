import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('mobile long-press touch drag places a portrait in a rank and allows returning it to the pool',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url)),directory=await mkdtemp(resolve(project,'.cache/touch-test-'));
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/vote/1',pretendToBeVisual:true}),prior=new Map();let root;
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Element:dom.window.Element,Node:dom.window.Node,TouchEvent:dom.window.TouchEvent,localStorage:dom.window.localStorage,getComputedStyle:dom.window.getComputedStyle.bind(dom.window),requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window),cancelAnimationFrame:dom.window.cancelAnimationFrame.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 dom.window.scrollTo=()=>{};dom.window.scrollBy=()=>{};
 Object.defineProperty(dom.window,'innerWidth',{value:390});Object.defineProperty(dom.window,'innerHeight',{value:844});
 Object.defineProperty(document.documentElement,'clientWidth',{value:390});Object.defineProperty(document.documentElement,'clientHeight',{value:844});
 dom.window.HTMLElement.prototype.getBoundingClientRect=function(){
  if(this.classList.contains('slot-content')){const i=[...document.querySelectorAll('.slot-content')].indexOf(this);return new dom.window.DOMRect(50,300+i*130,100,100);}
  if(this.classList.contains('ballot-casting'))return new dom.window.DOMRect(0,0,390,220);
  if(this.classList.contains('ballot-person'))return this.closest('.slot-content')?.getBoundingClientRect()||new dom.window.DOMRect(50,40,100,100);
  if(this===document.documentElement)return new dom.window.DOMRect(0,0,390,844);
  return new dom.window.DOMRect(0,0,390,800);
 };
 try{
  const source=(await readFile(resolve(project,'src/BallotPage.jsx'),'utf8')).replace(/import ['"][^'"]+\.css['"];?/g,'').replace(/'\.\.\/shared\/([^']+)'/g,(_match,name)=>JSON.stringify(pathToFileURL(resolve(project,'shared',name)).href)).replace("'./ballot-model.js'",JSON.stringify(pathToFileURL(resolve(project,'src/ballot-model.js')).href));
  const {code}=await transformWithEsbuild(source,'BallotPage.jsx',{loader:'jsx',jsx:'transform'});await writeFile(resolve(directory,'ballot.mjs'),code);
  const React=await import('react'),{createRoot}=await import('react-dom/client'),{BallotPage}=await import(pathToFileURL(resolve(directory,'ballot.mjs')).href);
  const state={user:{id:99,role:'voter'},participants:Array.from({length:8},(_,i)=>({id:i+1,name:'Бро '+(i+1),avatar:'/photo.jpg'})),ballots:[],closed:false};
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(BallotPage,{state,nomination:{id:1,title:'Номинация'},api:async()=>{},send:(method,body)=>({method,body}),refresh:async()=>{},onClose:()=>{}})));
  const touch=async(target,type,x,y)=>{const point={identifier:1,target,clientX:x,clientY:y,pageX:x,pageY:y,screenX:x,screenY:y};const event=new dom.window.TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[point],changedTouches:[point],targetTouches:type==='touchend'?[]:[point]});await React.act(async()=>target.dispatchEvent(event));return event;};
  const portrait=document.querySelector('.ballot-people .ballot-person');
  await touch(portrait,'touchstart',100,90);
  assert.equal(document.querySelector('.ballot-drag-preview'),null);
  await React.act(async()=>new Promise(resolve=>setTimeout(resolve,240)));
  assert.ok(document.querySelector('.ballot-drag-preview'),'holding activates touch dragging');
  const move=await touch(portrait,'touchmove',100,350);assert.equal(move.defaultPrevented,true);
  await touch(portrait,'touchend',100,350);
  assert.equal(document.querySelectorAll('.ballot-slot.occupied').length,1);
  assert.equal(document.querySelector('.ballot-slot .ballot-person strong').textContent,'Бро 1');
  assert.equal(document.querySelector('.ballot-drag-preview'),null);
  // Drag the ranked portrait back to the pool.
  const ranked=document.querySelector('.ballot-slot .ballot-person');
  await touch(ranked,'touchstart',100,350);await React.act(async()=>new Promise(resolve=>setTimeout(resolve,240)));
  await touch(ranked,'touchmove',100,90);await touch(ranked,'touchend',100,90);
  assert.equal(document.querySelectorAll('.ballot-slot.occupied').length,0);
  // Moving before the hold threshold cancels drag and leaves native scrolling available.
  const swipe=document.querySelector('.ballot-people .ballot-person');
  await touch(swipe,'touchstart',100,90);const early=await touch(swipe,'touchmove',100,120);
  assert.equal(early.defaultPrevented,false);assert.equal(document.querySelector('.ballot-drag-preview'),null);
  await touch(swipe,'touchend',100,120);
 }finally{
  if(root)await (await import('react')).act(async()=>root.unmount());dom.window.close();for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
