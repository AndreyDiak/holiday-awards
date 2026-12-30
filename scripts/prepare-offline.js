import {cpSync,existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {normalizeUsersBackup,catalogFingerprint} from '../shared/users-backup.js';
import {RANK_POINTS} from '../shared/voting-rules.js';
const project=fileURLToPath(new URL('../',import.meta.url));
if(process.argv.includes('--snapshot')){
 const users=normalizeUsersBackup(JSON.parse(readFileSync(project+'site-data/users.json','utf8')));
 const event=JSON.parse(readFileSync(project+'site-data/event.json','utf8'));
 if(event.eventId!==users.eventId||event.format!=='chekhov-slay-event'||event.version!==1||event.nominations?.length!==8||JSON.stringify(event.points)!==JSON.stringify(RANK_POINTS)||users.users.filter(p=>p.role==='participant').length!==8||event.catalogHash!==catalogFingerprint(users.eventId,users.users.filter(p=>p.role==='participant'),event.nominations,RANK_POINTS))throw new Error('Некорректный снимок пользователей и номинаций.');
 const output=project+'.cache/offline-public/';mkdirSync(output+'offline',{recursive:true});
 for(const name of ['audio','fonts','.nojekyll'])if(existsSync(project+'public/'+name))cpSync(project+'public/'+name,output+name,{recursive:true});
 writeFileSync(output+'users.json',JSON.stringify(users));writeFileSync(output+'offline/event.json',JSON.stringify(event));
 const votes=project+'site-data/votes/';
 const names=readdirSync(votes).filter(name=>name.toLowerCase().endsWith('.json')).sort();
 if(names.length!==13)throw new Error('Для публикации нужны 13 файлов голосов в site-data/votes.');
 const {normalizeVoteFile}=await import('../shared/vote-file.js');
 const {accountProof}=await import('../shared/users-backup.js');
 const manifest={...event,participants:users.users.filter(p=>p.role==='participant'),voters:users.users.filter(p=>p.role==='participant'||p.role==='voter')};
 const ids=names.map(name=>{
  const file=normalizeVoteFile(JSON.parse(readFileSync(votes+name,'utf8')),manifest);
  const user=users.users.find(person=>person.id===file.voter.id);
  if(file.version!==2||file.identityProof!==accountProof(event.eventId,user.passwordHash))throw new Error('Некорректный файл голосов: '+name);
  return file.voter.id;
 });
 if(new Set(ids).size!==13)throw new Error('Файлы голосов должны принадлежать 13 разным людям.');
 mkdirSync(output+'offline/votes',{recursive:true});
 for(const name of names)cpSync(votes+name,output+'offline/votes/'+name);
 writeFileSync(output+'offline/votes/index.json',JSON.stringify(names));
 console.log('Статическая сборка: '+users.users.length+' аккаунтов из site-data, без локальной БД.');
}else{
 const {db,dataDir}=await import('../server/db.js');
 const {prepareOfflineSite}=await import('../server/offline-votes.js');
 try{const result=prepareOfflineSite(db,dataDir);console.log('Подготовлен users.json: '+result.users+' аккаунтов без голосов. Вход — по логину и паролю.');}finally{db.close();}
}
