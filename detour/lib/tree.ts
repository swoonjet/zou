type Node = { parent: number | null };

/** The way back from a stop to the start, start first. */
export function pathTo(stops: Node[], at: number): number[] {
  const path: number[] = [];
  for (let i: number | null = at; i !== null; i = stops[i].parent) path.unshift(i);
  return path;
}

/** Column = how many steps in. The first way on keeps its row; each branch gets a new one. */
export function arrange(stops: Node[]) {
  const spots = stops.map(() => ({ col: 0, row: 0 }));
  let rows = 1;
  const visit = (i: number, col: number, row: number) => {
    spots[i] = { col, row };
    stops.flatMap((s, k) => (s.parent === i ? [k] : [])).forEach((k, n) => visit(k, col + 1, n ? rows++ : row));
  };
  if (stops.length) visit(0, 0, 0);
  return { spots, rows, cols: Math.max(0, ...spots.map((s) => s.col)) + 1 };
}
