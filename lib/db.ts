import { mkdirSync } from "node:fs";
import { createClient, type Client, type InStatement, type Row } from "@libsql/client";
import {
  GOAL_LIMITS,
  type DayTotals,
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
  // The goals that applied on each day, so past days keep being judged against the
  // goal of the time after the goal changes.
  `CREATE TABLE IF NOT EXISTS day_goals (
    date TEXT PRIMARY KEY,
    calorie_goal INTEGER NOT NULL,
    protein_goal INTEGER NOT NULL
  )`,
];

const GOAL_KEYS: Record<GoalKind, string> = { calories: "calorie_goal", protein: "protein_goal" };

/** SQL for the current goal of one kind, falling back to its default. */
function currentGoalSql(kind: GoalKind): string {
  return `COALESCE((SELECT CAST(value AS INTEGER) FROM settings WHERE key = '${GOAL_KEYS[kind]}'), ${GOAL_LIMITS[kind].default})`;
}

/**
 * Records today's goals for a date. `keep` leaves an existing record alone (used when
 * logging food); `replace` overwrites it (used when the goal changes that day).
 */
function snapshotGoals(date: string, mode: "keep" | "replace"): InStatement {
  const onConflict =
    mode === "keep"
      ? "DO NOTHING"
      : "DO UPDATE SET calorie_goal = excluded.calorie_goal, protein_goal = excluded.protein_goal";
  return {
    sql: `INSERT INTO day_goals (date, calorie_goal, protein_goal)
          VALUES (?, ${currentGoalSql("calories")}, ${currentGoalSql("protein")})
          ON CONFLICT(date) ${onConflict}`,
    args: [date],
  };
}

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
  // Days logged before goal history existed get the current goals, the best guess available.
  await client.execute(
    `INSERT OR IGNORE INTO day_goals (date, calorie_goal, protein_goal)
     SELECT DISTINCT date, ${currentGoalSql("calories")}, ${currentGoalSql("protein")} FROM log_entries`,
  );
  return client;
}

// One connection per server process, reused across dev server hot reloads. The key
// carries a schema version: bump it when the schema changes, so a running dev server
// reconnects and runs the setup above instead of reusing a connection that skipped it.
const globalForDb = globalThis as unknown as { calorieDbV4?: Promise<Client> };

function getDb(): Promise<Client> {
  if (!globalForDb.calorieDbV4) {
    globalForDb.calorieDbV4 = Promise.resolve()
      .then(() => setUp(connect()))
      .catch((error) => {
        // Let the next request try again instead of caching the failure.
        globalForDb.calorieDbV4 = undefined;
        throw error;
      });
  }
  return globalForDb.calorieDbV4;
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
    [
      ...items.map((item) => ({
        sql: `INSERT INTO log_entries (date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              RETURNING ${ENTRY_COLUMNS}`,
        args: [date, foodId, meal, item.name, item.servingSize, item.calories, item.protein, item.carbs, item.fat],
      })),
      snapshotGoals(date, "keep"),
    ],
    "write",
  );
  return results.slice(0, items.length).map((result) => toEntry(result.rows[0]));
}

export async function addEntry(date: string, meal: Meal, food: Food): Promise<LogEntry> {
  return (await addEntries(date, meal, food.id, [food]))[0];
}

/**
 * Puts a removed entry back with its original id, so it returns to the same
 * place in the log (entries are ordered by id). Returns null if the id is
 * already in use. created_at becomes the restore time; nothing reads it.
 */
export async function restoreEntry(entry: LogEntry): Promise<LogEntry | null> {
  const db = await getDb();
  const [result] = await db.batch(
    [
      {
        sql: `INSERT INTO log_entries (id, date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO NOTHING
              RETURNING ${ENTRY_COLUMNS}`,
        args: [
          entry.id,
          entry.date,
          entry.foodId,
          entry.meal,
          entry.name,
          entry.servingSize,
          entry.calories,
          entry.protein,
          entry.carbs,
          entry.fat,
        ],
      },
      snapshotGoals(entry.date, "keep"),
    ],
    "write",
  );
  return result.rows[0] ? toEntry(result.rows[0]) : null;
}

/** Moves an entry to another meal on the same day. Returns null if there's no such entry. */
export async function moveEntry(id: number, meal: Meal): Promise<LogEntry | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE log_entries SET meal = ? WHERE id = ? RETURNING ${ENTRY_COLUMNS}`,
    args: [meal, id],
  });
  return result.rows[0] ? toEntry(result.rows[0]) : null;
}

export async function deleteEntry(id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db.execute({ sql: "DELETE FROM log_entries WHERE id = ?", args: [id] });
  return result.rowsAffected > 0;
}

export async function getGoals(): Promise<Goals> {
  const db = await getDb();
  const result = await db.execute("SELECT key, value FROM settings WHERE key IN ('calorie_goal', 'protein_goal')");
  const stored = new Map(result.rows.map((row) => [String(row.key), Number(row.value)]));
  return {
    calories: stored.get(GOAL_KEYS.calories) ?? GOAL_LIMITS.calories.default,
    protein: stored.get(GOAL_KEYS.protein) ?? GOAL_LIMITS.protein.default,
  };
}

/**
 * Saves the goals given, leaving the others unchanged. With a date (the user's
 * today), that day's goal history is updated too, in the same transaction.
 */
export async function setGoals(goals: Partial<Goals>, date?: string): Promise<void> {
  const db = await getDb();
  await db.batch(
    [
      ...(Object.entries(goals) as [GoalKind, number][]).map(([kind, value]) => ({
        sql: `INSERT INTO settings (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [GOAL_KEYS[kind], String(value)],
      })),
      ...(date ? [snapshotGoals(date, "replace")] : []),
    ],
    "write",
  );
}

/** Totals for each day with food logged from start to end (inclusive), oldest first. */
export async function listDayTotals(start: string, end: string): Promise<DayTotals[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT e.date, COUNT(*) AS entries,
            SUM(e.calories) AS calories, SUM(e.protein) AS protein, SUM(e.carbs) AS carbs, SUM(e.fat) AS fat,
            g.calorie_goal AS calorieGoal, g.protein_goal AS proteinGoal
          FROM log_entries e
          LEFT JOIN day_goals g ON g.date = e.date
          WHERE e.date BETWEEN ? AND ?
          GROUP BY e.date
          ORDER BY e.date`,
    args: [start, end],
  });
  return result.rows.map((row) => ({
    date: String(row.date),
    entries: Number(row.entries),
    calories: Number(row.calories),
    protein: Number(row.protein),
    carbs: Number(row.carbs),
    fat: Number(row.fat),
    calorieGoal: row.calorieGoal === null ? GOAL_LIMITS.calories.default : Number(row.calorieGoal),
    proteinGoal: row.proteinGoal === null ? GOAL_LIMITS.protein.default : Number(row.proteinGoal),
  }));
}
