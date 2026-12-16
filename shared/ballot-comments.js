export const COMMENT_LIMIT=4000;
export function combineLegacyComments(ranking,participants){
 return ranking.filter(row=>typeof row?.comment==='string'&&row.comment.trim()).map(row=>{
  const name=participants.find(person=>person.id===row.userId)?.name;
  return (name?name+': ':'')+row.comment.trim();
 }).join('\n\n');
}
