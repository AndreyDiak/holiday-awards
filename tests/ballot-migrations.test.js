import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {applyTopThreeBallots} from '../server/ballot-migrations.js';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT);CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE ballots(voter_id INTEGER,nomination_id INTEGER,ranking_json TEXT,updated_at TEXT,PRIMARY KEY(voter_id,nomination_id));CREATE TABLE nominations(id INTEGER PRIMARY KEY);INSERT INTO settings VALUES ('seed','migration-test');");
 for(let id=1;id<=8;id++){db.prepare("INSERT INTO users VALUES (?,'participant')").run(id);db.prepare('INSERT INTO nominations VALUES (?)').run(id);}
 return db;
}
test('top-three migration preserves originals, comments, timestamps and finalized state; runs only once',()=>{
 const db=fixture();
 try{
  const old=[2,3,4,5,6].map(userId=>({userId,comment:'Про '+userId}));
  db.prepare('INSERT INTO ballots VALUES (?,?,?,?)').run(1,1,JSON.stringify(old),'original-date');
  db.prepare('INSERT INTO settings VALUES (?,?)').run('result','{}');
  db.prepare('INSERT INTO settings VALUES (?,?)').run('closed','true');
  applyTopThreeBallots(db);
  const row=db.prepare('SELECT * FROM ballots').get();
  assert.deepEqual(JSON.parse(row.ranking_json),old.slice(0,3));
  assert.equal(row.updated_at,'original-date');
  const backup=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='ballot_top3_521_v1_backup'").get().value);
  assert.deepEqual(JSON.parse(backup.ballots[0].ranking_json),old);
  assert.equal(backup.result,'{}');
  const final=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='result'").get().value);
  assert.deepEqual(final.matrix[0].candidates.map(p=>p.score),[0,5,2,1,0,0,0,0]);
  assert.equal(db.prepare("SELECT value FROM settings WHERE key='closed'").get().value,'true');
  applyTopThreeBallots(db);
  assert.equal(db.prepare("SELECT value FROM settings WHERE key='ballot_top3_521_v1_backup'").get().value,JSON.stringify(backup));
 }finally{db.close();}
});
test('invalid saved ballot rolls back the migration and its marker',()=>{
 const db=fixture();
 try{
  const old=JSON.stringify([{userId:2,comment:''}]);
  db.prepare('INSERT INTO ballots VALUES (1,1,?,?)').run(old,'original-date');
  assert.throws(()=>applyTopThreeBallots(db));
  assert.equal(db.prepare('SELECT ranking_json FROM ballots').get().ranking_json,old);
  assert.equal(db.prepare("SELECT 1 FROM settings WHERE key LIKE 'ballot_top3%'").get(),undefined);
 }finally{db.close();}
});
