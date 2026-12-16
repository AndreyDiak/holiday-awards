import {RANK_LIMIT,RANK_POINTS,canVote} from './voting-rules.js';
import {COMMENT_LIMIT} from './ballot-comments.js';
export function validateRanking(ranking,voterId,participants){
 if(!Array.isArray(ranking)||ranking.length!==RANK_LIMIT||new Set(ranking.map(row=>row?.userId)).size!==RANK_LIMIT||ranking.some(row=>!Number.isInteger(row?.userId)||row.userId===voterId||!participants.some(person=>person.id===row.userId)))throw new Error('Нужны три разных участника, кроме себя.');
 return ranking.map(row=>({userId:row.userId}));
}
export function normalizeVoteFile(file,event){
 if(!file||file.format!=='chekhov-slay-votes'||![1,2].includes(file.version))throw new Error('Это не файл голосования Чехов SLAY.');
 if(file.eventId!==event.eventId||file.catalogHash!==event.catalogHash)throw new Error('Файл относится к другому голосованию или составу.');
 if(JSON.stringify(file.points)!==JSON.stringify(RANK_POINTS))throw new Error('В файле другая система баллов.');
 const voter=(event.voters||event.participants).find(person=>person.id===file.voter?.id);
 if(!voter||typeof (file.version===2?file.identityProof:file.invitation)!=='string'||!/^[a-f0-9]{64}$/.test(file.version===2?file.identityProof:file.invitation))throw new Error('Не удалось определить участника файла.');
 if(!Array.isArray(file.ballots)||file.ballots.length!==8||new Set(file.ballots.map(ballot=>ballot?.nominationId)).size!==8)throw new Error('В файле должны быть все восемь номинаций.');
 const ballots=file.ballots.map(ballot=>{
  if(!event.nominations.some(n=>n.id===ballot?.nominationId))throw new Error('Неизвестная номинация в файле.');
  if(typeof ballot.comment!=='string'||ballot.comment.length>COMMENT_LIMIT)throw new Error('Некорректный комментарий в файле.');
  return {nominationId:ballot.nominationId,ranking:validateRanking(ballot.ranking,voter.id,event.participants),comment:ballot.comment.trim()};
 }).sort((a,b)=>a.nominationId-b.nominationId);
 return {format:'chekhov-slay-votes',version:file.version,eventId:event.eventId,catalogHash:event.catalogHash,points:[...RANK_POINTS],voter:{id:voter.id,name:voter.name},...(file.version===2?{identityProof:file.identityProof}:{invitation:file.invitation}),ballots};
}
export function createVoteFile(event,voterId,ballots,invitation){
 const credentials=typeof invitation==='object';
 const file=normalizeVoteFile({format:'chekhov-slay-votes',version:credentials?2:1,eventId:event.eventId,catalogHash:event.catalogHash,points:[...RANK_POINTS],voter:{id:voterId},...(credentials?{identityProof:invitation.identityProof}:{invitation}),ballots},event);
 return {...file,exportedAt:new Date().toISOString()};
}
export function allVotesComplete(state){
 return canVote(state.user)&&state.nominations.length===8&&state.nominations.every(n=>state.ballots.some(ballot=>ballot.nominationId===n.id));
}
