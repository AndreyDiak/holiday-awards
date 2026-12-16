import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('ceremony opens awards in any order, reveals assigned winners, shows real support and keeps photos on the tree',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url));
 const directory=await mkdtemp(resolve(project,'.cache/ceremony-test-'));
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/'}),prior=new Map();
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Node:dom.window.Node,requestAnimationFrame:callback=>setTimeout(callback,0),IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 let root;
 try{
  const source=(await readFile(resolve(project,'src/CeremonyTree.jsx'),'utf8')).replace(/import ['"][^'"]+\.css['"];?/g,'').replace("'../shared/voting-rules.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/voting-rules.js')).href));
  const {code}=await transformWithEsbuild(source,'CeremonyTree.jsx',{loader:'jsx',jsx:'transform'});
  await writeFile(resolve(directory,'ceremony.mjs'),code);
  const React=await import('react'),{createRoot}=await import('react-dom/client');
  const {CeremonyTree}=await import(pathToFileURL(resolve(directory,'ceremony.mjs')).href);
  const state={closed:false,nominations:Array.from({length:8},(_,i)=>({id:i+1,title:'Награда '+(i+1),description:'История года'})),participants:Array.from({length:8},(_,i)=>({id:i+1,name:'Бро '+(i+1),avatar:'/photo-'+(i+1)+'.jpg'}))};
  const result={provisional:true,simulation:true,result:{awards:state.nominations.map((n,i)=>({nominationId:n.id,userId:8-i,score:19,places:[3,1,2]}))},ballots:[{nominationId:4,comment:'Слова друзей'},{nominationId:1,comment:'Другая номинация'}]};
  state.voters=[...state.participants,{id:99,name:'Гость вечера',role:'voter',avatar:'/guest.jpg'}];
  result.ballots=[
   ...[1,2,3].map(voterId=>({voterId,nominationId:4,ranking:[{userId:5},{userId:6},{userId:7}],comment:voterId===1?'Слова друзей':''})),
   {voterId:4,nominationId:4,ranking:[{userId:1},{userId:5},{userId:2}],comment:''},
   ...[6,99].map(voterId=>({voterId,nominationId:4,ranking:[{userId:1},{userId:2},{userId:5}],comment:''})),
   {voterId:7,nominationId:4,ranking:[{userId:1},{userId:2},{userId:3}],comment:''},
   {voterId:5,nominationId:4,ranking:[{userId:5},{userId:1},{userId:2}],comment:''},
   {voterId:8,nominationId:1,ranking:[{userId:5},{userId:1},{userId:2}],comment:'Другая номинация'},
  ];
  let fanfares=0,closed=0;const requests=[];
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(CeremonyTree,{state,onClose:()=>closed++,api:async(...args)=>{requests.push(args);return result;},fanfare:()=>fanfares++})));
  const click=async node=>{assert.ok(node);await React.act(async()=>node.click());};
  const byText=text=>[...document.querySelectorAll('button')].find(n=>n.textContent.includes(text));
  assert.deepEqual(requests,[['/admin/rehearsal',{method:'POST',body:'{}'}]]);
  assert.match(document.querySelector('.show-status').textContent,/СЛУЧАЙНЫЕ ГОЛОСА/);
  assert.equal(document.querySelectorAll('.show-bauble').length,8);
  assert.match(document.querySelector('.show-status').textContent,/РЕПЕТИЦИЯ/);
  assert.equal(document.querySelectorAll('.show-bauble img').length,0);
  await click(document.querySelector('[aria-label="Открыть номинацию Награда 4"]'));
  assert.ok(document.querySelector('.show-envelope'));
  assert.equal(document.querySelector('.show-winner-copy'),null);
  await click(byText('И награду забирает'));
  assert.equal(fanfares,1);
  await React.act(async()=>new Promise(resolve=>setTimeout(resolve,1450)));
  assert.equal(document.querySelector('.show-winner-copy h2').textContent,'Бро 5');
  assert.equal(document.querySelector('.show-statistics'),null);
  await click(byText('Как голосовали'));
  assert.deepEqual([...document.querySelectorAll('.show-stat-tiles strong')].map(n=>n.textContent),['19','3 ★','6']);
  assert.deepEqual([...document.querySelectorAll('.show-rank-bars b')].map(n=>n.textContent),['3','1','2']);
  assert.deepEqual([...document.querySelectorAll('.show-supporter-group')].map(group=>[...group.querySelectorAll('.show-supporter>span')].map(n=>n.textContent)),[['Бро 1','Бро 2','Бро 3'],['Бро 4'],['Бро 6','Гость вечера']]);
  assert.equal(document.querySelector('.show-supporter img[alt="Гость вечера"]').getAttribute('src'),'/guest.jpg');
  assert.equal(document.querySelectorAll('.show-supporter').length,6);
  assert.equal(document.querySelectorAll('.show-comments blockquote').length,1);
  assert.equal(document.querySelector('.show-comments blockquote').textContent,'Слова друзей');
  await click(byText('Повесить на ёлку'));
  assert.equal(document.querySelectorAll('.show-bauble.is-awarded').length,1);
  assert.equal(document.querySelector('.is-awarded img').getAttribute('src'),'/photo-5.jpg');
  assert.match(document.querySelector('.show-tree-footer').textContent,/Вручено 1 из 8/);
  await click(document.querySelector('.is-awarded'));
  assert.equal(document.querySelector('.show-envelope'),null);
  assert.equal(document.querySelector('.show-winner-copy h2').textContent,'Бро 5');
  // Returning before opening never marks an award as given.
  await click(byText('К ёлке'));
  await click(document.querySelector('[aria-label="Открыть номинацию Награда 2"]'));
  await click(byText('К ёлке'));
  assert.equal(document.querySelectorAll('.show-bauble.is-awarded').length,1);
  for(const id of [8,2,7,1,6,3,5]){
   await click(document.querySelector(`[aria-label="Открыть номинацию Награда ${id}"]`));
   await click(byText('И награду забирает'));
   await React.act(async()=>new Promise(resolve=>setTimeout(resolve,1420)));
   await click(byText('К ёлке'));
  }
  assert.equal(document.querySelectorAll('.show-bauble.is-awarded').length,8);
  assert.match(document.querySelector('.show-intro h1').textContent,/Вот это состав/);
  assert.equal(fanfares,8);
  await click(byText('В панель'));assert.equal(closed,1);
  // Missing results must never invent a winner from participant order.
  await React.act(async()=>root.unmount());
  root=createRoot(document.getElementById('root'));
  await React.act(async()=>root.render(React.createElement(CeremonyTree,{state,onClose:()=>{},api:async()=>({result:null}),fanfare:()=>{}})));
  assert.ok([...document.querySelectorAll('.show-bauble')].every(n=>n.disabled));
  assert.equal(document.querySelector('.show-winner-copy'),null);
  await React.act(async()=>root.unmount());
  root=createRoot(document.getElementById('root'));
  const realRequests=[];
  await React.act(async()=>root.render(React.createElement(CeremonyTree,{state:{...state,closed:true},mode:'live',onClose:()=>{},api:async(...args)=>{realRequests.push(args);return {...result,provisional:false,simulation:false};}})));
  assert.deepEqual(realRequests,[['/admin/results']]);
  assert.ok(!document.querySelector('.show-status').textContent.includes('РЕПЕТИЦИЯ'));
 }finally{
  if(root)await (await import('react')).act(async()=>root.unmount());
  dom.window.close();for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
