import {exportUsersBackup} from './users-backup.js';
import {accountProof} from '../shared/users-backup.js';
import {randomBytes,randomUUID,createHash,timingSafeEqual} from 'node:crypto';
import {mkdirSync,writeFileSync,copyFileSync,cpSync,existsSync} from 'node:fs';
import {join,basename,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {RANK_POINTS} from '../shared/voting-rules.js';
import {normalizeVoteFile,createVoteFile} from '../shared/vote-file.js';
const project=fileURLToPath(new URL('../',import.meta.url));
const digest=value=>createHash('sha256').update(value).digest('hex');
export function getOfflineEvent(db){
 const participants=db.prepare("SELECT id,name,avatar FROM users WHERE role='participant' ORDER BY id").all();
 const nominations=db.prepare('SELECT * FROM nominations ORDER BY id').all();
 const voters=db.prepare("SELECT id,name,avatar,role FROM users WHERE role IN ('participant','voter') ORDER BY id").all();
 if(participants.length!==8||nominations.length!==8)throw new Error('Сначала подготовь восемь участников и восемь номинаций.');
 let secret;
 try{secret=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='offline_event'").get()?.value||'null');}catch{}
 secret=secret||{eventId:randomUUID(),invitations:{}};
 let changed=false;
 for(const person of voters)if(!secret.invitations[person.id]){secret.invitations[person.id]=randomBytes(32).toString('hex');changed=true;}
 if(changed)db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('offline_event',?)").run(JSON.stringify(secret));
 const catalogHash=digest(JSON.stringify({eventId:secret.eventId,people:participants.map(p=>p.id),nominations:nominations.map(n=>[n.id,n.title]),points:RANK_POINTS}));
 return {manifest:{format:'chekhov-slay-event',version:1,eventId:secret.eventId,catalogHash,points:[...RANK_POINTS],participants,voters,nominations,invitations:voters.map(p=>({userId:p.id,digest:digest(secret.invitations[p.id])}))},secret};
}
export function exportParticipantVotes(db,userId){
 const {manifest,secret}=getOfflineEvent(db);
 const ballots=db.prepare('SELECT nomination_id,ranking_json,comment FROM ballots WHERE voter_id=? ORDER BY nomination_id').all(userId).map(row=>({nominationId:row.nomination_id,ranking:JSON.parse(row.ranking_json),comment:row.comment}));
 return createVoteFile(manifest,userId,ballots,secret.invitations[userId]);
}
export function prepareOfflineSite(db,dataDir,output=join(project,'.cache','offline-public','offline')){
 const {manifest,secret}=getOfflineEvent(db);
 const publicRoot=dirname(output);mkdirSync(publicRoot,{recursive:true});
 for(const name of ['audio','fonts','.nojekyll']){const path=join(project,'public',name);if(existsSync(path))cpSync(path,join(publicRoot,name),{recursive:true});}
 mkdirSync(join(output,'avatars'),{recursive:true});
 const copyAvatar=person=>{
  if(!person.avatar)return person;
  const name=decodeURIComponent(person.avatar.split('/').pop()),extension=extname(name).toLowerCase();
  if(name!==basename(name)||!['.jpg','.jpeg','.png','.webp'].includes(extension))throw new Error('Некорректная аватарка участника.');
  const source=person.avatar.startsWith('/media/avatars/')?join(project,'images','avatars',name):person.avatar.startsWith('/media/')?join(dataDir,'media',name):null;
  if(!source)throw new Error('Не удалось найти аватарку участника.');
  const filename=person.id+extension;
  copyFileSync(source,join(output,'avatars',filename));
  return {...person,avatar:'offline/avatars/'+filename};
 };
 manifest.participants=manifest.participants.map(copyAvatar);
 manifest.voters=manifest.voters.map(copyAvatar);
 delete manifest.invitations;
 writeFileSync(join(output,'event.json'),JSON.stringify(manifest,null,2));
 const backup=exportUsersBackup(db,dataDir);
 writeFileSync(join(publicRoot,'users.json'),JSON.stringify(backup,null,2));
 writeFileSync(join(dataDir,'users-backup.json'),JSON.stringify(backup,null,2),{mode:0o600});
 return {eventId:manifest.eventId,users:backup.users.length};

}
export function importVoteFiles(db,files,{replaceAll=false}={}){
 if(!Array.isArray(files)||!files.length||files.length>16)throw new Error('Выбери от одного до шестнадцати файлов.');
 const {manifest,secret}=getOfflineEvent(db);
 const normalized=files.map(file=>{
  const result=normalizeVoteFile(file,manifest);
  const expected=result.version===2?accountProof(manifest.eventId,db.prepare('SELECT password_hash FROM users WHERE id=?').get(result.voter.id).password_hash):secret.invitations[result.voter.id];
  const supplied=result.version===2?result.identityProof:result.invitation;
  if(!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))throw new Error('Данные файла не соответствуют участнику '+result.voter.name+'.');
  return result;
 });
 if(replaceAll&&(normalized.length!==manifest.voters.length||new Set(normalized.map(file=>file.voter.id)).size!==manifest.voters.length))throw new Error('Для награждения нужны файлы от всех 13 разных голосующих.');
 let added=0,unchanged=0;
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec('CREATE TABLE IF NOT EXISTS vote_file_imports (voter_id INTEGER PRIMARY KEY REFERENCES users(id), imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  if(replaceAll){db.exec('DELETE FROM ballots; DELETE FROM vote_file_imports');}
  for(const file of normalized)for(const ballot of file.ballots){
   const existing=db.prepare('SELECT ranking_json,comment FROM ballots WHERE voter_id=? AND nomination_id=?').get(file.voter.id,ballot.nominationId);
   if(existing){
    const same=JSON.stringify(JSON.parse(existing.ranking_json).map(row=>({userId:row.userId})))===JSON.stringify(ballot.ranking)&&existing.comment.trim()===ballot.comment;
    if(!same)throw new Error('У '+file.voter.name+' уже есть другой голос в этой номинации. Импорт отменён.');
    unchanged++;continue;
   }
   db.prepare('INSERT INTO ballots(voter_id,nomination_id,ranking_json,comment) VALUES (?,?,?,?)').run(file.voter.id,ballot.nominationId,JSON.stringify(ballot.ranking),ballot.comment);
   added++;
  }
  for(const file of normalized)db.prepare('INSERT INTO vote_file_imports(voter_id) VALUES (?) ON CONFLICT(voter_id) DO NOTHING').run(file.voter.id);
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
 return {added,unchanged,participants:new Set(normalized.map(file=>file.voter.id)).size};
}
