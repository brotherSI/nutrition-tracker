import { mkdirSync } from "node:fs";
import { createClient, type Client, type Row } from "@libsql/client";
import {
  GOAL_LIMITS,
  type Food,
  type GoalKind,
  type Goals,
  type LogEntry,
  type Meal,
  type NutritionItem,
} from "./types";

const ENTRY_COLUMNS = `id, date, food_id AS foodId, meal, name, serving_size AS servingSize,
  calories, protein, carbs, fat`;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS log_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    food_id TEXT NOT NULL,
    meal TEXT NOT NULL DEFAULT 'snack',
    name TEXT NOT NULL,
    serving_size TEXT NOT NULL,
    calories REAL NOT NULL,
    protein REAL NOT NULL,
    carbs REAL NOT NULL,
    fat REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  "CREATE INDEX IF NOT EXISTS idx_log_entries_date ON log_entries(date)",
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

/**
 * Uses a hosted Turso database when TURSO_DATABASE_URL is set (required on Vercel,
 * whose filesystem is read-only), and otherwise a local SQLite file in data/.
 */
function connect(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  if (process.env.VERCEL) {
    throw new Error("TURSO_DATABASE_URL is not set. Vercel can't store a local database file.");
  }
  mkdirSync("data", { recursive: true });
  return createClient({ url: "file:data/calories.db" });
}

async function setUp(client: Client): Promise<Client> {
  await client.batch(SCHEMA, "write");
  // Databases created before meals existed lack the column; their entries become snacks.
  const columns = await client.execute("PRAGMA table_info(log_entries)");
  if (!columns.rows.some((column) => column.name === "meal")) {
    await client.execute("ALTER TABLE log_entries ADD COLUMN meal TEXT NOT NULL DEFAULT 'snack'");
  }
  return client;
}

// One connection per server process, reused across dev server hot reloads. The key
// carries a schema version: bump it when the schema changes, so a running dev server
// reconnects and runs the setup above instead of reusing a connection that skipped it.
const globalForDb = globalThis as unknown as { calorieDbV3?: Promise<Client> };

function getDb(): Promise<Client> {
  if (!globalForDb.calorieDbV3) {
    globalForDb.calorieDbV3 = Promise.resolve()
      .then(() => setUp(connect()))
      .catch((error) => {
        // Let the next request try again instead of caching the failure.
        globalForDb.calorieDbV3 = undefined;
        throw error;
      });
  }
  return globalForDb.calorieDbV3;
}

function toEntry(row: Row): LogEntry {
  return {
    id: Number(row.id),
    date: String(row.date),
    foodId: String(row.foodId),
    meal: String(row.meal) as Meal,
    name: String(row.name),
    servingSize: String(row.servingSize),
    calories: Number(row.calories),
    protein: Number(row.protein),
    carbs: Number(row.carbs),
    fat: Number(row.fat),
  };
}

export async function listEntries(date: string): Promise<LogEntry[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT ${ENTRY_COLUMNS} FROM log_entries WHERE date = ? ORDER BY id DESC`,
    args: [date],
  });
  return result.rows.map(toEntry);
}

/** Inserts all items in one transaction, so a failure saves none of them. */
export async function addEntries(
  date: string,
  meal: Meal,
  foodId: string,
  items: NutritionItem[],
): Promise<LogEntry[]> {
  const db = await getDb();
  const results = await db.batch(
    items.map((item) => ({
      sql: `INSERT INTO log_entries (date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING ${ENTRY_COLUMNS}`,
      args: [date, foodId, meal, item.name, item.servingSize, item.calories, item.protein, item.carbs, item.fat],
    })),
    "write",
  );
  return results.map((result) => toEntry(result.rows[0]));
}

export async function addEntry(date: string, meal: Meal, food: Food): Promise<LogEntry> {
  return (await addEntries(date, meal, food.id, [food]))[0];
}

export async function deleteEntry(id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db.execute({ sql: "DELETE FROM log_entries WHERE id = ?", args: [id] });
  return result.rowsAffected > 0;
}

const GOAL_KEYS: Record<GoalKind, string> = { calories: "calorie_goal", protein: "protein_goal" };

export async function getGoals(): Promise<Goals> {
  const db = await getDb();
  const result = await db.execute("SELECT key, value FROM settings WHERE key IN ('calorie_goal', 'protein_goal')");
  const stored = new Map(result.rows.map((row) => [String(row.key), Number(row.value)]));
  return {
    calories: stored.get(GOAL_KEYS.calories) ?? GOAL_LIMITS.calories.default,
    protein: stored.get(GOAL_KEYS.protein) ?? GOAL_LIMITS.protein.default,
  };
}

/** Saves the goals given, leaving the others unchanged. */
export async function setGoals(goals: Partial<Goals>): Promise<void> {
  const db = await getDb();
  await db.batch(
    (Object.entries(goals) as [GoalKind, number][]).map(([kind, value]) => ({
      sql: `INSERT INTO settings (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      args: [GOAL_KEYS[kind], String(value)],
    })),
    "write",
  );
}
