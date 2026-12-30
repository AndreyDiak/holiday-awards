import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {accountProof} from '../shared/users-backup.js';
import {ceremonyReadiness} from '../server/ceremony-status.js';
import {getOfflineEvent,exportParticipantVotes,importVoteFiles,prepareOfflineSite} from '../server/offline-votes.js';
import {createVoteFile,normalizeVoteFile} from '../shared/vote-file.js';
function fixture(secret){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT,avatar TEXT,login TEXT,password_hash TEXT);CREATE TABLE nominations(id INTEGER PRIMARY KEY,title TEXT);CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE ballots(voter_id INTEGER,nomination_id INTEGER,ranking_json TEXT,comment TEXT NOT NULL DEFAULT '',updated_at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(voter_id,nomination_id));");
 for(let id=1;id<=8;id++){db.prepare("INSERT INTO users (id,name,role,avatar) VALUES (?,?,'participant',NULL)").run(id,'Бро '+id);db.prepare('INSERT INTO nominations VALUES (?,?)').run(id,'Номинация '+id);}
 db.exec("INSERT INTO users (id,name,role,avatar) VALUES (100,'Организатор','root',NULL)");
 const hash='a'.repeat(32)+':'+ 'b'.repeat(128);
 for(const row of db.prepare('SELECT id FROM users').all())db.prepare('UPDATE users SET login=?,password_hash=? WHERE id=?').run(row.id===100?'root':'person'+row.id,hash,row.id);
 if(secret)db.prepare("INSERT INTO settings VALUES ('offline_event',?)").run(secret);
 return db;
}
test('files round-trip all 64 votes, verify invitations, ignore identical copies and reject conflicting batches atomically',()=>{
 const source=fixture();let target,empty;
 try{
  const {manifest,secret}=getOfflineEvent(source);
  const rowsFor=id=>manifest.nominations.map(n=>({nominationId:n.id,ranking:manifest.participants.filter(p=>p.id!==id).slice(0,3).map(p=>({userId:p.id})),comment:'Мысли '+id}));
  const files=manifest.participants.map(p=>createVoteFile(manifest,p.id,rowsFor(p.id),secret.invitations[p.id]));
  const secretText=source.prepare("SELECT value FROM settings WHERE key='offline_event'").get().value;
  target=fixture(secretText);empty=fixture(secretText);
  assert.deepEqual(importVoteFiles(target,files),{added:64,unchanged:0,participants:8});
  assert.equal(importVoteFiles(target,files).unchanged,64);
  assert.equal(target.prepare('SELECT COUNT(*) AS count FROM ballots').get().count,64);
  const changed=structuredClone(files[0]);changed.ballots[0].ranking.reverse();
  assert.throws(()=>importVoteFiles(empty,[files[0],changed]),/другой голос/);
  assert.equal(empty.prepare('SELECT COUNT(*) AS count FROM ballots').get().count,0);
  assert.throws(()=>importVoteFiles(target,[changed]),/другой голос/);
  const forged=structuredClone(files[1]);forged.invitation=files[0].invitation;
  assert.throws(()=>importVoteFiles(empty,[forged]),/Данные файла/);
  assert.deepEqual(exportParticipantVotes(target,1).ballots,files[0].ballots);
  assert.throws(()=>exportParticipantVotes(source,1),/восемь/);
  assert.equal(JSON.stringify(manifest).includes(secret.invitations[1]),false);
  for(const mutation of [
   file=>file.catalogHash='wrong',
   file=>file.ballots.pop(),
   file=>file.ballots[0].ranking[0].userId=1,
   file=>file.ballots[0].ranking[1]=file.ballots[0].ranking[0],
   file=>file.ballots[0].comment=42,
   file=>file.points=[3,2,1],
  ]){const broken=structuredClone(files[0]);mutation(broken);assert.throws(()=>normalizeVoteFile(broken,manifest));}
 }finally{source.close();target?.close();empty?.close();}
});

test('static preparation includes hashed accounts without votes, sessions or invitation links',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'awards-offline-package-')),db=fixture();
 try{
  const output=join(directory,'public','offline');
  const first=prepareOfflineSite(db,directory,output);
  assert.equal(first.users,9);
  assert.deepEqual(prepareOfflineSite(db,directory,output),first);
  const published=JSON.parse(await readFile(join(output,'event.json'),'utf8'));
  assert.equal('invitations' in published,false);
  const users=JSON.parse(await readFile(join(directory,'public','users.json'),'utf8'));
  assert.equal(users.users.length,9);assert.equal(users.eventId,published.eventId);
  assert.ok(users.users.every(p=>p.login&&p.passwordHash));
  assert.equal('ballots' in users,false);assert.equal('sessions' in users,false);
  assert.equal('invitations' in users,false);
  assert.equal(JSON.stringify(users).includes(getOfflineEvent(db).secret.invitations[1]),false);
 }finally{db.close();await rm(directory,{recursive:true,force:true});}
});
test('voter-only invitations and files do not change candidate catalog or allow guest nominations',()=>{
 const source=fixture();let target;
 try{
  const before=getOfflineEvent(source).manifest.catalogHash;
  source.exec("INSERT INTO users (id,name,role,avatar) VALUES (9,'Гость','voter',NULL)");
  const {manifest,secret}=getOfflineEvent(source);
  assert.equal(manifest.catalogHash,before);
  assert.equal(manifest.participants.length,8);
  assert.equal(manifest.voters.length,9);
  assert.equal(manifest.invitations.length,9);
  const ballots=manifest.nominations.map(n=>({nominationId:n.id,ranking:[1,2,3].map(userId=>({userId})),comment:'От гостя'}));
  const file=createVoteFile(manifest,9,ballots,secret.invitations[9]);
  target=fixture(source.prepare("SELECT value FROM settings WHERE key='offline_event'").get().value);
  target.exec("INSERT INTO users (id,name,role,avatar) VALUES (9,'Гость','voter',NULL)");
  assert.equal(importVoteFiles(target,[file]).added,8);
  assert.equal(exportParticipantVotes(target,9).voter.id,9);
  const invalid=structuredClone(ballots);invalid[0].ranking=[{userId:9},{userId:2},{userId:3}];
  assert.throws(()=>createVoteFile(manifest,1,invalid,secret.invitations[1]));
 }finally{source.close();target?.close();}
});

test('ceremony counts thirteen distinct complete imported files and rejects conflicting batches atomically',()=>{
 const db=fixture();
 try{
  for(let id=9;id<=13;id++)db.prepare("INSERT INTO users(id,name,role,avatar,login,password_hash) VALUES (?,?,'voter',NULL,?,?)").run(id,'Гость '+id,'guest'+id,'a'.repeat(32)+':'+ 'b'.repeat(128));
  const {manifest}=getOfflineEvent(db);
  const files=manifest.voters.map(p=>createVoteFile(manifest,p.id,manifest.nominations.map(n=>({nominationId:n.id,ranking:manifest.participants.filter(c=>c.id!==p.id).slice(0,3).map(c=>({userId:c.id})),comment:''})),{identityProof:accountProof(manifest.eventId,db.prepare('SELECT password_hash FROM users WHERE id=?').get(p.id).password_hash)}));
  importVoteFiles(db,[files[0]]);
  assert.equal(ceremonyReadiness(db).importedFiles,1);assert.equal(ceremonyReadiness(db).ready,false);
  importVoteFiles(db,Array(13).fill(files[0]));assert.equal(ceremonyReadiness(db).importedFiles,1);
  const conflict=structuredClone(files[0]);conflict.ballots[0].ranking.reverse();
  assert.throws(()=>importVoteFiles(db,[files[1],conflict]),/другой голос/);
  assert.equal(ceremonyReadiness(db).importedFiles,1);
  importVoteFiles(db,files.slice(1,12));assert.equal(ceremonyReadiness(db).importedFiles,12);assert.equal(ceremonyReadiness(db).ready,false);
  const partial=structuredClone(files[12]);partial.ballots.pop();assert.throws(()=>importVoteFiles(db,[partial]));
  assert.equal(ceremonyReadiness(db).ready,false);
  importVoteFiles(db,[files[12]]);
  assert.deepEqual(ceremonyReadiness(db),{requiredFiles:13,importedFiles:13,voterCount:13,ready:true});
 }finally{db.close();}
});

test('complete folder batch replaces old local ballots and invalid batch leaves them intact',()=>{
 const db=fixture();
 try{
  for(let id=9;id<=13;id++)db.prepare("INSERT INTO users(id,name,role,avatar,login,password_hash) VALUES (?,?,'voter',NULL,?,?)").run(id,'Гость '+id,'guest'+id,'a'.repeat(32)+':'+ 'b'.repeat(128));
  const {manifest}=getOfflineEvent(db);
  const files=manifest.voters.map(p=>createVoteFile(manifest,p.id,manifest.nominations.map(n=>({nominationId:n.id,ranking:manifest.participants.filter(c=>c.id!==p.id).slice(0,3).map(c=>({userId:c.id})),comment:''})),{identityProof:accountProof(manifest.eventId,db.prepare('SELECT password_hash FROM users WHERE id=?').get(p.id).password_hash)}));
  db.prepare('INSERT INTO ballots(voter_id,nomination_id,ranking_json,comment) VALUES (?,?,?,?)').run(1,1,JSON.stringify([{userId:8},{userId:7},{userId:6}]),'старый голос');
  const before=db.prepare('SELECT ranking_json,comment FROM ballots WHERE voter_id=1 AND nomination_id=1').get();
  assert.throws(()=>importVoteFiles(db,files.slice(1),{replaceAll:true}),/13 разных/);
  assert.deepEqual(db.prepare('SELECT ranking_json,comment FROM ballots WHERE voter_id=1 AND nomination_id=1').get(),before);
  assert.deepEqual(importVoteFiles(db,files,{replaceAll:true}),{added:104,unchanged:0,participants:13});
  assert.equal(db.prepare('SELECT comment FROM ballots WHERE voter_id=1 AND nomination_id=1').get().comment,'');
  assert.equal(ceremonyReadiness(db).ready,true);
 }finally{db.close();}
});
