export function ensureVoterRole(db){
 const sql=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get()?.sql||'';
 if(sql.includes("'voter'"))return;
 const foreignKeys=db.prepare('PRAGMA foreign_keys').get().foreign_keys;
 db.exec('PRAGMA foreign_keys=OFF');
 try{
  db.exec("BEGIN IMMEDIATE;CREATE TABLE users_with_voters (id INTEGER PRIMARY KEY,login TEXT NOT NULL UNIQUE COLLATE NOCASE,name TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('root','participant','voter')),avatar TEXT);INSERT INTO users_with_voters(id,login,name,password_hash,role,avatar) SELECT id,login,name,password_hash,role,avatar FROM users;DROP TABLE users;ALTER TABLE users_with_voters RENAME TO users;");
  if(db.prepare('PRAGMA foreign_key_check').all().length)throw new Error('Нарушены связи пользователей при обновлении ролей.');
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
 finally{db.exec('PRAGMA foreign_keys='+foreignKeys);}
}
