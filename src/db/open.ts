import * as SQLite from 'expo-sqlite';
import { Database, Executor, SqlValue } from './client';

const DB_NAME = 'ruvexa.db';
const CONNECTION_PRAGMAS = 'PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;';

function wrap(conn: SQLite.SQLiteDatabase): Executor {
  return {
    async run(sql: string, params: SqlValue[] = []) {
      const r = await conn.runAsync(sql, params);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    all<T>(sql: string, params: SqlValue[] = []) {
      return conn.getAllAsync<T>(sql, params);
    },
    first<T>(sql: string, params: SqlValue[] = []) {
      return conn.getFirstAsync<T>(sql, params);
    },
    exec(sql: string) {
      return conn.execAsync(sql);
    },
  };
}

/** Opens the persistent on-device SQLite database (stored in the app's private files). */
export async function openDatabase(): Promise<Database> {
  const conn = await SQLite.openDatabaseAsync(DB_NAME);
  await conn.execAsync(`PRAGMA journal_mode = WAL; ${CONNECTION_PRAGMAS}`);
  const base = wrap(conn);

  // Transactions are serialised and run on their own connection, so no other query can
  // interleave with them. Foreign keys are enabled on that connection *before* BEGIN
  // (SQLite ignores the pragma inside a transaction). Any thrown error rolls everything back.
  let queue: Promise<unknown> = Promise.resolve();

  async function runTransaction<T>(task: (tx: Executor) => Promise<T>): Promise<T> {
    const txConn = await SQLite.openDatabaseAsync(DB_NAME, { useNewConnection: true });
    try {
      await txConn.execAsync(CONNECTION_PRAGMAS);
      await txConn.execAsync('BEGIN IMMEDIATE');
      try {
        const result = await task(wrap(txConn));
        await txConn.execAsync('COMMIT');
        return result;
      } catch (e) {
        try {
          await txConn.execAsync('ROLLBACK');
        } catch {
          // SQLite may already have rolled back; keep the original error.
        }
        throw e;
      }
    } finally {
      await txConn.closeAsync().catch(() => {});
    }
  }

  return {
    ...base,
    transaction<T>(task: (tx: Executor) => Promise<T>): Promise<T> {
      const p = queue.then(() => runTransaction(task));
      queue = p.catch(() => {});
      return p;
    },
  };
}
