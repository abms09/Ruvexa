import { db } from '../db/client';
import { DateRange, monthRange, nowTimestamp } from '../lib/dates';
import { Budget } from '../lib/types';
import { getCategory, UserError } from './categories';

export interface BudgetProgress {
  id: number;
  categoryId: number | null;
  name: string;
  icon: string;
  color: string;
  limit: number;
  spent: number;
  remaining: number; // negative when exceeded
  ratio: number; // spent / limit
  exceeded: boolean;
}

/** Pure calculation shared by every screen that shows budget progress. */
export function computeProgress(limit: number, spent: number) {
  const remaining = limit - spent;
  return { remaining, ratio: limit > 0 ? spent / limit : 0, exceeded: spent > limit };
}

export async function listBudgets(): Promise<Budget[]> {
  const rows = await db().all<{ id: number; category_id: number | null; amount: number }>(
    'SELECT id, category_id, amount FROM budgets ORDER BY category_id IS NOT NULL, id',
  );
  return rows.map((r) => ({ id: r.id, categoryId: r.category_id, amount: r.amount }));
}

/**
 * Creates or replaces the monthly budget for a category (or overall when categoryId is null).
 * Budgets are recurring: the same limit applies to every month.
 */
export async function setBudget(categoryId: number | null, amount: number): Promise<void> {
  if (!Number.isInteger(amount) || amount <= 0) throw new UserError('Budget must be greater than 0');
  if (categoryId != null) {
    const cat = await getCategory(categoryId);
    if (!cat) throw new UserError('Category not found');
    if (cat.type !== 'expense') throw new UserError('Budgets can only be set for expense categories');
  }
  const now = nowTimestamp();
  const existing = await db().first<{ id: number }>(
    'SELECT id FROM budgets WHERE COALESCE(category_id, 0) = ?',
    [categoryId ?? 0],
  );
  if (existing) {
    await db().run('UPDATE budgets SET amount = ?, updated_at = ? WHERE id = ?', [amount, now, existing.id]);
  } else {
    await db().run(
      'INSERT INTO budgets (category_id, amount, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [categoryId, amount, now, now],
    );
  }
}

export async function deleteBudget(id: number): Promise<void> {
  await db().run('DELETE FROM budgets WHERE id = ?', [id]);
}

/** Budget progress for the given month range. The overall budget (if any) comes first. */
export async function getBudgetProgress(range: DateRange): Promise<BudgetProgress[]> {
  const rows = await db().all<{
    id: number;
    category_id: number | null;
    amount: number;
    name: string | null;
    icon: string | null;
    color: string | null;
    spent: number | null;
  }>(
    `SELECT b.id, b.category_id, b.amount, c.name, c.icon, c.color,
       (SELECT SUM(t.amount) FROM transactions t
          WHERE t.type = 'expense' AND t.date BETWEEN ? AND ?
            AND (b.category_id IS NULL OR t.category_id = b.category_id)) AS spent
     FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
     ORDER BY b.category_id IS NOT NULL, c.name COLLATE NOCASE`,
    [range.start, range.end],
  );
  return rows.map((r) => {
    const spent = r.spent ?? 0;
    return {
      id: r.id,
      categoryId: r.category_id,
      name: r.category_id == null ? 'Overall budget' : (r.name ?? 'Unknown'),
      icon: r.category_id == null ? 'wallet' : (r.icon ?? 'help'),
      color: r.color ?? '#4F46E5',
      limit: r.amount,
      spent,
      ...computeProgress(r.amount, spent),
    };
  });
}

export const BUDGET_WARNING_RATIO = 0.8;

export type BudgetAlertLevel = 'warning' | 'exceeded';

/**
 * Which threshold (if any) a new expense pushed a budget across. Only *crossing* counts, so
 * the user is not nagged on every expense once a budget is already at 80% or over.
 */
export function crossedBudgetThreshold(limit: number, before: number, after: number): BudgetAlertLevel | null {
  if (limit <= 0 || after <= before) return null;
  if (before <= limit && after > limit) return 'exceeded';
  const warnAt = limit * BUDGET_WARNING_RATIO;
  if (before < warnAt && after >= warnAt && after <= limit) return 'warning';
  return null;
}

export interface BudgetAlert {
  level: BudgetAlertLevel;
  name: string;
  limit: number;
  spent: number;
  remaining: number;
  ratio: number;
}

/**
 * Budget alerts caused by a just-saved expense (call after it is stored). Checks the overall
 * budget and the expense's category budget for the month of the expense's date.
 */
export async function getBudgetAlertsForExpense(expense: {
  type: 'income' | 'expense';
  amount: number;
  categoryId: number;
  date: string;
}): Promise<BudgetAlert[]> {
  if (expense.type !== 'expense') return [];
  const progress = await getBudgetProgress(monthRange(expense.date));
  const alerts: BudgetAlert[] = [];
  for (const b of progress) {
    if (b.categoryId !== null && b.categoryId !== expense.categoryId) continue;
    const level = crossedBudgetThreshold(b.limit, b.spent - expense.amount, b.spent);
    if (level) {
      alerts.push({ level, name: b.name, limit: b.limit, spent: b.spent, remaining: b.remaining, ratio: b.ratio });
    }
  }
  return alerts;
}
