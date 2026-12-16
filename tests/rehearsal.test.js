import test from 'node:test';
import assert from 'node:assert/strict';
import {generateRehearsal} from '../server/rehearsal.js';

test('rehearsal simulates eight votes for every eligible user, without self-votes or voter-only nominees',()=>{
 const nominations=Array.from({length:8},(_,i)=>({id:i+1}));
 const participants=Array.from({length:8},(_,i)=>({id:i+10,role:'participant'}));
 const users=[...participants,{id:99,role:'voter'},{id:100,role:'root'}];
 const before=JSON.stringify({nominations,participants,users});
 // An identity shuffle makes it possible to assert that guests can select every candidate.
 const result=generateRehearsal(nominations,participants,users,maximum=>maximum-1);
 assert.equal(result.simulation,true);assert.equal(result.provisional,true);
 assert.equal(result.ballots.length,72);assert.equal(result.expectedBallots,72);assert.equal(result.voterCount,9);
 assert.ok(result.progress.every(p=>p.completed===8));
 for(const user of users.filter(u=>u.role!=='root')){
  const ballots=result.ballots.filter(b=>b.voterId===user.id);
  assert.equal(ballots.length,8);assert.equal(new Set(ballots.map(b=>b.nominationId)).size,8);
  for(const ballot of ballots){assert.equal(ballot.ranking.length,3);assert.equal(new Set(ballot.ranking.map(r=>r.userId)).size,3);assert.ok(ballot.ranking.every(r=>participants.some(p=>p.id===r.userId)&&r.userId!==user.id));}
 }
 assert.equal(new Set(result.result.awards.map(a=>a.userId)).size,8);
 assert.ok(result.result.awards.every(a=>participants.some(p=>p.id===a.userId)));
 // Every ballot contributes 5+2+1 points, including guest ballots.
 assert.equal(result.result.matrix.flatMap(row=>row.candidates).reduce((sum,c)=>sum+c.score,0),72*8);
 assert.equal(JSON.stringify({nominations,participants,users}),before);
 const guest=result.ballots.find(b=>b.voterId===99);
 assert.deepEqual(guest.ranking.map(r=>r.userId),[10,11,12]);
 for(const person of participants){
  const reordered=[person,...participants.filter(p=>p!==person)];
  const sample=generateRehearsal(nominations,reordered,[{id:99,role:'voter'}],maximum=>maximum-1);
  assert.equal(sample.ballots[0].ranking[0].userId,person.id);
 }
 assert.throws(()=>generateRehearsal(nominations,participants.slice(1),users),/восемь/);
});
