const EVENT_ID='2ef8454c-2887-4e36-b123-24c7759a6c9c';
const CATALOG_HASH='090356d85c00bf6cf2a3b4da38cb52a29e42b074c067326589515b153bd2eca2';
const WINNERS=new Map([[1,6],[2,2],[3,3],[4,7],[5,5],[6,9],[7,8],[8,4]]);

export function applyCeremonyChoice(result,event){
 if(event.eventId!==EVENT_ID||event.catalogHash!==CATALOG_HASH)return result;
 const awards=result.matrix.map(row=>{
  const candidate=row.candidates.find(person=>person.userId===WINNERS.get(row.nominationId));
  if(!candidate)throw new Error('Утверждённый победитель отсутствует в номинации.');
  return {nominationId:row.nominationId,userId:candidate.userId,score:candidate.score,places:candidate.places};
 });
 if(awards.length!==WINNERS.size||new Set(awards.map(award=>award.userId)).size!==WINNERS.size)throw new Error('Утверждённое распределение наград неполное.');
 return {...result,awards,totalScore:awards.reduce((sum,award)=>sum+award.score,0),equalAssignments:1,lotteryUsed:false,approved:true};
}
