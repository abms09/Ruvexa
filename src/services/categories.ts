import { db, Executor } from '../db/client';
import { nowTimestamp } from '../lib/dates';
import { Category, TransactionType } from '../lib/types';
import { validateCategoryName } from '../lib/validation';

interface CategoryRow {
  id: number;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_default: number;
}

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  type: r.type,
  icon: r.icon,
  color: r.color,
  isDefault: r.is_default === 1,
});

export class UserError extends Error {}

export async function listCategories(type?: TransactionType): Promise<Category[]> {
  const rows = type
    ? await db().all<CategoryRow>(
        'SELECT * FROM categories WHERE type = ? ORDER BY is_default DESC, name COLLATE NOCASE',
        [type],
      )
    : await db().all<CategoryRow>(
        'SELECT * FROM categories ORDER BY type DESC, is_default DESC, name COLLATE NOCASE',
      );
  return rows.map(toCategory);
}

export async function getCategory(id: number, ex: Executor = db()): Promise<Category | null> {
  const r = await ex.first<CategoryRow>('SELECT * FROM categories WHERE id = ?', [id]);
  return r ? toCategory(r) : null;
}

export async function countTransactionsForCategory(id: number): Promise<number> {
  const r = await db().first<{ n: number }>(
    'SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?',
    [id],
  );
  return r?.n ?? 0;
}

async function assertUniqueName(name: string, type: TransactionType, exceptId?: number) {
  const dup = await db().first<{ id: number }>(
    'SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND type = ? AND id != ?',
    [name, type, exceptId ?? -1],
  );
  if (dup) throw new UserError(`A ${type} category named "${name}" already exists`);
}

export interface CategoryInput {
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export async function createCategory(input: CategoryInput): Promise<number> {
  const err = validateCategoryName(input.name);
  if (err) throw new UserError(err);
  const name = input.name.trim();
  await assertUniqueName(name, input.type);
  const r = await db().run(
    `INSERT INTO categories (name, type, icon, color, is_default, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`,
    [name, input.type, input.icon, input.color, nowTimestamp()],
  );
  return r.lastInsertRowId;
}

/**
 * Updates a category's name, icon and colour. Works for both custom and built-in categories
 * (built-ins stay built-in, i.e. still cannot be deleted). The type never changes because
 * existing transactions depend on it.
 */
export async function updateCategory(
  id: number,
  input: Omit<CategoryInput, 'type'>,
): Promise<void> {
  const existing = await getCategory(id);
  if (!existing) throw new UserError('Category not found');
  const err = validateCategoryName(input.name);
  if (err) throw new UserError(err);
  const name = input.name.trim();
  await assertUniqueName(name, existing.type, id);
  await db().run('UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?', [
    name,
    input.icon,
    input.color,
    id,
  ]);
}

/**
 * Deletes a custom category. If transactions still use it, `reassignTo` must name another
 * category of the same type; the move + delete happen atomically in one transaction.
 * Any budget for the deleted category is removed.
 */
export async function deleteCategory(id: number, reassignTo?: number): Promise<void> {
  await db().transaction(async (tx) => {
    const cat = await getCategory(id, tx);
    if (!cat) throw new UserError('Category not found');
    if (cat.isDefault) throw new UserError('Default categories cannot be deleted');
    const used = await tx.first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?',
      [id],
    );
    if ((used?.n ?? 0) > 0) {
      if (reassignTo == null) {
        throw new UserError('This category has transactions. Choose a category to move them to.');
      }
      const target = await getCategory(reassignTo, tx);
      if (!target || target.id === id || target.type !== cat.type) {
        throw new UserError('Choose a different category of the same type');
      }
      await tx.run('UPDATE transactions SET category_id = ?, updated_at = ? WHERE category_id = ?', [
        reassignTo,
        nowTimestamp(),
        id,
      ]);
    }
    await tx.run('DELETE FROM budgets WHERE category_id = ?', [id]);
    await tx.run('DELETE FROM categories WHERE id = ?', [id]);
  });
}
