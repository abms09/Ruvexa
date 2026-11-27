import { DatabaseSync } from 'node:sqlite';
import { Database, Executor, setDatabase, SqlValue } from '../src/db/client';
import { migrate } from '../src/db/migrations';

/** Node SQLite adapter implementing the same interface the app uses with expo-sqlite. */
export function createNodeDatabase(path = ':memory:'): { database: Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: Executor = {
    async run(sql: string, params: SqlValue[] = []) {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return raw.prepare(sql).all(...params) as T[];
    },
    async first<T>(sql: string, params: SqlValue[] = []) {
      return (raw.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async exec(sql: string) {
      raw.exec(sql);
    },
  };
  const database: Database = {
    ...exec,
    async transaction(task) {
      raw.exec('BEGIN EXCLUSIVE');
      try {
        const result = await task(exec);
        raw.exec('COMMIT');
        return result;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { database, raw };
}

export async function freshDb(path?: string) {
  const { database, raw } = createNodeDatabase(path);
  setDatabase(database);
  await migrate(database);
  return { database, raw };
}
