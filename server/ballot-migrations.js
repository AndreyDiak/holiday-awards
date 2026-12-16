import {RANK_LIMIT} from '../shared/voting-rules.js';
import {assignAwards} from './assignment.js';
const marker='ballot_top3_521_v1';
export function applyTopThreeBallots(db){
 if(db.prepare('SELECT value FROM settings WHERE key=?').get(marker))return;
 db.exec('BEGIN IMMEDIATE');
 try{
  const rows=db.prepare('SELECT * FROM ballots').all();
  const ids=new Set(db.prepare("SELECT id FROM users WHERE role='participant'").all().map(p=>p.id));
  const result=db.prepare("SELECT value FROM settings WHERE key='result'").get()?.value||null;
  db.prepare('INSERT INTO settings(key,value) VALUES (?,?)').run(marker+'_backup',JSON.stringify({ballots:rows,result}));
  for(const row of rows){
   const old=JSON.parse(row.ranking_json);
   if(!Array.isArray(old))throw new Error('Некорректный сохранённый рейтинг.');
   const eligible=old.filter(item=>item?.userId!==row.voter_id);
   if(eligible.length<RANK_LIMIT||new Set(eligible.map(item=>item?.userId)).size!==eligible.length||eligible.some(item=>!ids.has(item?.userId)||typeof item.comment!=='string'))throw new Error('Нельзя перенести некорректный рейтинг.');
   db.prepare('UPDATE ballots SET ranking_json=? WHERE voter_id=? AND nomination_id=?').run(JSON.stringify(eligible.slice(0,RANK_LIMIT)),row.voter_id,row.nomination_id);
  }
  if(result){
   const participants=db.prepare("SELECT id FROM users WHERE role='participant' ORDER BY id").all();
   const nominations=db.prepare('SELECT * FROM nominations ORDER BY id').all();
   const ballots=db.prepare('SELECT * FROM ballots').all().map(row=>({voterId:row.voter_id,nominationId:row.nomination_id,ranking:JSON.parse(row.ranking_json)}));
   const seed=db.prepare("SELECT value FROM settings WHERE key='seed'").get().value;
   db.prepare("UPDATE settings SET value=? WHERE key='result'").run(JSON.stringify(assignAwards(nominations,participants,ballots,seed)));
  }
  db.prepare('INSERT INTO settings(key,value) VALUES (?,?)').run(marker,'true');
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
}
