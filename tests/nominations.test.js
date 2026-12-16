import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { applyNominationCatalog, nominationCatalog } from '../server/nominations.js';

function oldDatabase() {
  const db=new DatabaseSync(':memory:');
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE nominations(id INTEGER PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL,emoji TEXT NOT NULL);
    CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE ballots(nomination_id INTEGER REFERENCES nominations(id),ranking_json TEXT NOT NULL);
  `);
  return db;
}
test('new databases receive the eight final nominations with full descriptions',()=>{
  const db=oldDatabase();
  try {
    applyNominationCatalog(db);
    const rows=db.prepare('SELECT * FROM nominations ORDER BY id').all();
    assert.equal(rows.length,8);
    assert.deepEqual(rows.map(({id,...values})=>({...values})),nominationCatalog);
  } finally { db.close(); }
});
test('existing nomination IDs and ballots survive the one-time catalog update',()=>{
  const db=oldDatabase();
  try {
    const insert=db.prepare('INSERT INTO nominations VALUES (?,?,?,?)');
    for(let i=11;i<19;i++)insert.run(i,'Демо '+i,'Временное описание','✨');
    db.prepare('INSERT INTO ballots VALUES (?,?)').run(11,'[1,2,3]');
    db.prepare('INSERT INTO settings VALUES (?,?)').run('seed','original-seed');
    applyNominationCatalog(db);
    assert.deepEqual(db.prepare('SELECT id FROM nominations ORDER BY id').all().map(r=>r.id),[11,12,13,14,15,16,17,18]);
    assert.equal(db.prepare('SELECT ranking_json FROM ballots').get().ranking_json,'[1,2,3]');
    assert.equal(db.prepare("SELECT value FROM settings WHERE key='seed'").get().value,'original-seed');
    assert.equal(db.prepare('SELECT title FROM nominations WHERE id=11').get().title,'Гринд года');
    db.prepare('UPDATE nominations SET title=? WHERE id=11').run('Изменено организатором');
    applyNominationCatalog(db);
    assert.equal(db.prepare('SELECT title FROM nominations WHERE id=11').get().title,'Изменено организатором');
  } finally { db.close(); }
});
test('an unexpected nomination count rolls back the migration',()=>{
  const db=oldDatabase();
  try {
    db.prepare('INSERT INTO nominations VALUES (?,?,?,?)').run(1,'Своя номинация','Описание','✨');
    assert.throws(()=>applyNominationCatalog(db),/восемь/);
    assert.equal(db.prepare('SELECT title FROM nominations').get().title,'Своя номинация');
    assert.equal(db.prepare('PRAGMA table_info(nominations)').all().some(c=>c.name==='category'),false);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM settings').get().count,0);
  } finally { db.close(); }
});
