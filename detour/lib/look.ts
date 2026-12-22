/** What a picture looks like, apart from what it's of: its colours and its shape. */
export type Look = { colour: Float32Array; shape: Float32Array; swatches: string[] };

function lab(r: number, g: number, b: number): [number, number, number] {
  const f = (v: number) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const [R, G, B] = [f(r / 255), f(g / 255), f(b / 255)];
  const h = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = h(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const unit = (v: Float32Array) => {
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
};
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];

const LB = 5, AB = 9; // steps of lightness, and of each colour direction
const GRID = 56, CELLS = 7, TURNS = 6;

/** `pixels` is a square RGB picture, `size` wide. */
export function lookOf(pixels: Uint8Array, size: number): Look {
  const step = size / GRID;
  const L = new Float32Array(GRID * GRID), A = L.slice(), B = L.slice();
  const rgb: number[][] = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const sum = [0, 0, 0];
    for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) {
      const p = ((y * step + j) * size + x * step + i) * 3;
      for (let c = 0; c < 3; c++) sum[c] += pixels[p + c];
    }
    const n = y * GRID + x;
    rgb[n] = sum.map((s) => s / (step * step));
    [L[n], A[n], B[n]] = lab(rgb[n][0], rgb[n][1], rgb[n][2]);
  }
  // Museum photos are mostly backdrop, so find the backdrop from the edges and
  // let what stands out from it count for more.
  const edge = [...L.keys()].filter((n) => {
    const x = n % GRID, y = (n / GRID) | 0;
    return x < 2 || y < 2 || x >= GRID - 2 || y >= GRID - 2;
  });
  const back = [L, A, B].map((ch) => median(edge.map((n) => ch[n])));
  const stands = L.map((_, n) => Math.min(1, Math.hypot((L[n] - back[0]) * 0.8, A[n] - back[1], B[n] - back[2]) / 28));

  // Only an object against a plain backdrop has a shape worth comparing. A painting
  // or a page fills the frame, and calling two of those "the same shape" is empty.
  const calm = edge.filter((n) => stands[n] < 0.65).length / edge.length;
  const covered = stands.reduce((s, v) => s + v, 0) / stands.length;
  const outlined = calm > 0.88 && covered > 0.1 && covered < 0.6;

  // Colour: how much of each colour there is, blurred so near-colours match.
  const colour = new Float32Array(LB * AB * AB);
  const found = new Map<number, { w: number; sum: number[] }>();
  for (let n = 0; n < L.length; n++) {
    const w = 0.12 + stands[n];
    const at = [(L[n] / 100) * (LB - 1), Math.min(1, Math.max(0, (A[n] + 64) / 128)) * (AB - 1), Math.min(1, Math.max(0, (B[n] + 64) / 128)) * (AB - 1)];
    const base = at.map(Math.floor);
    for (let k = 0; k < 8; k++) {
      const bin = base.map((b, d) => b + ((k >> d) & 1));
      const share = at.reduce((p, v, d) => p * (1 - Math.abs(v - bin[d])), 1);
      if (share > 0) colour[(bin[0] * AB + bin[1]) * AB + bin[2]] += w * share;
    }
    const key = Math.round(L[n] / 22) * 10000 + Math.round((A[n] + 128) / 18) * 100 + Math.round((B[n] + 128) / 18);
    const f = found.get(key) ?? { w: 0, sum: [0, 0, 0] };
    f.w += w; rgb[n].forEach((v, c) => (f.sum[c] += v * w));
    found.set(key, f);
  }
  const swatches = [...found.values()].sort((p, q) => q.w - p.w).slice(0, 3)
    .map((f) => "#" + f.sum.map((s) => Math.round(s / f.w).toString(16).padStart(2, "0")).join(""));

  // Shape: the outline of what stands out, plus which way the lines run, cell by cell.
  const mask = new Float32Array(CELLS * CELLS * 4);
  const lines = new Float32Array(CELLS * CELLS * TURNS);
  const cell = GRID / CELLS;
  for (let y = 1; y < GRID - 1; y++) for (let x = 1; x < GRID - 1; x++) {
    const n = y * GRID + x;
    mask[((y / (cell / 2)) | 0) * CELLS * 2 + ((x / (cell / 2)) | 0)] += stands[n];
    const dx = L[n + 1] - L[n - 1], dy = L[n + GRID] - L[n - GRID];
    const turn = Math.floor((((Math.atan2(dy, dx) + Math.PI) / Math.PI) % 1) * TURNS) % TURNS;
    lines[(((y / cell) | 0) * CELLS + ((x / cell) | 0)) * TURNS + turn] += Math.hypot(dx, dy);
  }
  const mean = mask.reduce((s, v) => s + v, 0) / mask.length;
  const outline = unit(mask.map((v) => v - mean));
  const direction = unit(lines.map(Math.sqrt));
  const shape = new Float32Array(outline.length + direction.length);
  shape.set(outline.map((v) => v * 0.85), 0);
  shape.set(direction.map((v) => v * 0.53), outline.length);
  // Square roots make the colour comparison fair to small but telling patches.
  const total = colour.reduce((s, v) => s + v, 0);
  return { colour: colour.map((v) => Math.sqrt(v / total)), shape: outlined ? unit(shape) : new Float32Array(shape.length), swatches };
}
