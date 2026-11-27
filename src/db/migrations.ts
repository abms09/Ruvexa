import { nowTimestamp } from '../lib/dates';
import { Database, Executor } from './client';
import { DEFAULT_CATEGORIES } from './seed';

/**
 * Ordered schema migrations. The applied version is tracked with PRAGMA user_version.
 * To change the schema later, append a new migration — never edit an existing one.
 */
const MIGRATIONS: ((tx: Executor) => Promise<void>)[] = [
  // v1 — initial schema
  async (tx) => {
    await tx.exec(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('income','expense')),
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_name_type
        ON categories (name COLLATE NOCASE, type);

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL CHECK (type IN ('income','expense')),
        amount INTEGER NOT NULL CHECK (amount > 0),
        category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','upi','card','bank_transfer')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (date);
      CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions (category_id);

      CREATE TABLE IF NOT EXISTS budgets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL CHECK (amount > 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_category
        ON budgets (COALESCE(category_id, 0));

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    await seedDefaultCategories(tx);
  },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function seedDefaultCategories(tx: Executor) {
  const now = nowTimestamp();
  for (const c of DEFAULT_CATEGORIES) {
    await tx.run(
      `INSERT OR IGNORE INTO categories (name, type, icon, color, is_default, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [c.name, c.type, c.icon, c.color, now],
    );
  }
}

export async function migrate(database: Database): Promise<void> {
  await database.exec('PRAGMA foreign_keys = ON;');
  const row = await database.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > SCHEMA_VERSION) {
    throw new Error(
      `Database version ${current} is newer than this app supports (${SCHEMA_VERSION}). Please update Ruvexa.`,
    );
  }
  for (let v = current; v < SCHEMA_VERSION; v++) {
    await database.transaction(async (tx) => {
      await MIGRATIONS[v](tx);
      // PRAGMA cannot be parameterised; v is an internal integer.
      await tx.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
