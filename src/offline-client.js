import {browserAdminApi,browserAdminClosed} from './browser-admin.js';
import {RANK_POINTS,canVote} from '../shared/voting-rules.js';
import {COMMENT_LIMIT} from '../shared/ballot-comments.js';
import {createVoteFile,validateRanking} from '../shared/vote-file.js';
import {normalizeUsersBackup,verifyBrowserPassword,hashBrowserPassword,accountProof,catalogFingerprint,fingerprint} from '../shared/users-backup.js';
export const OFFLINE_MODE=import.meta.env.VITE_OFFLINE==='true';
let eventPromise,basePromise;
const assetBase=()=>new URL(import.meta.env.BASE_URL||'./',window.location.href);
const usersKey=event=>'awards-users:'+event.eventId;
const sessionKey=event=>'awards-offline-session:'+event.eventId;
const ballotKey=(event,userId,nominationId)=>'awards-offline-ballot:'+event.eventId+':'+userId+':'+nominationId;
function persist(key,value){try{localStorage.setItem(key,value);}catch{throw new Error('Браузер не смог сохранить данные. Разреши хранение данных сайта.');}}
const publicUser=person=>({id:person.id,login:person.login,name:person.name,role:person.role,avatar:person.avatar});
async function loadBase(){
 if(!basePromise)basePromise=(async()=>{
  const response=await fetch(new URL('offline/event.json',assetBase()));
  if(!response.ok)throw new Error('Не удалось загрузить номинации.');
  const event=await response.json();
  if(event.format!=='chekhov-slay-event'||event.version!==1||event.nominations?.length!==8||JSON.stringify(event.points)!==JSON.stringify(RANK_POINTS))throw new Error('Некорректная конфигурация голосования.');
  return event;
 })().catch(error=>{basePromise=null;throw error;});
 return basePromise;
}
function hydrate(event,backup){
 const users=backup?normalizeUsersBackup(backup).users:[];
 if(backup&&backup.eventId!==event.eventId)throw new Error('Бэкап относится к другому голосованию. Используй файл для этого сайта.');
 const participants=users.filter(person=>person.role==='participant').map(publicUser);
 return {...event,users,participants,voters:users.filter(canVote).map(publicUser),catalogHash:catalogFingerprint(event.eventId,participants,event.nominations,RANK_POINTS)};
}
async function loadEvent(){
 if(!eventPromise)eventPromise=(async()=>{
  const base=await loadBase(),stored=localStorage.getItem(usersKey(base));
  let backup=stored?JSON.parse(stored):null;
  if(!backup){const response=await fetch(new URL('users.json',assetBase()));if(response.ok)try{backup=await response.json();}catch{}}
  return hydrate(base,backup);
 })().catch(error=>{eventPromise=null;throw error;});
 return eventPromise;
}
function storeSession(event,user){window.sessionStorage.setItem(sessionKey(event),JSON.stringify({id:user.id,verifier:fingerprint(user.passwordHash)}));}
async function publishedVotes(){
 const indexResponse=await fetch(new URL('offline/votes/index.json',assetBase()),{cache:'no-store'});
 if(!indexResponse.ok)throw new Error('Не удалось загрузить список файлов голосов.');
 const names=await indexResponse.json();
 if(!Array.isArray(names)||names.length!==13||names.some(name=>typeof name!=='string'||!/^[^/\\]+\.json$/i.test(name)))throw new Error('На сайте должен быть комплект из 13 файлов голосов.');
 return Promise.all(names.map(async name=>{
  const response=await fetch(new URL('offline/votes/'+encodeURIComponent(name),assetBase()),{cache:'no-store'});
  if(!response.ok)throw new Error('Не удалось загрузить файл голосов: '+name);
  return response.json();
 }));
}
function session(event){
 let value;try{value=JSON.parse(window.sessionStorage.getItem(sessionKey(event))||'null');}catch{}
 const user=event.users.find(person=>person.id===value?.id&&fingerprint(person.passwordHash)===value.verifier);
 if(!user)throw new Error('Сначала войди в аккаунт.');
 return user;
}
function readBallots(event,userId){
 return event.nominations.flatMap(nomination=>{
  const raw=localStorage.getItem(ballotKey(event,userId,nomination.id));if(!raw)return [];
  let value;try{value=JSON.parse(raw);}catch{throw new Error('Не удалось прочитать сохранённый голос.');}
  const ranking=validateRanking(value.ranking,userId,event.participants);
  if(typeof value.comment!=='string'||value.comment.length>COMMENT_LIMIT)throw new Error('Некорректный сохранённый комментарий.');
  return [{voterId:userId,nominationId:nomination.id,ranking,comment:value.comment,updatedAt:value.updatedAt}];
 });
}
async function saveUsers(event,users){
 const backup=normalizeUsersBackup({format:'chekhov-slay-users',version:1,eventId:event.eventId,users});
 persist(usersKey(event),JSON.stringify(backup));
 const hydrated=hydrate(await loadBase(),backup);eventPromise=Promise.resolve(hydrated);return hydrated;
}
export async function importBrowserUsers(value){
 const base=await loadBase(),backup=normalizeUsersBackup(value);
 if(backup.eventId!==base.eventId)throw new Error('Бэкап относится к другому голосованию.');
 await saveUsers(base,backup.users);
 window.sessionStorage.removeItem(sessionKey(base));
 return {users:backup.users.length};
}
export async function offlineApi(path,options={}){
 const event=await loadEvent(),body=options.body?JSON.parse(options.body):{};
 if(path==='/login'){
  if(!event.users.length)throw new Error('Сначала загрузи JSON пользователей.');
  const user=event.users.find(person=>person.login.toLowerCase()===String(body.login||'').trim().toLowerCase());
  if(!user||!await verifyBrowserPassword(body.password,user.passwordHash))throw new Error('Неверный логин или пароль.');
  storeSession(event,user);return publicUser(user);
 }
 if(path==='/logout'){window.sessionStorage.removeItem(sessionKey(event));return {ok:true};}
 const user=session(event),publicAccount=publicUser(user);
 if(path==='/me')return publicAccount;
 if(path==='/state')return {user:publicAccount,participants:event.participants,voters:event.voters,users:user.role==='root'?event.users.map(publicUser):undefined,nominations:event.nominations,closed:user.role==='root'?browserAdminClosed(event):false,seed:'',music:null,eventId:event.eventId,ballots:canVote(user)?readBallots(event,user.id):[]};
 if(path==='/export'){
  if(!canVote(user))throw new Error('Организатор не участвует в голосовании.');
  return createVoteFile(event,user.id,readBallots(event,user.id),{identityProof:accountProof(event.eventId,user.passwordHash)});
 }
 if(path.startsWith('/admin/')){
  if(user.role!=='root')throw new Error('Доступ только организатору.');
  if(path==='/admin/users-backup')return {...normalizeUsersBackup({format:'chekhov-slay-users',version:1,eventId:event.eventId,users:event.users}),exportedAt:new Date().toISOString()};
  if(path==='/admin/participants'&&options.method==='POST'){
   const role=body.role||'participant',login=String(body.login||'').trim(),name=String(body.name||'').trim();
   if(!['participant','voter'].includes(role)||!/^[a-zA-Z0-9_-]{2,32}$/.test(login)||!name||name.length>60)throw new Error('Проверь имя, логин и тип пользователя.');
   if(role==='participant'&&event.participants.length>=8)throw new Error('Уже добавлены восемь номинантов.');
   if(event.users.some(person=>person.login.toLowerCase()===login.toLowerCase()))throw new Error('Логин уже занят.');
   const created={id:Math.max(...event.users.map(person=>person.id))+1,login,name,role,passwordHash:await hashBrowserPassword(body.password),avatar:null};
   await saveUsers(event,[...event.users,created]);return publicUser(created);
  }
  if(path==='/admin/ceremony/start')return browserAdminApi(event,path,{...options,files:await publishedVotes()});
  return browserAdminApi(event,path,options);
 }
 const match=path.match(/^\/ballots\/(\d+)$/);
 if(match&&options.method==='PUT'){
  if(!canVote(user))throw new Error('Организатор не участвует в голосовании.');
  const nominationId=Number(match[1]);
  if(!event.nominations.some(n=>n.id===nominationId))throw new Error('Номинация не найдена.');
  if(event.participants.length!==8)throw new Error('Организатор должен добавить восемь номинантов.');
  const key=ballotKey(event,user.id,nominationId);
  if(localStorage.getItem(key))throw new Error('Голос уже учтён. Изменить его нельзя.');
  const ranking=validateRanking(body.ranking,user.id,event.participants),comment=body.comment??'';
  if(typeof comment!=='string'||comment.length>COMMENT_LIMIT)throw new Error('Комментарий — до '+COMMENT_LIMIT+' символов.');
  persist(key,JSON.stringify({ranking,comment:comment.trim(),updatedAt:new Date().toISOString()}));return {ok:true};
 }
 throw new Error('Действие недоступно.');
}
export function currentVoteId(){const route=OFFLINE_MODE?window.location.hash.slice(1):window.location.pathname;return Number(route.match(/^\/vote\/(\d+)\/?$/)?.[1])||null;}
