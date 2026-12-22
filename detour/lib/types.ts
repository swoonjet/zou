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

export const labelOf = (i: Ingredient) => (i.kind === "text" ? i.text : i.label);
