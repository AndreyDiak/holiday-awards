import {RANK_LIMIT,RANK_POINTS} from './voting-rules.js';
import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';

// Compare the total weighted score first, then total 1st, 2nd, ... places.
// A fixed event seed resolves a completely equal pair of assignments.
export function assignAwards(nominations, participants, ballots, seed) {
  if (nominations.length !== participants.length || participants.length !== 8)
    throw new Error('Для распределения нужны 8 номинаций и 8 участников.');
  const scores = nominations.map(n => participants.map(p => {
    const ranks = ballots.filter(b => b.nominationId === n.id)
      .filter(b => b.voterId !== p.id)
      .map(b => b.ranking.filter(r => r.userId !== b.voterId).findIndex(r => r.userId === p.id)).filter(i => i >= 0 && i < RANK_LIMIT);
    return [ranks.reduce((s, r) => s + RANK_POINTS[r], 0), ...Array.from({ length: RANK_LIMIT }, (_, r) => ranks.filter(x => x === r).length)];
  }));
  let best = null, bestVector = null, bestHash = null, equalCount = 0;
  function visit(order, used, vector) {
    if (order.length === 8) {
      let comparison = bestVector ? 0 : 1;
      if (bestVector) {
        for (let k = 0; k < vector.length; k++) {
          if (vector[k] !== bestVector[k]) { comparison = Math.sign(vector[k] - bestVector[k]); break; }
        }
      }
      if (comparison < 0) return;
      const hash = bytesToHex(sha256(new TextEncoder().encode(seed + ':' + order.map(i => participants[i].id).join(','))));
      if (comparison > 0) { equalCount = 1; best = [...order]; bestVector = vector; bestHash = hash; }
      else { equalCount++; if (hash < bestHash) { best = [...order]; bestHash = hash; } }
      return;
    }
    const row = order.length;
    for (let i = 0; i < 8; i++) if (!(used & (1 << i))) {
      visit([...order, i], used | (1 << i), vector.map((v, k) => v + scores[row][i][k]));
    }
  }
  visit([], 0, Array(RANK_LIMIT+1).fill(0));
  return {
    awards: best.map((p, n) => ({
      nominationId: nominations[n].id, userId: participants[p].id,
      score: scores[n][p][0], places: scores[n][p].slice(1),
    })),
    totalScore: bestVector[0], equalAssignments: equalCount, lotteryUsed: equalCount > 1, seed,
    matrix: nominations.map((n, i) => ({
      nominationId: n.id,
      candidates: participants.map((p, j) => ({ userId: p.id, score: scores[i][j][0], places: scores[i][j].slice(1) })),
    })),
  };
}
