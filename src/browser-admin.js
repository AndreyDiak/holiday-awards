import {assignAwards} from '../shared/assignment.js';
import {applyCeremonyChoice} from '../shared/ceremony-choice.js';
import {normalizeVoteFile} from '../shared/vote-file.js';
import {accountProof,fingerprint} from '../shared/users-backup.js';
import {RANK_LIMIT} from '../shared/voting-rules.js';
import {REQUIRED_VOTE_FILES} from '../shared/ceremony-rules.js';

const storageKey=event=>'awards-browser-admin:'+event.eventId;
function normalizeFile(event,input){
 const file=normalizeVoteFile(input,event);
 if(file.version!==2)throw new Error('Для этой панели нужен файл, скачанный с сайта GitHub Pages.');
 const user=event.users.find(person=>person.id===file.voter.id);
 if(file.identityProof!==accountProof(event.eventId,user.passwordHash))throw new Error('Данные файла не соответствуют участнику '+file.voter.name+'.');
 return file;
}
function readRecord(event){
 const raw=localStorage.getItem(storageKey(event));
 if(!raw)return {version:1,eventId:event.eventId,files:[],closed:false};
 let record;try{record=JSON.parse(raw);}catch{throw new Error('Не удалось прочитать загруженные голоса.');}
 if(record.version!==1||record.eventId!==event.eventId||!Array.isArray(record.files)||typeof record.closed!=='boolean')throw new Error('Некорректное хранилище голосов.');
 const files=record.files.map(file=>normalizeFile(event,file));
 if(new Set(files.map(file=>file.voter.id)).size!==files.length)throw new Error('В хранилище повторяются голосующие.');
 return {...record,files};
}
function saveRecord(event,record){
 try{localStorage.setItem(storageKey(event),JSON.stringify(record));}catch{throw new Error('Не удалось сохранить файлы в браузере. Разреши хранение данных сайта.');}
}
function readiness(event,record){
 const importedFiles=record.files.length;
 return {requiredFiles:REQUIRED_VOTE_FILES,importedFiles,voterCount:event.voters.length,publishedMode:true,ready:event.voters.length===REQUIRED_VOTE_FILES&&importedFiles===REQUIRED_VOTE_FILES&&event.participants.length===8&&event.nominations.length===8};
}
function ballotsFrom(files){return files.flatMap(file=>file.ballots.map(ballot=>({...ballot,voterId:file.voter.id})));}
const tieSeed=event=>event.seed||fingerprint('chekhov-slay:assignment:'+event.eventId);
function summarize(event,record){
 const ballots=ballotsFrom(record.files),status=readiness(event,record);
 return {ballots,expectedBallots:event.voters.length*event.nominations.length,voterCount:event.voters.length,progress:event.voters.map(person=>({userId:person.id,completed:record.files.some(file=>file.voter.id===person.id)?8:0})),result:event.participants.length===8?(record.closed?applyCeremonyChoice(assignAwards(event.nominations,event.participants,ballots,tieSeed(event)),event):assignAwards(event.nominations,event.participants,ballots,tieSeed(event))):null,provisional:!record.closed,complete:status.ready};
}
function randomIndex(maximum){
 const range=0x100000000,limit=range-range%maximum,buffer=new Uint32Array(1);let value;
 do{crypto.getRandomValues(buffer);value=buffer[0];}while(value>=limit);
 return value%maximum;
}
function rehearsal(event){
 if(event.nominations.length!==8||event.participants.length!==8)throw new Error('Для репетиции нужны восемь номинаций и восемь номинантов.');
 const ballots=event.voters.flatMap(voter=>event.nominations.map(nomination=>{
  const pool=event.participants.filter(person=>person.id!==voter.id);
  for(let i=pool.length-1;i>0;i--){const j=randomIndex(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  return {voterId:voter.id,nominationId:nomination.id,ranking:pool.slice(0,RANK_LIMIT).map(person=>({userId:person.id})),comment:''};
 }));
 const seed=Array.from(crypto.getRandomValues(new Uint8Array(24)),byte=>byte.toString(16).padStart(2,'0')).join('');
 return {ballots,expectedBallots:event.voters.length*8,voterCount:event.voters.length,progress:event.voters.map(person=>({userId:person.id,completed:8})),result:assignAwards(event.nominations,event.participants,ballots,seed),provisional:true,simulation:true,complete:true};
}
export function browserAdminClosed(event){return readRecord(event).closed;}
export function browserAdminApi(event,path,options={}){
 if(path==='/admin/rehearsal')return rehearsal(event);
 const record=readRecord(event);
 if(path==='/admin/ceremony-status')return readiness(event,record);
 if(path==='/admin/results')return summarize(event,record);
 if(path==='/admin/ceremony/start'){
  const files=(options.files||[]).map(file=>normalizeFile(event,file));
  if(files.length!==REQUIRED_VOTE_FILES||new Set(files.map(file=>file.voter.id)).size!==REQUIRED_VOTE_FILES||event.voters.length!==REQUIRED_VOTE_FILES||event.participants.length!==8||event.nominations.length!==8)throw new Error('Для награждения нужны полные файлы от всех 13 голосующих.');
  saveRecord(event,{...record,files,closed:true});return {ok:true};
 }
 if(path==='/admin/import-votes'){
  const files=(options.body?JSON.parse(options.body):{}).files;
  if(!Array.isArray(files)||!files.length||files.length>16)throw new Error('Выбери от одного до шестнадцати файлов.');
  const incoming=files.map(file=>normalizeFile(event,file)),merged=new Map(record.files.map(file=>[file.voter.id,file]));
  let added=0,unchanged=0;
  for(const file of incoming){
   const existing=merged.get(file.voter.id);
   if(existing){if(JSON.stringify(existing.ballots)!==JSON.stringify(file.ballots))throw new Error('У '+file.voter.name+' уже есть другой голос. Импорт отменён.');unchanged+=file.ballots.length;continue;}
   if(record.closed)throw new Error('Итоги уже зафиксированы.');
   merged.set(file.voter.id,file);added+=file.ballots.length;
  }
  saveRecord(event,{...record,files:[...merged.values()]});
  return {added,unchanged,participants:new Set(incoming.map(file=>file.voter.id)).size};
 }
 throw new Error('Действие недоступно.');
}
