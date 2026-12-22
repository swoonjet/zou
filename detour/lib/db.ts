import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import type { Look } from "./look.ts";
import type { Collision, Ingredient, PlacedImage, Recipe, SourceImage, Step, Stop, Trail } from "./types.ts";

/** Everything the app remembers lives in this one folder. */
export const DATA_DIR = path.join(process.cwd(), "data");

const store = globalThis as unknown as { detourDb?: DatabaseSync };

function db() {
  if (store.detourDb) return store.detourDb;
  mkdirSync(DATA_DIR, { recursive: true });
  const d = new DatabaseSync(path.join(DATA_DIR, "detour.db"));
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS responses (key TEXT PRIMARY KEY, body TEXT NOT NULL, saved_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS embeddings (key TEXT PRIMARY KEY, vector BLOB NOT NULL, aspect REAL);
    CREATE TABLE IF NOT EXISTS collisions (id TEXT PRIMARY KEY, ingredients TEXT NOT NULL, images TEXT NOT NULL, saved_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS recipes (id TEXT PRIMARY KEY, name TEXT NOT NULL, collision_id TEXT NOT NULL, parent_id TEXT, saved_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, body TEXT NOT NULL, picture TEXT NOT NULL, saved_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS looks (key TEXT PRIMARY KEY, colour BLOB NOT NULL, shape BLOB NOT NULL, swatches TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS steps (from_id TEXT, to_id TEXT, move TEXT, stays TEXT, changes TEXT, PRIMARY KEY (from_id, to_id));
    CREATE TABLE IF NOT EXISTS trails (id TEXT PRIMARY KEY, name TEXT NOT NULL, stops TEXT NOT NULL, active INTEGER NOT NULL, parent_id TEXT, saved_at INTEGER NOT NULL);
  `);
  return (store.detourDb = d);
}

const newId = () => randomBytes(8).toString("base64url");

export function readResponse(key: string, maxAgeMs: number): unknown | undefined {
  const row = db().prepare("SELECT body FROM responses WHERE key = ? AND saved_at > ?").get(key, Date.now() - maxAgeMs);
  return row ? JSON.parse(row.body as string) : undefined;
}
export function writeResponse(key: string, body: unknown) {
  db().prepare("INSERT OR REPLACE INTO responses VALUES (?, ?, ?)").run(key, JSON.stringify(body), Date.now());
}

export type Embedded = { vector: Float32Array; aspect: number };
export type Seen = Embedded & { look: Look };

const floats = (b: unknown) => new Float32Array((b as Uint8Array).slice().buffer);
const bytes = (f: Float32Array) => new Uint8Array(f.buffer, f.byteOffset, f.byteLength);

export function readLook(key: string): Look | undefined {
  const row = db().prepare("SELECT * FROM looks WHERE key = ?").get(key);
  return row && { colour: floats(row.colour), shape: floats(row.shape), swatches: JSON.parse(row.swatches as string) };
}
export function writeLook(key: string, l: Look) {
  db().prepare("INSERT OR REPLACE INTO looks VALUES (?, ?, ?, ?)").run(key, bytes(l.colour), bytes(l.shape), JSON.stringify(l.swatches));
}

export function readEmbedding(key: string): Embedded | undefined {
  const row = db().prepare("SELECT vector, aspect FROM embeddings WHERE key = ?").get(key);
  if (!row) return;
  return { vector: floats(row.vector), aspect: (row.aspect as number) ?? 1 };
}
export function writeEmbedding(key: string, e: Embedded) {
  db().prepare("INSERT OR REPLACE INTO embeddings VALUES (?, ?, ?)").run(key, bytes(e.vector), e.aspect);
}

export function saveCollision(ingredients: Ingredient[], images: PlacedImage[]): Collision {
  const id = newId();
  db().prepare("INSERT INTO collisions VALUES (?, ?, ?, ?)")
    .run(id, JSON.stringify(ingredients), JSON.stringify(images), Date.now());
  return { id, ingredients, images };
}
function getCollision(id: string): Collision | undefined {
  const row = db().prepare("SELECT * FROM collisions WHERE id = ?").get(id);
  return row && {
    id, ingredients: JSON.parse(row.ingredients as string), images: JSON.parse(row.images as string),
  };
}

export function saveRecipe(name: string, collisionId: string, parentId?: string): string | undefined {
  if (!getCollision(collisionId)) return;
  const id = newId();
  const parent = parentId && db().prepare("SELECT id FROM recipes WHERE id = ?").get(parentId) ? parentId : null;
  db().prepare("INSERT INTO recipes VALUES (?, ?, ?, ?, ?)").run(id, name, collisionId, parent, Date.now());
  return id;
}
export function getRecipe(id: string): Recipe | undefined {
  const row = db().prepare(
    "SELECT r.*, p.name AS parent_name FROM recipes r LEFT JOIN recipes p ON p.id = r.parent_id WHERE r.id = ?",
  ).get(id);
  const collision = row && getCollision(row.collision_id as string);
  if (!row || !collision) return;
  return {
    id, name: row.name as string, collision,
    parent: row.parent_id ? { id: row.parent_id as string, name: row.parent_name as string } : undefined,
  };
}

/** The shared image library: every image any tool has come across. `picture` names its measurements. */
export function keepImages(list: { image: SourceImage; picture: string }[]) {
  const put = db().prepare("INSERT OR REPLACE INTO images VALUES (?, ?, ?, ?)");
  for (const { image, picture } of list) put.run(image.id, JSON.stringify(image), picture, Date.now());
}
export function getImage(id: string): SourceImage | undefined {
  const row = db().prepare("SELECT body FROM images WHERE id = ?").get(id);
  return row && JSON.parse(row.body as string);
}
/** Library images that have already been measured, most recent first. */
export function measuredImages(limit: number): (Seen & { image: SourceImage })[] {
  return db().prepare(`
    SELECT i.body, e.vector, e.aspect, l.colour, l.shape, l.swatches FROM images i
    JOIN embeddings e ON e.key = i.picture JOIN looks l ON l.key = i.picture
    ORDER BY i.saved_at DESC LIMIT ?`).all(limit).map((r) => ({
      image: JSON.parse(r.body as string), vector: floats(r.vector), aspect: r.aspect as number,
      look: { colour: floats(r.colour), shape: floats(r.shape), swatches: JSON.parse(r.swatches as string) },
    }));
}

/** Remember the steps we offered, so a saved trail can only hold real ones. */
export function keepSteps(fromId: string, steps: Step[]) {
  const put = db().prepare("INSERT OR REPLACE INTO steps VALUES (?, ?, ?, ?, ?)");
  for (const s of steps) put.run(fromId, s.image.id, s.move, s.stays, s.changes);
}
export function getStep(fromId: string, toId: string) {
  return db().prepare("SELECT move, stays, changes FROM steps WHERE from_id = ? AND to_id = ?").get(fromId, toId) as
    { move: string; stays: string; changes: string } | undefined;
}

export function saveTrail(name: string, stops: Stop[], active: number, parentId?: string): string {
  const id = newId();
  const parent = parentId && db().prepare("SELECT id FROM trails WHERE id = ?").get(parentId) ? parentId : null;
  db().prepare("INSERT INTO trails VALUES (?, ?, ?, ?, ?, ?)").run(id, name, JSON.stringify(stops), active, parent, Date.now());
  return id;
}
export function getTrail(id: string): Trail | undefined {
  const row = db().prepare(
    "SELECT t.*, p.name AS parent_name FROM trails t LEFT JOIN trails p ON p.id = t.parent_id WHERE t.id = ?",
  ).get(id);
  return row && {
    id, name: row.name as string, stops: JSON.parse(row.stops as string), active: row.active as number,
    parent: row.parent_id ? { id: row.parent_id as string, name: row.parent_name as string } : undefined,
  };
}
