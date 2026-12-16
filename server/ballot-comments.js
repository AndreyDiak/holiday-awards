import {combineLegacyComments} from '../shared/ballot-comments.js';
export function applyBallotComments(db){
 if(db.prepare('PRAGMA table_info(ballots)').all().some(column=>column.name==='comment'))return;
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec("ALTER TABLE ballots ADD COLUMN comment TEXT NOT NULL DEFAULT ''");
  const participants=db.prepare('SELECT id,name FROM users').all();
  for(const row of db.prepare('SELECT voter_id,nomination_id,ranking_json FROM ballots').all()){
   db.prepare('UPDATE ballots SET comment=? WHERE voter_id=? AND nomination_id=?').run(combineLegacyComments(JSON.parse(row.ranking_json),participants),row.voter_id,row.nomination_id);
  }
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
}
