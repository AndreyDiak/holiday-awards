import {COMMENT_LIMIT,combineLegacyComments} from '../shared/ballot-comments.js';
import {RANK_LIMIT} from '../shared/voting-rules.js';
export function restoreDraft(raw, participants, saved, voterId, savedComment='') {
 const candidates=participants.filter(p=>p.id!==voterId), ids=new Set(candidates.map(p=>p.id)), total=RANK_LIMIT;
 const empty=()=>({slots:Array(total).fill(null),comment:''});
 function normalize(draft){
  if(!draft||!Array.isArray(draft.slots))return null;
  let slots=draft.slots;
  if(![RANK_LIMIT,5,7,8].includes(slots.length))return null;
  if(slots.length===8&&voterId!==undefined)slots=slots.filter(id=>id!==voterId);
  const assigned=slots.filter(id=>id!==null);
  if(new Set(assigned).size!==assigned.length||assigned.some(id=>!ids.has(id)))return null;
  return {slots:slots.slice(0,total),comment:typeof draft.comment==='string'?draft.comment.slice(0,COMMENT_LIMIT):combineLegacyComments(candidates.map(p=>({userId:p.id,comment:draft.comments?.[p.id]})),candidates).slice(0,COMMENT_LIMIT)};
 }
 const fromRanking=ranking=>({slots:ranking.map(r=>r.userId),comment:combineLegacyComments(ranking.filter(row=>row.userId!==voterId),candidates)});
 const base=saved?normalize({...fromRanking(saved),comment:savedComment||fromRanking(saved).comment})||empty():empty();
 try{
  let draft=JSON.parse(raw);
  if(Array.isArray(draft))draft=fromRanking(draft);
  return normalize(draft)||base;
 }catch{return base;}
}
export function placeParticipant(slots, userId, target) {
 if(target!==null&&(!Number.isInteger(target)||target<0||target>=slots.length))return slots;
 const next=[...slots], from=next.indexOf(userId);
 if(target===null){if(from!==-1)next[from]=null;return next;}
 if(from===target)return slots;
 if(from!==-1)next[from]=next[target];
 next[target]=userId;
 return next;
}
export function shuffledParticipants(participants, random=Math.random) {
 const ids=participants.map(p=>p.id);
 for(let i=ids.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
 return ids;
}
