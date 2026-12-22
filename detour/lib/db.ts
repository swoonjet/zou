import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import type { Collision, Ingredient, PlacedImage, Recipe } from "./types.ts";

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

export function readEmbedding(key: string): Embedded | undefined {
  const row = db().prepare("SELECT vector, aspect FROM embeddings WHERE key = ?").get(key);
  if (!row) return;
  const bytes = row.vector as Uint8Array;
  return { vector: new Float32Array(bytes.slice().buffer), aspect: (row.aspect as number) ?? 1 };
}
export function writeEmbedding(key: string, e: Embedded) {
  const bytes = new Uint8Array(e.vector.buffer, e.vector.byteOffset, e.vector.byteLength);
  db().prepare("INSERT OR REPLACE INTO embeddings VALUES (?, ?, ?)").run(key, bytes, e.aspect);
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
