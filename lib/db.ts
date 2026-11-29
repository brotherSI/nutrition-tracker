import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { GOAL_DEFAULT, type Food, type LogEntry, type Meal, type NutritionItem } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "calories.db");

const ENTRY_COLUMNS = `id, date, food_id AS foodId, meal, name, serving_size AS servingSize,
  calories, protein, carbs, fat`;

// Reuse one connection across dev server hot reloads. The key carries a schema
// version: bump it when the schema changes, so a running dev server reconnects
// and runs the setup below instead of reusing a connection that skipped it.
const globalForDb = globalThis as unknown as { calorieDbV2?: DatabaseSync };

function getDb(): DatabaseSync {
  if (!globalForDb.calorieDbV2) {
    mkdirSync(DATA_DIR, { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    db.exec(`
      CREATE TABLE IF NOT EXISTS log_entries (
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
      );
      CREATE INDEX IF NOT EXISTS idx_log_entries_date ON log_entries(date);
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    // Databases created before meals existed lack the column; their entries become snacks.
    const columns = db.prepare("PRAGMA table_info(log_entries)").all() as { name: string }[];
    if (!columns.some((column) => column.name === "meal")) {
      db.exec("ALTER TABLE log_entries ADD COLUMN meal TEXT NOT NULL DEFAULT 'snack'");
    }
    globalForDb.calorieDbV2 = db;
  }
  return globalForDb.calorieDbV2;
}

export function listEntries(date: string): LogEntry[] {
  const rows = getDb()
    .prepare(`SELECT ${ENTRY_COLUMNS} FROM log_entries WHERE date = ? ORDER BY id DESC`)
    .all(date);
  return rows as unknown as LogEntry[];
}

/** Inserts all items in one transaction, so a failure saves none of them. */
export function addEntries(date: string, meal: Meal, foodId: string, items: NutritionItem[]): LogEntry[] {
  const db = getDb();
  const insert = db.prepare(
    `INSERT INTO log_entries (date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     RETURNING ${ENTRY_COLUMNS}`,
  );
  db.exec("BEGIN");
  try {
    const entries = items.map(
      (item) =>
        insert.get(date, foodId, meal, item.name, item.servingSize, item.calories, item.protein, item.carbs, item.fat) as
          unknown as LogEntry,
    );
    db.exec("COMMIT");
    return entries;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function addEntry(date: string, meal: Meal, food: Food): LogEntry {
  return addEntries(date, meal, food.id, [food])[0];
}

export function deleteEntry(id: number): boolean {
  const result = getDb().prepare("DELETE FROM log_entries WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

export function getCalorieGoal(): number {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'calorie_goal'").get() as
    | { value: string }
    | undefined;
  return row ? Number(row.value) : GOAL_DEFAULT;
}

export function setCalorieGoal(goal: number): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value) VALUES ('calorie_goal', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(String(goal));
}
