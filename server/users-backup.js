import {readFileSync} from 'node:fs';
import {join,basename,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {normalizeUsersBackup} from '../shared/users-backup.js';
const project=fileURLToPath(new URL('../',import.meta.url));
export function exportUsersBackup(db,dataDir){
 let identity;
 try{identity=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='offline_event'").get()?.value||'null');}catch{}
 if(!identity){identity={eventId:randomUUID(),invitations:{}};db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('offline_event',?)").run(JSON.stringify(identity));}
 const users=db.prepare('SELECT id,login,name,role,password_hash,avatar FROM users ORDER BY id').all().map(row=>{
  let avatar=row.avatar;
  if(avatar){
   const filename=decodeURIComponent(avatar.split('/').pop()),extension=extname(filename).toLowerCase();
   if(filename!==basename(filename)||!['.jpg','.jpeg','.png','.webp'].includes(extension))throw new Error('Не удалось перенести аватарку.');
   const path=avatar.startsWith('/media/avatars/')?join(project,'images','avatars',filename):avatar.startsWith('/media/')?join(dataDir,'media',filename):null;
   if(!path)throw new Error('Не удалось перенести аватарку.');
   const bytes=readFileSync(path);if(bytes.length>3*1024*1024)throw new Error('Аватарка слишком большая для бэкапа.');
   avatar='data:image/'+(extension==='.png'?'png':extension==='.webp'?'webp':'jpeg')+';base64,'+bytes.toString('base64');
  }
  return {id:row.id,login:row.login,name:row.name,role:row.role,passwordHash:row.password_hash,avatar};
 });
 return {...normalizeUsersBackup({format:'chekhov-slay-users',version:1,eventId:identity.eventId,users}),exportedAt:new Date().toISOString()};
}
