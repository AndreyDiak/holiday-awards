import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {transformWithEsbuild} from 'vite';
import {JSDOM} from 'jsdom';

test('voting page supports click placement, drafts, comments, shuffle and API save',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url));
 const directory=await mkdtemp(resolve(project,'data/ballot-page-test-'));
 const dom=new JSDOM('<div id="test-root"></div>',{url:'http://localhost/vote/1'});
 const prior=new Map();
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,Element:dom.window.Element,Node:dom.window.Node,localStorage:dom.window.localStorage,getComputedStyle:dom.window.getComputedStyle.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 dom.window.scrollTo=()=>{};
 let root;
 try{
  const source=(await readFile(resolve(project,'src/BallotPage.jsx'),'utf8')).replace(/import ['"][^'"]+\.css['"];?/g,'').replace("'../shared/ballot-comments.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/ballot-comments.js')).href)).replace("'../shared/voting-rules.js'",JSON.stringify(pathToFileURL(resolve(project,'shared/voting-rules.js')).href)).replace("'./ballot-model.js'",JSON.stringify(pathToFileURL(resolve(project,'src/ballot-model.js')).href));
  const compiled=await transformWithEsbuild(source,'BallotPage.jsx',{loader:'jsx',jsx:'transform'});
  await writeFile(resolve(directory,'page.mjs'),compiled.code);
  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {BallotPage}=await import(pathToFileURL(resolve(directory,'page.mjs')).href);
  const participants=Array.from({length:8},(_,i)=>({id:i+1,name:'Бро '+(i+1)}));
  const state={user:{id:1,role:'participant'},participants,ballots:[],closed:false};
  const calls=[];let closed=0,refreshed=0;
  localStorage.setItem('awards-draft:1:1',JSON.stringify({slots:Array(8).fill(null),comment:'Мои мысли'}));
  root=createRoot(document.getElementById('test-root'));
  await React.act(async()=>root.render(React.createElement(BallotPage,{nomination:{id:1,title:'Гринд года',description:'За упорную работу'},state,onClose:()=>closed++,refresh:async()=>refreshed++,api:async(...args)=>calls.push(args),send:(method,body)=>({method,body})})));
  const click=async element=>{assert.ok(element);await React.act(async()=>element.click());};
  const save=()=>document.querySelector('.ballot-save-bar button');
  assert.equal(save().disabled,true);
  assert.equal(document.querySelectorAll('.ballot-slot').length,3);
  assert.deepEqual([...document.querySelectorAll('.slot-points b')].map(node=>node.textContent),['5','2','1']);
  const rankNodes=[...document.querySelectorAll('.ballot-slot')];
  const poolNodes=[...document.querySelectorAll('.ballot-pool-cell')];
  assert.equal(poolNodes.length,7);
  assert.ok(!document.querySelector('[aria-label^="Бро 1"]'));
  assert.equal(document.querySelectorAll('.ballot-people .ballot-person').length,7);
  await click(document.querySelector('.ballot-people .ballot-person'));
  await click(document.querySelector('.empty-slot'));
  assert.equal(document.querySelectorAll('.occupied').length,1);
  assert.equal(document.querySelectorAll('.ballot-pool-placeholder').length,1);
  assert.deepEqual([...document.querySelectorAll('.ballot-slot')],rankNodes);
  assert.deepEqual([...document.querySelectorAll('.ballot-pool-cell')],poolNodes);
  assert.equal(document.querySelectorAll('.ballot-people .ballot-person').length,6);
  const key='awards-draft:1:1';
  assert.equal(JSON.parse(localStorage.getItem(key)).comment,'Мои мысли');
  assert.equal(document.querySelectorAll('textarea').length,1);
  assert.equal(document.querySelector('textarea').value,'Мои мысли');
  assert.equal(document.querySelectorAll('.slot-comment').length,0);
  // Overall thoughts stay unchanged when participants are returned or shuffled.
  await click(document.querySelector('.slot-remove'));
  assert.equal(document.querySelectorAll('.occupied').length,0);
  await click(document.querySelector('.santa-lottery button'));
  assert.equal(document.querySelectorAll('.occupied').length,3);
  assert.equal(document.querySelectorAll('.ballot-pool-placeholder').length,3);
  assert.deepEqual([...document.querySelectorAll('.ballot-pool-cell')],poolNodes);
  assert.deepEqual([...document.querySelectorAll('.ballot-slot')],rankNodes);
  assert.equal(document.querySelectorAll('.ballot-people .ballot-person').length,4);
  const commentedPerson=document.querySelector('.ballot-people [aria-label="Бро 2 — выбрать или перетащить"]');
  if(commentedPerson){await click(commentedPerson);await click(document.querySelector('.slot-content .ballot-person'));}
  assert.equal(save().disabled,false);
  await click(save());
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'/ballots/1');
  assert.equal(new Set(calls[0][1].body.ranking.map(r=>r.userId)).size,3);
  assert.equal(calls[0][1].body.comment,'Мои мысли');
  assert.ok(calls[0][1].body.ranking.every(r=>!('comment' in r)));
  assert.ok(calls[0][1].body.ranking.every(r=>r.userId!==state.user.id));
  assert.equal(refreshed,1);assert.equal(closed,1);
  assert.equal(localStorage.getItem(key),null);
  const fixedRanking=calls[0][1].body.ranking;
  localStorage.setItem(key,JSON.stringify({slots:[...fixedRanking].reverse().map(r=>r.userId),comments:{}}));
  await React.act(async()=>root.render(React.createElement(BallotPage,{key:'saved-view',nomination:{id:1,title:'Гринд года'},state:{...state,ballots:[{nominationId:1,ranking:fixedRanking,comment:'Мои мысли'}]},onClose:()=>closed++,refresh:async()=>refreshed++,api:async(...args)=>calls.push(args),send:(method,body)=>({method,body})})));
  assert.equal(document.querySelector('.slot-content strong').textContent,participants.find(p=>p.id===fixedRanking[0].userId).name);
  assert.ok([...document.querySelectorAll('.ballot-person')].every(button=>button.disabled));
  assert.equal(document.querySelector('.santa-lottery button').disabled,true);
  assert.equal(document.querySelector('textarea').readOnly,true);
  assert.equal(document.querySelector('textarea').value,'Мои мысли');
  assert.equal(document.querySelector('.ballot-save-bar .primary'),null);
  assert.match(document.querySelector('.ballot-notice').textContent,/больше не меняется/);
  assert.equal(calls.length,1);
  await React.act(async()=>root.render(React.createElement(BallotPage,{key:'guest-view',nomination:{id:1,title:'Гринд года'},state:{...state,user:{id:99,role:'voter'},ballots:[]},onClose:()=>closed++,refresh:async()=>refreshed++,api:async(...args)=>calls.push(args),send:(method,body)=>({method,body})})));
  assert.equal(document.querySelectorAll('.ballot-people .ballot-person').length,8);
  assert.equal(document.querySelector('.santa-lottery button').disabled,false);
  await click(document.querySelector('.santa-lottery button'));
  await click(document.querySelector('.ballot-save-bar .primary'));
  assert.equal(calls.length,2);
  assert.equal(calls[1][1].body.ranking.length,3);
  assert.ok(calls[1][1].body.ranking.every(row=>participants.some(person=>person.id===row.userId)));
 }finally{
  if(root){const React=await import('react');await React.act(async()=>root.unmount());}
  dom.window.close();
  for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
