/**
 * Reciprocal Rank Fusion (Cormack et al., 2009).
 *
 * Each ranked list contributes 1 / (k + rank) for every id it contains, with
 * ranks starting at 1. Ids found by both vector and full-text search rise to the
 * top, and the raw scores of the two searches (cosine distance vs ts_rank) never
 * need to be put on the same scale.
 */
export interface FusedResult {
  id: string;
  score: number;
  /** 1-based rank in each input list, 0 when absent. */
  ranks: number[];
}

export const RRF_K = 60;

export function reciprocalRankFusion(
  lists: string[][],
  k = RRF_K,
): FusedResult[] {
  const byId = new Map<string, FusedResult>();

  lists.forEach((list, listIndex) => {
    list.forEach((id, position) => {
      let entry = byId.get(id);
      if (!entry) {
        entry = { id, score: 0, ranks: lists.map(() => 0) };
        byId.set(id, entry);
      }
      if (entry.ranks[listIndex] !== 0) return; // keep the first occurrence only
      const rank = position + 1;
      entry.ranks[listIndex] = rank;
      entry.score += 1 / (k + rank);
    });
  });

  // Ties keep insertion order (Array.prototype.sort is stable).
  return [...byId.values()].sort((a, b) => b.score - a.score);
}
