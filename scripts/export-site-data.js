import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {db,dataDir,setting} from '../server/db.js';
import {exportUsersBackup} from '../server/users-backup.js';
import {getOfflineEvent} from '../server/offline-votes.js';
try{
 const users=exportUsersBackup(db,dataDir),{manifest}=getOfflineEvent(db);
 const event={format:manifest.format,version:manifest.version,eventId:manifest.eventId,catalogHash:manifest.catalogHash,points:manifest.points,seed:setting('seed'),nominations:manifest.nominations};
 const directory=fileURLToPath(new URL('../site-data/',import.meta.url));mkdirSync(directory,{recursive:true});
 writeFileSync(directory+'users.json',JSON.stringify(users,null,2));
 writeFileSync(directory+'event.json',JSON.stringify(event,null,2));
 console.log('Сохранено аккаунтов: '+users.users.length+'. Номинантов: '+users.users.filter(p=>p.role==='participant').length+'. Только голосуют: '+users.users.filter(p=>p.role==='voter').length+'. Голоса и сессии не экспортируются.');
}finally{db.close();}
