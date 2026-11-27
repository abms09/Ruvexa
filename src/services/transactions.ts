import { db, SqlValue } from '../db/client';
import { DateRange, nowTimestamp } from '../lib/dates';
import { TransactionType, TransactionWithCategory, PaymentMethod } from '../lib/types';
import { TransactionInput } from '../lib/validation';
import { getCategory, UserError } from './categories';

interface TxRow {
  id: number;
  type: TransactionType;
  amount: number;
  category_id: number;
  date: string;
  description: string;
  payment_method: PaymentMethod;
  created_at: string;
  updated_at: string;
  category_name: string;
  category_icon: string;
  category_color: string;
}

const toTx = (r: TxRow): TransactionWithCategory => ({
  id: r.id,
  type: r.type,
  amount: r.amount,
  categoryId: r.category_id,
  date: r.date,
  description: r.description,
  paymentMethod: r.payment_method,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  categoryName: r.category_name,
  categoryIcon: r.category_icon,
  categoryColor: r.category_color,
});

const SELECT = `
  SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
  FROM transactions t JOIN categories c ON c.id = t.category_id`;

export interface TransactionFilter {
  search?: string;
  type?: TransactionType;
  categoryId?: number;
  range?: DateRange;
  sort?: 'newest' | 'oldest';
  limit?: number;
}

/** WHERE clause shared by the list and its summary, so both always match the same rows. */
function buildWhere(f: TransactionFilter): { clause: string; params: SqlValue[] } {
  const where: string[] = [];
  const params: SqlValue[] = [];
  if (f.type) {
    where.push('t.type = ?');
    params.push(f.type);
  }
  if (f.categoryId != null) {
    where.push('t.category_id = ?');
    params.push(f.categoryId);
  }
  if (f.range) {
    where.push('t.date BETWEEN ? AND ?');
    params.push(f.range.start, f.range.end);
  }
  const q = f.search?.trim();
  if (q) {
    // Escape LIKE wildcards so user input is matched literally.
    const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
    where.push(
      `(t.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR CAST(t.amount / 100 AS TEXT) LIKE ? ESCAPE '\\')`,
    );
    params.push(like, like, like);
  }
  return { clause: where.length ? ' WHERE ' + where.join(' AND ') : '', params };
}

export async function listTransactions(f: TransactionFilter = {}): Promise<TransactionWithCategory[]> {
  const { clause, params } = buildWhere(f);
  const dir = f.sort === 'oldest' ? 'ASC' : 'DESC';
  let sql = `${SELECT}${clause}
    ORDER BY t.date ${dir}, t.created_at ${dir}, t.id ${dir}`;
  if (f.limit) {
    sql += ' LIMIT ?';
    params.push(f.limit);
  }
  return (await db().all<TxRow>(sql, params)).map(toTx);
}

export interface TransactionSummary {
  count: number;
  income: number;
  expense: number;
}

/** Count and totals for a filter — lets the Activity screen load rows page by page. */
export async function summarizeTransactions(f: TransactionFilter = {}): Promise<TransactionSummary> {
  const { clause, params } = buildWhere(f);
  const r = await db().first<{ count: number; income: number | null; expense: number | null }>(
    `SELECT COUNT(*) AS count,
       SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) AS income,
       SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) AS expense
     FROM transactions t JOIN categories c ON c.id = t.category_id${clause}`,
    params,
  );
  return { count: r?.count ?? 0, income: r?.income ?? 0, expense: r?.expense ?? 0 };
}

export async function getTransaction(id: number): Promise<TransactionWithCategory | null> {
  const r = await db().first<TxRow>(`${SELECT} WHERE t.id = ?`, [id]);
  return r ? toTx(r) : null;
}

async function assertCategoryMatches(input: TransactionInput) {
  const cat = await getCategory(input.categoryId);
  if (!cat) throw new UserError('The selected category no longer exists');
  if (cat.type !== input.type) throw new UserError('Category does not match the transaction type');
}

export async function createTransaction(input: TransactionInput): Promise<number> {
  await assertCategoryMatches(input);
  const now = nowTimestamp();
  const r = await db().run(
    `INSERT INTO transactions (type, amount, category_id, date, description, payment_method, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.type, input.amount, input.categoryId, input.date, input.description, input.paymentMethod, now, now],
  );
  return r.lastInsertRowId;
}

export async function updateTransaction(id: number, input: TransactionInput): Promise<void> {
  await assertCategoryMatches(input);
  const r = await db().run(
    `UPDATE transactions SET type = ?, amount = ?, category_id = ?, date = ?, description = ?,
       payment_method = ?, updated_at = ? WHERE id = ?`,
    [input.type, input.amount, input.categoryId, input.date, input.description, input.paymentMethod, nowTimestamp(), id],
  );
  if (r.changes === 0) throw new UserError('Transaction not found');
}

export async function deleteTransaction(id: number): Promise<void> {
  await db().run('DELETE FROM transactions WHERE id = ?', [id]);
}

export interface Totals {
  income: number;
  expense: number;
}

export async function getTotals(range?: DateRange): Promise<Totals> {
  const r = await db().first<{ income: number | null; expense: number | null }>(
    `SELECT
       SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
     FROM transactions ${range ? 'WHERE date BETWEEN ? AND ?' : ''}`,
    range ? [range.start, range.end] : [],
  );
  return { income: r?.income ?? 0, expense: r?.expense ?? 0 };
}
