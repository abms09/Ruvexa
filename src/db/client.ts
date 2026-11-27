/**
 * Thin, platform-agnostic database interface. The app plugs in expo-sqlite (see ./open.ts);
 * the test suite plugs in Node's built-in SQLite. Services depend only on this file.
 */
export type SqlValue = string | number | null;

export interface Executor {
  run(sql: string, params?: SqlValue[]): Promise<{ lastInsertRowId: number; changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  exec(sql: string): Promise<void>;
}

export interface Database extends Executor {
  /** Runs `task` inside an exclusive transaction; rolls back if it throws. */
  transaction<T>(task: (tx: Executor) => Promise<T>): Promise<T>;
}

let current: Database | null = null;

export function setDatabase(db: Database | null) {
  current = db;
}

export function db(): Database {
  if (!current) throw new Error('Database is not initialised yet');
  return current;
}
