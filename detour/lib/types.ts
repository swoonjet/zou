/** Something you put into a collision: words, or an uploaded image. */
export type Ingredient =
  | { kind: "text"; text: string }
  | { kind: "image"; uploadId: string; label: string };

/** Every image source returns this same shape. */
export type SourceImage = {
  id: string; // e.g. "arena:123"
  source: string; // e.g. "Are.na"
  title: string;
  credit?: string;
  thumb: string;
  large: string;
  pageUrl: string; // the page on the source's own site
  originUrl?: string; // where the source got it from, if it says
  // Facts some sources know. They let Current say what changed.
  year?: number;
  place?: string;
  tags?: string[];
};

export type PlacedImage = SourceImage & {
  aspect: number;
  /** 0 = all first ingredient, 1 = all second ingredient. */
  t: number;
  /** 0..1, how strongly it belongs to both. Drives size. */
  strength: number;
  /** 0..1, closeness to the third ingredient, when there is one. */
  third?: number;
};

export type Collision = {
  id: string;
  ingredients: Ingredient[]; // two or three
  images: PlacedImage[];
};

export type Recipe = {
  id: string;
  name: string;
  collision: Collision;
  parent?: { id: string; name: string };
};

export type CollideEvent =
  | { type: "stage"; text: string }
  | { type: "done"; collision: Collision }
  | { type: "error"; message: string };

/** An image as Current shows it. */
export type TrailImage = SourceImage & { aspect: number; swatches: string[] };
/** One possible next step: what stays the same, and what changes. */
export type Step = { image: TrailImage; move: string; stays: string; changes: string };
/** One stop on a trail. `parent` is the position of the stop it came from. */
export type Stop = { image: TrailImage; parent: number | null; move?: string; stays?: string; changes?: string };
export type Trail = {
  id: string;
  name: string;
  stops: Stop[];
  active: number;
  parent?: { id: string; name: string };
};

export const labelOf = (i: Ingredient) => (i.kind === "text" ? i.text : i.label);
