import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {applyBallotComments} from '../server/ballot-comments.js';
test('old participant comments become one ballot comment without changing votes or timestamps',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT);CREATE TABLE ballots(voter_id INTEGER,nomination_id INTEGER,ranking_json TEXT,updated_at TEXT,PRIMARY KEY(voter_id,nomination_id));INSERT INTO users VALUES (2,'Бро'),(3,'Братишка');");
  const ranking=[{userId:2,comment:'  Всегда поможет  '},{userId:3,comment:'Легенда'},{userId:4,comment:''}];
  db.prepare('INSERT INTO ballots VALUES (1,1,?,?)').run(JSON.stringify(ranking),'original-date');
  applyBallotComments(db);
  const row=db.prepare('SELECT * FROM ballots').get();
  assert.equal(row.comment,'Бро: Всегда поможет\n\nБратишка: Легенда');
  assert.equal(row.ranking_json,JSON.stringify(ranking));
  assert.equal(row.updated_at,'original-date');
  applyBallotComments(db);
  assert.equal(db.prepare('SELECT comment FROM ballots').get().comment,row.comment);
 }finally{db.close();}
});
test('failed comment migration leaves old data and schema intact',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE users(id INTEGER,name TEXT);CREATE TABLE ballots(voter_id INTEGER,nomination_id INTEGER,ranking_json TEXT);INSERT INTO ballots VALUES (1,1,'broken');");
  assert.throws(()=>applyBallotComments(db));
  assert.equal(db.prepare('PRAGMA table_info(ballots)').all().some(column=>column.name==='comment'),false);
  assert.equal(db.prepare('SELECT ranking_json FROM ballots').get().ranking_json,'broken');
 }finally{db.close();}
});
