import {scryptAsync} from '@noble/hashes/scrypt.js';
import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
const encode=value=>new TextEncoder().encode(value);
export const passwordHashPattern=/^[a-f0-9]{32}:[a-f0-9]{128}$/;
export function fingerprint(value){return bytesToHex(sha256(encode(value)));}
export function accountProof(eventId,passwordHash){return fingerprint('chekhov-slay:'+eventId+':'+passwordHash);}
export async function verifyBrowserPassword(password,passwordHash){
 if(typeof password!=='string'||password.length>128||!passwordHashPattern.test(passwordHash||''))return false;
 const [salt,expected]=passwordHash.split(':');
 const derived=bytesToHex(await scryptAsync(encode(password),encode(salt),{N:16384,r:8,p:1,dkLen:64,maxmem:33554432}));
 let difference=derived.length^expected.length;
 for(let index=0;index<expected.length;index++)difference|=derived.charCodeAt(index)^expected.charCodeAt(index);
 return difference===0;
}
export async function hashBrowserPassword(password){
 if(typeof password!=='string'||password.length<8||password.length>128)throw new Error('Пароль должен содержать 8–128 символов.');
 const salt=bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
 return salt+':'+bytesToHex(await scryptAsync(encode(password),encode(salt),{N:16384,r:8,p:1,dkLen:64,maxmem:33554432}));
}
export function normalizeUsersBackup(value){
 if(!value||value.format!=='chekhov-slay-users'||value.version!==1||typeof value.eventId!=='string'||!value.eventId||value.eventId.length>100||!Array.isArray(value.users)||!value.users.length||value.users.length>500)throw new Error('Выбери JSON-бэкап пользователей Чехов SLAY.');
 const users=value.users.map(person=>{
  if(!Number.isSafeInteger(person?.id)||person.id<1||typeof person.login!=='string'||!/^[a-zA-Z0-9_-]{2,32}$/.test(person.login)||typeof person.name!=='string'||!person.name.trim()||person.name.trim().length>60||!['root','participant','voter'].includes(person.role)||!passwordHashPattern.test(person.passwordHash||''))throw new Error('Некорректный аккаунт в бэкапе.');
  const avatar=person.avatar||null;
  if(avatar!==null&&(typeof avatar!=='string'||avatar.length>4300000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar)))throw new Error('Некорректная аватарка в бэкапе.');
  return {id:person.id,login:person.login,name:person.name.trim(),role:person.role,passwordHash:person.passwordHash,avatar};
 });
 if(new Set(users.map(person=>person.id)).size!==users.length||new Set(users.map(person=>person.login.toLowerCase())).size!==users.length)throw new Error('В бэкапе повторяются ID или логины.');
 if(users.filter(person=>person.role==='root').length!==1||users.filter(person=>person.role==='participant').length>8)throw new Error('Нужен один организатор и не больше восьми номинантов.');
 return {format:'chekhov-slay-users',version:1,eventId:value.eventId,users};
}
export function catalogFingerprint(eventId,participants,nominations,points){
 return fingerprint(JSON.stringify({eventId,people:[...participants].sort((a,b)=>a.id-b.id).map(p=>p.id),nominations:[...nominations].sort((a,b)=>a.id-b.id).map(n=>[n.id,n.title]),points}));
}
