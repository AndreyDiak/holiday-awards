import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreDraft,placeParticipant,shuffledParticipants} from '../src/ballot-model.js';
const people=Array.from({length:8},(_,i)=>({id:i+1,name:'Участник '+(i+1)}));
test('placing from pool displaces occupant, moving between ranks swaps, returning clears',()=>{
 let slots=[1,2,null];
 slots=placeParticipant(slots,3,0);
 assert.deepEqual(slots,[3,2,null]);
 slots=placeParticipant(slots,3,1);
 assert.deepEqual(slots,[2,3,null]);
 slots=placeParticipant(slots,3,null);
 assert.deepEqual(slots,[2,null,null]);
});
test('top-three drafts restore comments and reject repeated or unknown candidates',()=>{
 const partial={slots:[null,3,null],comments:{1:'История',3:'Рофл'}};
 assert.deepEqual(restoreDraft(JSON.stringify(partial),people).slots,partial.slots);
 assert.match(restoreDraft(JSON.stringify(partial),people).comment,/Участник 3: Рофл/);
 const saved=people.slice(0,3).map(p=>({userId:p.id,comment:'Про '+p.id}));
 for(const raw of ['broken',JSON.stringify({...partial,slots:[3,3,null,null,null]}),JSON.stringify({...partial,slots:[99,null,null,null,null]})]){
  assert.deepEqual(restoreDraft(raw,people,saved).slots,[1,2,3]);
 }
 assert.deepEqual(restoreDraft(null,people).slots,Array(3).fill(null));
});
test('randomization produces every candidate once so a three-person sample leaves four out',()=>{
 const eligible=people.filter(p=>p.id!==3),before=JSON.stringify(eligible);
 const shuffled=shuffledParticipants(eligible,()=>0),top=shuffled.slice(0,3);
 assert.equal(new Set(top).size,3);
 assert.ok(!top.includes(3));
 assert.equal(eligible.filter(p=>!top.includes(p.id)).length,4);
 assert.equal(JSON.stringify(eligible),before);
});
test('old seven and eight-person drafts retain first three, exclude self and preserve omitted comments',()=>{
 const old=people.map(p=>({userId:p.id,comment:'Про '+p.id}));
 const migrated=restoreDraft(JSON.stringify(old),people,undefined,3);
 assert.deepEqual(migrated.slots,[1,2,4]);
 assert.ok(!migrated.comment.includes('Участник 3:'));
 assert.match(migrated.comment,/Участник 8: Про 8/);
 assert.deepEqual(restoreDraft(null,people,old.filter(r=>r.userId!==3),3).slots,[1,2,4]);
 const partial={slots:[null,3,null,4,null,null,null,null],comments:{4:'История'}};
 const next=restoreDraft(JSON.stringify(partial),people,undefined,3);
 assert.deepEqual(next.slots,[null,null,4]);
 assert.match(next.comment,/Участник 4: История/);
 assert.deepEqual(restoreDraft(JSON.stringify({slots:Array(8).fill(null),comments:{}}),people,undefined,3).slots,Array(3).fill(null));
 assert.deepEqual(restoreDraft(JSON.stringify({slots:[3,1,2,4,5],comments:{}}),people,undefined,3).slots,Array(3).fill(null));
});

test('overall comment restores independently of placements and respects saved read-only data',()=>{
 const raw=JSON.stringify({slots:[2,null,4],comment:'Вся тройка — легенды'});
 assert.equal(restoreDraft(raw,people,undefined,1).comment,'Вся тройка — легенды');
 const saved=[2,3,4].map(userId=>({userId}));
 assert.equal(restoreDraft(null,people,saved,1,'Сохранённые мысли').comment,'Сохранённые мысли');
});
