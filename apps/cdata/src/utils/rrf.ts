/**
 * Reciprocal Rank Fusion (RRF) implementation for combining search results
 * RRF formula: score = Σ(1 / (k + rank))
 * where k is a constant (typically 60)
 */

export interface RankedResult {
  id: string;
  score: number;
  [key: string]: unknown;
}

/**
 * Combine multiple ranked result lists using Reciprocal Rank Fusion
 *
 * @param resultSets - Array of result arrays, each sorted by relevance (best first)
 * @param limit - Maximum number of results to return
 * @param k - RRF constant (default 60)
 * @returns Combined and re-ranked results
 */
export function reciprocalRankFusion<T extends RankedResult>(
  resultSets: T[][],
  limit: number = 10,
  k: number = 60
): T[] {
  // Map to accumulate RRF scores by result ID
  const scoreMap = new Map<string, { rrfScore: number; result: T }>();

  // Process each result set
  for (const results of resultSets) {
    for (let rank = 0; rank < results.length; rank++) {
      const result = results[rank]!;
      const rrfScore = 1 / (k + rank + 1); // rank is 0-indexed, add 1

      const existing = scoreMap.get(result.id);
      if (existing) {
        // Accumulate RRF score
        existing.rrfScore += rrfScore;
      } else {
        // First occurrence of this result
        scoreMap.set(result.id, {
          rrfScore,
          result: { ...result },
        });
      }
    }
  }

  // Convert to array and sort by RRF score
  const combined = Array.from(scoreMap.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, limit)
    .map(({ rrfScore, result }) => ({
      ...result,
      score: rrfScore, // Replace original score with RRF score
    } as T));

  return combined;
}

/**
 * Normalize scores to 0-1 range using min-max normalization
 */
export function normalizeScores<T extends RankedResult>(results: T[]): T[] {
  if (results.length === 0) return results;

  const firstResult = results[0]!;
  if (results.length === 1) {
    return [{ ...firstResult, score: 1 } as T];
  }

  const scores = results.map((r) => r.score);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const range = maxScore - minScore;

  if (range === 0) {
    return results.map((r) => ({ ...r, score: 1 } as T));
  }

  return results.map((r) => ({
    ...r,
    score: (r.score - minScore) / range,
  } as T));
}
