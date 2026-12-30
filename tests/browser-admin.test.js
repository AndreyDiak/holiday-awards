import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {browserAdminApi,browserAdminClosed} from '../src/browser-admin.js';
import {createVoteFile} from '../shared/vote-file.js';
import {accountProof,catalogFingerprint} from '../shared/users-backup.js';

test('static organizer imports thirteen distinct files atomically, persists final results and rehearses without touching real votes',()=>{
 const prior=new Map(),values=new Map([['awards-offline-ballot:personal','untouched']]);
 for(const [key,value] of Object.entries({localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)},crypto:webcrypto})){
  prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 try{
  const hash='a'.repeat(32)+':'+ 'b'.repeat(128);
  const users=Array.from({length:13},(_,i)=>({id:i+1,name:'Бро '+(i+1),role:i<8?'participant':'voter',passwordHash:hash}));
  const event={eventId:'static-awards',seed:'fixed-event-seed',users,participants:users.slice(0,8),voters:users,nominations:Array.from({length:8},(_,i)=>({id:i+1,title:'Номинация '+(i+1)}))};
  event.catalogHash=catalogFingerprint(event.eventId,event.participants,event.nominations,[5,2,1]);
  const files=users.map(person=>createVoteFile(event,person.id,event.nominations.map(n=>({nominationId:n.id,ranking:event.participants.filter(p=>p.id!==person.id).slice(0,3).map(p=>({userId:p.id})),comment:'Мысли '+person.id})),{identityProof:accountProof(event.eventId,hash)}));
  const api=(path,body)=>browserAdminApi(event,path,body?{method:'POST',body:JSON.stringify(body)}:{});
  assert.equal(api('/admin/ceremony-status').importedFiles,0);
  assert.throws(()=>api('/admin/ceremony/start'),/13/);
  assert.equal(api('/admin/import-votes',{files:[files[0]]}).added,8);
  assert.equal(api('/admin/import-votes',{files:Array(13).fill(files[0])}).unchanged,104);
  assert.equal(api('/admin/ceremony-status').importedFiles,1);
  const before=JSON.stringify([...values]);
  const conflict=structuredClone(files[0]);conflict.ballots[0].ranking.reverse();
  assert.throws(()=>api('/admin/import-votes',{files:[files[1],conflict]}),/другой голос/);
  assert.equal(JSON.stringify([...values]),before);
  for(const mutate of [file=>file.eventId='wrong',file=>file.identityProof='0'.repeat(64),file=>file.ballots.pop(),file=>file.ballots[0].ranking[0].userId=file.voter.id]){
   const invalid=structuredClone(files[1]);mutate(invalid);assert.throws(()=>api('/admin/import-votes',{files:[invalid]}));assert.equal(JSON.stringify([...values]),before);
  }
  api('/admin/import-votes',{files:files.slice(1,12)});
  assert.equal(api('/admin/ceremony-status').importedFiles,12);assert.equal(api('/admin/ceremony-status').ready,false);
  const previousSet=localStorage.setItem;localStorage.setItem=()=>{throw new Error('quota');};
  assert.throws(()=>api('/admin/import-votes',{files:[files[12]]}),/сохранить/);localStorage.setItem=previousSet;
  assert.equal(api('/admin/ceremony-status').importedFiles,12);
  api('/admin/import-votes',{files:[files[12]]});
  assert.deepEqual(api('/admin/ceremony-status'),{requiredFiles:13,importedFiles:13,voterCount:13,publishedMode:true,ready:true});
  browserAdminApi(event,'/admin/ceremony/start',{files});assert.equal(browserAdminClosed(event),true);
  const results=api('/admin/results');assert.equal(results.ballots.length,104);assert.equal(results.provisional,false);
  assert.equal(new Set(results.result.awards.map(award=>award.userId)).size,8);
  assert.equal(results.result.matrix.flatMap(row=>row.candidates).reduce((sum,c)=>sum+c.score,0),832);
  assert.deepEqual(api('/admin/results'),results);
  const frozen=JSON.stringify([...values]);
  const demo=api('/admin/rehearsal');assert.equal(demo.simulation,true);assert.equal(demo.ballots.length,104);
  assert.ok(demo.ballots.every(ballot=>ballot.ranking.length===3&&ballot.ranking.every(row=>row.userId!==ballot.voterId&&event.participants.some(person=>person.id===row.userId))));
  assert.equal(JSON.stringify([...values]),frozen);assert.deepEqual(api('/admin/results'),results);
  assert.equal(values.get('awards-offline-ballot:personal'),'untouched');
 }finally{for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
});
