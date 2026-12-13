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

// Every query that reads or changes the log or goals takes the signed-in user's
// id and is scoped to it, so one account can never see or touch another's data.

const ENTRY_COLUMNS = `id, date, food_id AS foodId, meal, name, serving_size AS servingSize,
  calories, protein, carbs, fat`;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    calorie_goal INTEGER,
    protein_goal INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  // Stores a SHA-256 hash of each session token, never the token itself.
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)",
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
  // The goals that applied on each day for each user, so past days keep being
  // judged against the goal of the time after the goal changes.
  `CREATE TABLE IF NOT EXISTS user_day_goals (
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    calorie_goal INTEGER NOT NULL,
    protein_goal INTEGER NOT NULL,
    PRIMARY KEY (user_id, date)
  )`,
  // From before accounts existed: kept (never dropped) so the first account can
  // claim them. See createUser.
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS day_goals (
    date TEXT PRIMARY KEY,
    calorie_goal INTEGER NOT NULL,
    protein_goal INTEGER NOT NULL
  )`,
];

const GOAL_COLUMNS: Record<GoalKind, string> = { calories: "calorie_goal", protein: "protein_goal" };

/** SQL for a user's current goal of one kind, falling back to its default. `userSql` names the user id. */
function currentGoalSql(kind: GoalKind, userSql: string): string {
  return `COALESCE((SELECT ${GOAL_COLUMNS[kind]} FROM users WHERE id = ${userSql}), ${GOAL_LIMITS[kind].default})`;
}

/** The pre-accounts goals in `settings`, for the backfill of unclaimed days. */
function legacyGoalSql(kind: GoalKind): string {
  return `COALESCE((SELECT CAST(value AS INTEGER) FROM settings WHERE key = '${GOAL_COLUMNS[kind]}'), ${GOAL_LIMITS[kind].default})`;
}

/**
 * Records the user's current goals for a date. `keep` leaves an existing record
 * alone (used when logging food); `replace` overwrites it (used when the goal changes that day).
 */
function snapshotGoals(userId: number, date: string, mode: "keep" | "replace"): InStatement {
  const onConflict =
    mode === "keep"
      ? "DO NOTHING"
      : "DO UPDATE SET calorie_goal = excluded.calorie_goal, protein_goal = excluded.protein_goal";
  return {
    sql: `INSERT INTO user_day_goals (user_id, date, calorie_goal, protein_goal)
          VALUES (?1, ?2, ${currentGoalSql("calories", "?1")}, ${currentGoalSql("protein", "?1")})
          ON CONFLICT(user_id, date) ${onConflict}`,
    args: [userId, date],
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

/** Additive only: setup never deletes or rewrites anyone's entries or goals. */
async function setUp(client: Client): Promise<Client> {
  await client.batch(SCHEMA, "write");
  const columns = await client.execute("PRAGMA table_info(log_entries)");
  // Databases created before meals existed lack the column; their entries become snacks.
  if (!columns.rows.some((column) => column.name === "meal")) {
    await client.execute("ALTER TABLE log_entries ADD COLUMN meal TEXT NOT NULL DEFAULT 'snack'");
  }
  // Entries from before accounts have no owner (NULL) until the first account claims them.
  if (!columns.rows.some((column) => column.name === "user_id")) {
    await client.execute("ALTER TABLE log_entries ADD COLUMN user_id INTEGER");
  }
  await client.batch(
    [
      "CREATE INDEX IF NOT EXISTS idx_log_entries_user_date ON log_entries(user_id, date)",
      // Entries saved without an owner after the first account exists (by an older
      // deployment still running during the switch to accounts) also go to that account.
      `UPDATE log_entries SET user_id = (SELECT MIN(id) FROM users)
       WHERE user_id IS NULL AND EXISTS (SELECT 1 FROM users)`,
      // Days logged before goal history existed get the current goals, the best guess available.
      `INSERT OR IGNORE INTO day_goals (date, calorie_goal, protein_goal)
       SELECT DISTINCT date, ${legacyGoalSql("calories")}, ${legacyGoalSql("protein")}
       FROM log_entries WHERE user_id IS NULL`,
      `INSERT OR IGNORE INTO user_day_goals (user_id, date, calorie_goal, protein_goal)
       SELECT DISTINCT e.user_id, e.date, ${currentGoalSql("calories", "e.user_id")}, ${currentGoalSql("protein", "e.user_id")}
       FROM log_entries e WHERE e.user_id IS NOT NULL`,
    ],
    "write",
  );
  return client;
}

// One connection per server process, reused across dev server hot reloads. The key
// carries a schema version: bump it when the schema changes, so a running dev server
// reconnects and runs the setup above instead of reusing a connection that skipped it.
const globalForDb = globalThis as unknown as { calorieDbV5?: Promise<Client> };

function getDb(): Promise<Client> {
  if (!globalForDb.calorieDbV5) {
    globalForDb.calorieDbV5 = Promise.resolve()
      .then(() => setUp(connect()))
      .catch((error) => {
        // Let the next request try again instead of caching the failure.
        globalForDb.calorieDbV5 = undefined;
        throw error;
      });
  }
  return globalForDb.calorieDbV5;
}

// ---------------------------------------------------------------------------
// Accounts and sessions

export type User = { id: number; email: string };
export type UserWithHash = User & { passwordHash: string };

/**
 * Creates an account. The very first account also claims everything logged
 * before accounts existed: unowned entries, the old goals and their day history.
 * Returns null if the email is already registered.
 */
export async function createUser(email: string, passwordHash: string): Promise<User | null> {
  const db = await getDb();
  // If sign-in was off until now, the data sits with the passwordless local
  // account; the first real sign-up takes that account over instead of starting empty.
  try {
    const taken = await db.execute({
      sql: `UPDATE users SET email = ?, password_hash = ?
            WHERE password_hash = '${LOCAL_PASSWORD_HASH}' AND id = (SELECT MIN(id) FROM users)
            RETURNING id, email`,
      args: [email, passwordHash],
    });
    if (taken.rows[0]) return { id: Number(taken.rows[0].id), email: String(taken.rows[0].email) };
  } catch (error) {
    if (String(error).includes("UNIQUE")) return null;
    throw error;
  }
  const isFirst = "(SELECT COUNT(*) FROM users) = 1";
  const newId = "(SELECT id FROM users WHERE email = ?1)";
  try {
    const [inserted] = await db.batch(
      [
        { sql: "INSERT INTO users (email, password_hash) VALUES (?1, ?2) RETURNING id, email", args: [email, passwordHash] },
        {
          sql: `UPDATE users SET
                  calorie_goal = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'calorie_goal'),
                  protein_goal = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'protein_goal')
                WHERE email = ?1 AND ${isFirst}`,
          args: [email],
        },
        { sql: `UPDATE log_entries SET user_id = ${newId} WHERE user_id IS NULL AND ${isFirst}`, args: [email] },
        {
          sql: `INSERT OR IGNORE INTO user_day_goals (user_id, date, calorie_goal, protein_goal)
                SELECT ${newId}, date, calorie_goal, protein_goal FROM day_goals WHERE ${isFirst}`,
          args: [email],
        },
      ],
      "write",
    );
    const row = inserted.rows[0];
    return { id: Number(row.id), email: String(row.email) };
  } catch (error) {
    if (String(error).includes("UNIQUE")) return null;
    throw error;
  }
}

/** Marks the passwordless account used while sign-in is off; no password can match it. */
const LOCAL_PASSWORD_HASH = "!local";
const LOCAL_EMAIL = "local";

/**
 * With sign-in off, everyone is the first account. If there are no accounts yet,
 * a passwordless local one is made (claiming the pre-accounts data, like any first
 * account); a later sign-up takes it over. See createUser.
 */
export async function getLocalUser(): Promise<User> {
  const db = await getDb();
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await db.execute("SELECT id, email FROM users ORDER BY id LIMIT 1");
    const row = result.rows[0];
    if (row) return { id: Number(row.id), email: String(row.email) };
    // Null only if a parallel request created it first; the loop then reads it.
    const created = await createUser(LOCAL_EMAIL, LOCAL_PASSWORD_HASH);
    if (created) return created;
  }
  throw new Error("Couldn't set up the local account.");
}

/** True for the first account ever created, the one that claimed the pre-accounts data. */
export async function isFirstUser(userId: number): Promise<boolean> {
  const db = await getDb();
  const result = await db.execute("SELECT MIN(id) AS id FROM users");
  return Number(result.rows[0]?.id) === userId;
}

export async function findUserByEmail(email: string): Promise<UserWithHash | null> {
  const db = await getDb();
  const result = await db.execute({ sql: "SELECT id, email, password_hash FROM users WHERE email = ?", args: [email] });
  const row = result.rows[0];
  return row ? { id: Number(row.id), email: String(row.email), passwordHash: String(row.password_hash) } : null;
}

/** Saves a session (by the hash of its token) and clears out this user's expired ones. */
export async function createSession(tokenHash: string, userId: number, expiresAt: Date): Promise<void> {
  const db = await getDb();
  await db.batch(
    [
      { sql: "DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?", args: [userId, new Date().toISOString()] },
      { sql: "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", args: [tokenHash, userId, expiresAt.toISOString()] },
    ],
    "write",
  );
}

/** The user a session belongs to, or null if it doesn't exist or has expired. */
export async function findSessionUser(tokenHash: string): Promise<User | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.id = ? AND s.expires_at > ?`,
    args: [tokenHash, new Date().toISOString()],
  });
  const row = result.rows[0];
  return row ? { id: Number(row.id), email: String(row.email) } : null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM sessions WHERE id = ?", args: [tokenHash] });
}

// ---------------------------------------------------------------------------
// Food log and goals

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

export async function listEntries(userId: number, date: string): Promise<LogEntry[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT ${ENTRY_COLUMNS} FROM log_entries WHERE user_id = ? AND date = ? ORDER BY id DESC`,
    args: [userId, date],
  });
  return result.rows.map(toEntry);
}

/** Inserts all items in one transaction, so a failure saves none of them. */
export async function addEntries(
  userId: number,
  date: string,
  meal: Meal,
  foodId: string,
  items: NutritionItem[],
): Promise<LogEntry[]> {
  const db = await getDb();
  const results = await db.batch(
    [
      ...items.map((item) => ({
        sql: `INSERT INTO log_entries (user_id, date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              RETURNING ${ENTRY_COLUMNS}`,
        args: [userId, date, foodId, meal, item.name, item.servingSize, item.calories, item.protein, item.carbs, item.fat],
      })),
      snapshotGoals(userId, date, "keep"),
    ],
    "write",
  );
  return results.slice(0, items.length).map((result) => toEntry(result.rows[0]));
}

export async function addEntry(userId: number, date: string, meal: Meal, food: Food): Promise<LogEntry> {
  return (await addEntries(userId, date, meal, food.id, [food]))[0];
}

/**
 * Puts a removed entry back with its original id, so it returns to the same
 * place in the log (entries are ordered by id). Returns null if the id is
 * already in use. created_at becomes the restore time; nothing reads it.
 */
export async function restoreEntry(userId: number, entry: LogEntry): Promise<LogEntry | null> {
  const db = await getDb();
  const [result] = await db.batch(
    [
      {
        sql: `INSERT INTO log_entries (id, user_id, date, food_id, meal, name, serving_size, calories, protein, carbs, fat)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO NOTHING
              RETURNING ${ENTRY_COLUMNS}`,
        args: [
          entry.id,
          userId,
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
      snapshotGoals(userId, entry.date, "keep"),
    ],
    "write",
  );
  return result.rows[0] ? toEntry(result.rows[0]) : null;
}

/** Moves one of the user's entries to another meal. Returns null if they have no such entry. */
export async function moveEntry(userId: number, id: number, meal: Meal): Promise<LogEntry | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE log_entries SET meal = ? WHERE id = ? AND user_id = ? RETURNING ${ENTRY_COLUMNS}`,
    args: [meal, id, userId],
  });
  return result.rows[0] ? toEntry(result.rows[0]) : null;
}

export async function deleteEntry(userId: number, id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db.execute({ sql: "DELETE FROM log_entries WHERE id = ? AND user_id = ?", args: [id, userId] });
  return result.rowsAffected > 0;
}

export async function getGoals(userId: number): Promise<Goals> {
  const db = await getDb();
  const result = await db.execute({ sql: "SELECT calorie_goal, protein_goal FROM users WHERE id = ?", args: [userId] });
  const row = result.rows[0];
  return {
    calories: row?.calorie_goal == null ? GOAL_LIMITS.calories.default : Number(row.calorie_goal),
    protein: row?.protein_goal == null ? GOAL_LIMITS.protein.default : Number(row.protein_goal),
  };
}

/**
 * Saves the goals given, leaving the others unchanged. With a date (the user's
 * today), that day's goal history is updated too, in the same transaction.
 */
export async function setGoals(userId: number, goals: Partial<Goals>, date?: string): Promise<void> {
  const db = await getDb();
  await db.batch(
    [
      ...(Object.entries(goals) as [GoalKind, number][]).map(([kind, value]) => ({
        sql: `UPDATE users SET ${GOAL_COLUMNS[kind]} = ? WHERE id = ?`,
        args: [value, userId],
      })),
      ...(date ? [snapshotGoals(userId, date, "replace")] : []),
    ],
    "write",
  );
}

/** The user's totals for each day with food logged from start to end (inclusive), oldest first. */
export async function listDayTotals(userId: number, start: string, end: string): Promise<DayTotals[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT e.date, COUNT(*) AS entries,
            SUM(e.calories) AS calories, SUM(e.protein) AS protein, SUM(e.carbs) AS carbs, SUM(e.fat) AS fat,
            g.calorie_goal AS calorieGoal, g.protein_goal AS proteinGoal
          FROM log_entries e
          LEFT JOIN user_day_goals g ON g.user_id = e.user_id AND g.date = e.date
          WHERE e.user_id = ? AND e.date BETWEEN ? AND ?
          GROUP BY e.date
          ORDER BY e.date`,
    args: [userId, start, end],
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
