import {randomBytes,randomInt} from 'node:crypto';
import {RANK_LIMIT,canVote} from '../shared/voting-rules.js';
import {assignAwards} from './assignment.js';

// A rehearsal is calculated entirely in memory. It never writes to the event database.
export function generateRehearsal(nominations,participants,users,draw=randomInt){
 if(nominations.length!==8||participants.length!==8)throw new Error('Для репетиции нужны восемь номинаций и восемь номинантов.');
 const electorate=users.filter(canVote);
 const ballots=electorate.flatMap(voter=>nominations.map(nomination=>{
  const pool=participants.filter(person=>person.id!==voter.id);
  for(let i=pool.length-1;i>0;i--){const j=draw(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  return {voterId:voter.id,nominationId:nomination.id,ranking:pool.slice(0,RANK_LIMIT).map(person=>({userId:person.id})),comment:''};
 }));
 return {
  ballots,expectedBallots:electorate.length*nominations.length,voterCount:electorate.length,
  progress:electorate.map(person=>({userId:person.id,completed:nominations.length})),
  result:assignAwards(nominations,participants,ballots,randomBytes(24).toString('hex')),
  provisional:true,simulation:true,complete:true,
 };
}
