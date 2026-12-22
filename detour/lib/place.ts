const clamp = (x: number) => Math.min(1, Math.max(0, x));

function zScores(list: number[]): number[] {
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  const sd = Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length) || 1;
  return list.map((x) => (x - mean) / sd);
}
function ranks(list: number[]): number[] {
  const order = list.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(list.length);
  order.forEach(([, i], r) => (out[i] = list.length > 1 ? r / (list.length - 1) : 0.5));
  return out;
}

/**
 * Turn raw closeness scores into places on the map.
 * scores[i] = how close image i is to each ingredient (two or three numbers).
 *
 * Scores for words and for pictures come in different ranges, so each
 * ingredient is first compared only with itself (z-scores). An image's place is
 * then the difference between its two sides, half by value and half by rank:
 * value keeps real distances, rank stops everything bunching up in one spot.
 */
export function place(scores: number[][], max = 48) {
  if (!scores.length) return [];
  const [a, b, c] = scores[0].map((_, k) => zScores(scores.map((s) => s[k])));
  const kept = scores
    .map((_, i) => {
      const sides = [a[i], b[i], ...(c ? [c[i]] : [])];
      return { i, fit: Math.max(...sides) + 0.6 * Math.min(a[i], b[i]) };
    })
    .sort((x, y) => y.fit - x.fit)
    .slice(0, max)
    .map((x) => x.i);

  const lean = kept.map((i) => b[i] - a[i]);
  const leanRank = ranks(lean);
  const strength = ranks(kept.map((i) => Math.min(a[i], b[i])));
  const third = c && ranks(kept.map((i) => c[i]));
  return kept.map((index, n) => ({
    index,
    t: clamp(0.5 * leanRank[n] + 0.5 * (0.5 + 0.5 * Math.tanh(lean[n] / 1.6))),
    strength: strength[n],
    third: third?.[n],
  }));
}
