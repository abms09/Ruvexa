import { db } from '../db/client';
import { seedDefaultCategories } from '../db/migrations';
import { BACKUP_FORMAT, BACKUP_VERSION, BackupFile, parseBackup } from '../lib/backupFormat';
import { nowTimestamp } from '../lib/dates';
import { PaymentMethod, TransactionType } from '../lib/types';

/** Reads every user record from the database into a backup object. */
export async function buildBackup(): Promise<BackupFile> {
  const d = db();
  const [cats, txs, budgets, settings] = await Promise.all([
    d.all<{ id: number; name: string; type: TransactionType; icon: string; color: string; is_default: number }>(
      'SELECT id, name, type, icon, color, is_default FROM categories ORDER BY id',
    ),
    d.all<{
      id: number; type: TransactionType; amount: number; category_id: number; date: string;
      description: string; payment_method: PaymentMethod; created_at: string; updated_at: string;
    }>('SELECT * FROM transactions ORDER BY id'),
    d.all<{ id: number; category_id: number | null; amount: number }>(
      'SELECT id, category_id, amount FROM budgets ORDER BY id',
    ),
    d.all<{ key: string; value: string }>('SELECT key, value FROM settings'),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: 'Ruvexa',
    exportedAt: nowTimestamp(),
    currency: 'INR',
    data: {
      categories: cats.map((c) => ({
        id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, isDefault: c.is_default === 1,
      })),
      transactions: txs.map((t) => ({
        id: t.id, type: t.type, amount: t.amount, categoryId: t.category_id, date: t.date,
        description: t.description, paymentMethod: t.payment_method,
        createdAt: t.created_at, updatedAt: t.updated_at,
      })),
      budgets: budgets.map((b) => ({ id: b.id, categoryId: b.category_id, amount: b.amount })),
      settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    },
  };
}

export function backupSummary(b: BackupFile) {
  return {
    transactions: b.data.transactions.length,
    categories: b.data.categories.length,
    budgets: b.data.budgets.length,
    exportedAt: b.exportedAt,
  };
}

/**
 * Replaces ALL current data with the backup's data. Runs in a single exclusive transaction:
 * if anything fails, SQLite rolls back and the existing data stays untouched.
 */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.run('DELETE FROM transactions');
    await tx.run('DELETE FROM budgets');
    await tx.run('DELETE FROM categories');
    await tx.run('DELETE FROM settings');
    const now = nowTimestamp();
    for (const c of backup.data.categories) {
      await tx.run(
        'INSERT INTO categories (id, name, type, icon, color, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [c.id, c.name, c.type, c.icon, c.color, c.isDefault ? 1 : 0, now],
      );
    }
    for (const t of backup.data.transactions) {
      await tx.run(
        `INSERT INTO transactions (id, type, amount, category_id, date, description, payment_method, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [t.id, t.type, t.amount, t.categoryId, t.date, t.description, t.paymentMethod, t.createdAt, t.updatedAt],
      );
    }
    for (const b of backup.data.budgets) {
      await tx.run('INSERT INTO budgets (id, category_id, amount, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
        b.id, b.categoryId, b.amount, now, now,
      ]);
    }
    for (const [k, v] of Object.entries(backup.data.settings)) {
      await tx.run('INSERT INTO settings (key, value) VALUES (?, ?)', [k, v]);
    }
    // Backups made by Ruvexa always contain the built-in categories (possibly renamed by the
    // user), so only re-create them when a backup has none at all. Seeding by name otherwise
    // would bring back e.g. "Food" next to a built-in the user renamed to "Groceries".
    if (!backup.data.categories.some((c) => c.isDefault)) {
      await seedDefaultCategories(tx);
    }
  });
}

/** Validates then restores. Convenience for callers holding raw file text. */
export async function restoreFromText(text: string): Promise<void> {
  await restoreBackup(parseBackup(text));
}

/** Deletes all transactions; keeps categories, budgets and settings. */
export async function clearTransactions(): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.run('DELETE FROM transactions');
  });
}

/** Resets the app to a fresh install state (default categories only). */
export async function resetAllData(): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.run('DELETE FROM transactions');
    await tx.run('DELETE FROM budgets');
    await tx.run('DELETE FROM categories');
    await tx.run('DELETE FROM settings');
    await seedDefaultCategories(tx);
  });
}
