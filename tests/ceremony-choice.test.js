import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {assignAwards} from '../shared/assignment.js';
import {applyCeremonyChoice} from '../shared/ceremony-choice.js';

test('approved ceremony assigns the chosen eight distinct winners using published votes',()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const event=JSON.parse(readFileSync(join(root,'site-data/event.json'),'utf8'));
 const people=JSON.parse(readFileSync(join(root,'site-data/users.json'),'utf8')).users.filter(user=>user.role==='participant').sort((a,b)=>a.id-b.id);
 const files=readdirSync(join(root,'site-data/votes')).map(name=>JSON.parse(readFileSync(join(root,'site-data/votes',name),'utf8')));
 const ballots=files.flatMap(file=>file.ballots.map(ballot=>({...ballot,voterId:file.voter.id})));
 const nominations=[...event.nominations].sort((a,b)=>a.id-b.id);
 const calculated=assignAwards(nominations,people,ballots,event.seed);
 const approved=applyCeremonyChoice(calculated,event);
 assert.deepEqual(approved.awards.map(award=>award.userId),[6,2,3,7,5,9,8,4]);
 assert.equal(approved.totalScore,202);
 assert.equal(new Set(approved.awards.map(award=>award.userId)).size,8);
 assert.equal(approved.awards.reduce((sum,award)=>sum+award.score,0),approved.totalScore);
 assert.equal(applyCeremonyChoice(calculated,{...event,eventId:'other'}),calculated);
});
