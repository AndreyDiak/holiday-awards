import test from 'node:test';
import assert from 'node:assert/strict';
import { assignAwards } from '../server/assignment.js';
const people=Array.from({length:8},(_,id)=>({id:id+1}));
const ns=people.map(p=>({id:p.id}));
test('maximizes total score while giving each person exactly one award',()=>{
 const ballots=ns.flatMap(n=>people.map(v=>({
  voterId:v.id,nominationId:n.id,
  ranking:[...people.slice(n.id-1),...people.slice(0,n.id-1)].filter(p=>p.id!==v.id).slice(0,3).map(p=>({userId:p.id,comment:''})),
 })));
 const result=assignAwards(ns,people,ballots,'test-seed');
 assert.equal(result.totalScore,280);
 assert.deepEqual(result.awards.map(a=>a.userId),people.map(p=>p.id));
 assert.equal(new Set(result.awards.map(a=>a.userId)).size,8);
 assert.equal(result.lotteryUsed,false);
});
test('fully tied assignments use a fixed, reproducible lottery',()=>{
 const first=assignAwards(ns,people,[],'fixed-before-voting');
 const second=assignAwards(ns,people,[],'fixed-before-voting');
 assert.deepEqual(first,second);
 assert.equal(first.equalAssignments,40320);
 assert.equal(first.lotteryUsed,true);
 assert.equal(new Set(first.awards.map(a=>a.userId)).size,8);
});
test('assignment can give an award to a nonleader to improve the total',()=>{
 const firstRanks=[1,2,3,4,5,6,7,8];
 const secondRanks=[1,3,4,5,6,7,8,2];
 const ballots=ns.flatMap(n=>people.map(v=>({
  nominationId:n.id,voterId:v.id,ranking:(n.id===1?firstRanks:n.id===2?secondRanks:[n.id,...firstRanks.filter(id=>id!==n.id)]).filter(userId=>userId!==v.id).slice(0,3).map(userId=>({userId,comment:''})),
 })));
 const result=assignAwards(ns,people,ballots,'global-optimum');
 assert.equal(result.awards[0].userId,2);
 assert.equal(result.awards[1].userId,1);
});
test('equal totals prefer more first places before using a lottery',()=>{
 const rows=[[1,[1,2,3]],[1,[3,2,4]],[1,[4,3,2]],[3,[3,5,6]],[4,[4,7,8]]];
 const result=assignAwards(ns,people,rows.map(([nominationId,ids])=>({nominationId,ranking:ids.map(userId=>({userId}))})),'places-before-lottery');
 assert.equal(result.awards[0].userId,1);
 assert.equal(result.awards[0].score,5);
 assert.equal(result.awards[0].places[0],1);
});

test('own votes never add points; seven eligible voters give at most 35 points',()=>{
 const legacy=people.map(v=>({voterId:v.id,nominationId:1,ranking:people.map(p=>({userId:p.id}))}));
 const result=assignAwards(ns,people,legacy,'self-excluded');
 const leading=result.matrix[0].candidates.find(p=>p.userId===1);
 assert.equal(leading.score,35);
 assert.equal(leading.places.length,3);
 assert.equal(leading.places[0],7);
 const ownOnly=assignAwards(ns,people,[{voterId:1,nominationId:1,ranking:[{userId:1}]}],'self-only');
 assert.equal(ownOnly.matrix[0].candidates[0].score,0);
});

test('unranked participants receive zero points without losing award eligibility',()=>{
 const result=assignAwards(ns,people,[{voterId:8,nominationId:1,ranking:[1,2,3,4,5].map(userId=>({userId}))}],'top-three');
 assert.deepEqual(result.matrix[0].candidates.map(p=>p.score),[5,2,1,0,0,0,0,0]);
 assert.equal(result.awards.length,8);
 assert.equal(new Set(result.awards.map(a=>a.userId)).size,8);
});
