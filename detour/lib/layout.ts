export type Box = { x: number; y: number; w: number; h: number };
type Item = { t: number; strength: number; aspect: number; third?: number };

export const CAPTION = 20; // room under each image for its source link
const GAP = 14;

/**
 * Give every image a spot on a wide strip, `height` tall, without overlaps.
 * Left to right is the line between the two ingredients. Stronger matches go
 * first, so they get the spot closest to where they belong.
 */
export function layout(items: Item[], viewWidth: number, height: number) {
  const unit = Math.min(height * 0.37, viewWidth * 0.46);
  const sizes = items.map(({ aspect, strength }) => {
    const shape = Math.min(2.2, Math.max(0.5, aspect || 1));
    const area = unit * unit * (0.45 + 0.85 * strength);
    const shrink = Math.min(1, (height * 0.46 - CAPTION) / Math.sqrt(area / shape), (viewWidth * 0.8) / Math.sqrt(area * shape));
    return { w: Math.sqrt(area * shape) * shrink, h: Math.sqrt(area / shape) * shrink };
  });
  const total = sizes.reduce((sum, s) => sum + (s.w + GAP) * (s.h + CAPTION + GAP), 0);
  const span = Math.max(viewWidth * 1.4, total / (height * (items[0]?.third === undefined ? 0.72 : 0.62)));

  // Where each image would like to be. Part is its true place on the line, part is
  // simply its turn in the queue, which keeps the strip evenly filled.
  const want = new Array<number>(items.length);
  const row = new Array<number>(items.length);
  let soFar = 0;
  let turn = 0;
  for (const i of items.map((_, i) => i).sort((p, q) => items[p].t - items[q].t)) {
    const share = ((sizes[i].w + GAP) * (sizes[i].h + CAPTION + GAP)) / total;
    want[i] = span * (0.3 * items[i].t + 0.7 * (soFar + share / 2));
    soFar += share;
    // Two loose rows, nudged a little so they never line up like a grid.
    row[i] = turn % 2 ? 0.86 + 0.14 * ((turn * 0.618) % 1) : 0.14 * ((turn * 0.618) % 1);
    turn++;
  }

  const boxes: Box[] = new Array(items.length);
  const placed: Box[] = [];
  const order = items.map((_, i) => i).sort((p, q) => items[q].strength - items[p].strength);
  for (const i of order) {
    const { w, h } = sizes[i];
    const room = Math.max(0, height - h - CAPTION);
    const wantX = want[i] - w / 2;
    // With a third ingredient, closer to it means higher up.
    const wantY = items[i].third === undefined ? room * row[i] : room * (1 - items[i].third!);
    const pull = items[i].third === undefined ? 0.3 : 0.9;
    let best: Box | undefined;
    let bestCost = Infinity;
    for (let step = 0; step * 12 * 1.6 < bestCost; step++) {
      for (const side of step ? [-1, 1] : [1]) {
        const x = wantX + side * step * 12;
        for (let k = 0; k <= 24; k++) {
          const y = (room * k) / 24;
          const cost = step * 12 * 1.6 + Math.abs(y - wantY) * pull;
          if (cost >= bestCost) continue;
          const clash = placed.some(
            (o) => x < o.x + o.w + GAP && o.x < x + w + GAP && y < o.y + o.h + CAPTION + GAP && o.y < y + h + CAPTION + GAP,
          );
          if (!clash) { best = { x, y, w, h }; bestCost = cost; }
        }
      }
    }
    placed.push((boxes[i] = best!));
  }
  return { boxes, span };
}
