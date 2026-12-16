import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ensureVoterRole} from '../server/user-roles.js';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY,login TEXT UNIQUE COLLATE NOCASE,name TEXT,password_hash TEXT,role TEXT CHECK(role IN ('root','participant')),avatar TEXT);CREATE TABLE ballots(voter_id INTEGER REFERENCES users(id),ranking_json TEXT);CREATE TABLE sessions(user_id INTEGER REFERENCES users(id),token TEXT);INSERT INTO users VALUES (1,'root','Организатор','hash-root','root',NULL),(2,'friend','Бро','hash-friend','participant','photo.jpg');INSERT INTO ballots VALUES (2,'original-ranking');INSERT INTO sessions VALUES (1,'root-session'),(2,'friend-session');");
 return db;
}
test('role migration keeps IDs, hashes, ballots, sessions, references and case-insensitive logins',()=>{
 const db=fixture();
 try{
  const before=db.prepare('SELECT * FROM users ORDER BY id').all();
  ensureVoterRole(db);
  assert.deepEqual(db.prepare('SELECT * FROM users ORDER BY id').all(),before);
  assert.equal(db.prepare('SELECT ranking_json FROM ballots').get().ranking_json,'original-ranking');
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count,2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
  db.exec("INSERT INTO users VALUES (3,'guest','Гость','hash-guest','voter',NULL)");
  assert.throws(()=>db.exec("INSERT INTO users VALUES (4,'ROOT','Другой','hash','voter',NULL)"));
  ensureVoterRole(db);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM users').get().count,3);
 }finally{db.close();}
});
test('role migration rolls back if existing foreign keys cannot be preserved',()=>{
 const db=fixture();
 try{
  db.exec("PRAGMA foreign_keys=OFF;INSERT INTO sessions VALUES (999,'broken');PRAGMA foreign_keys=ON;");
  assert.throws(()=>ensureVoterRole(db));
  assert.equal(db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get().sql.includes("'voter'"),false);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM users').get().count,2);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
 }finally{db.close();}
});
