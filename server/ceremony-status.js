import {REQUIRED_VOTE_FILES} from '../shared/ceremony-rules.js';
export function ceremonyReadiness(db){
 const voters=db.prepare("SELECT id FROM users WHERE role IN ('participant','voter')").all();
 const nominations=db.prepare('SELECT id FROM nominations').all();
 const candidates=db.prepare("SELECT id FROM users WHERE role='participant'").all();
 const imports=new Set(db.prepare('SELECT voter_id FROM vote_file_imports').all().map(row=>row.voter_id));
 const importedFiles=voters.filter(voter=>imports.has(voter.id)&&nominations.length===8&&nominations.every(n=>db.prepare('SELECT 1 FROM ballots WHERE voter_id=? AND nomination_id=?').get(voter.id,n.id))).length;
 return {requiredFiles:REQUIRED_VOTE_FILES,importedFiles,voterCount:voters.length,ready:voters.length===REQUIRED_VOTE_FILES&&importedFiles===REQUIRED_VOTE_FILES&&candidates.length===8&&nominations.length===8};
}
