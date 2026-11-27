import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import { setDatabase } from '../src/db/client';
import { migrate, SCHEMA_VERSION } from '../src/db/migrations';
import { BackupValidationError, parseBackup } from '../src/lib/backupFormat';
import { addMonths, monthGrid, monthRange, monthStart, weekRange } from '../src/lib/dates';
import { formatINR, parseAmountToPaise } from '../src/lib/money';
import { validateTransactionForm } from '../src/lib/validation';
import { buildBackup, resetAllData, restoreBackup } from '../src/services/backup';
import {
  crossedBudgetThreshold, deleteBudget, getBudgetAlertsForExpense, getBudgetProgress, listBudgets, setBudget,
} from '../src/services/budgets';
import {
  createCategory, deleteCategory, listCategories, updateCategory, UserError,
} from '../src/services/categories';
import { compareSpending, getMonthlySeries, getReport } from '../src/services/reports';
import { getThemePreference, getUserName, setThemePreference, setUserName } from '../src/services/settings';
import {
  createTransaction, deleteTransaction, getTotals, listTransactions, summarizeTransactions, updateTransaction,
} from '../src/services/transactions';
import { createNodeDatabase, freshDb } from './helpers';

async function cat(name: string, type: 'income' | 'expense' = 'expense') {
  const c = (await listCategories(type)).find((x) => x.name === name);
  assert.ok(c, `category ${name} exists`);
  return c!;
}

async function add(type: 'income' | 'expense', rupees: number, category: string, date: string, description = '') {
  const c = await cat(category, type);
  return createTransaction({
    type, amount: rupees * 100, categoryId: c.id, date, description, paymentMethod: 'upi',
  });
}

describe('money & dates', () => {
  test('INR formatting uses Indian grouping', () => {
    assert.equal(formatINR(12345650), '₹1,23,456.50');
    assert.equal(formatINR(-5000), '-₹50');
    assert.equal(formatINR(100), '₹1');
    assert.equal(formatINR(250000000, { compact: true }), '₹25 L');
  });
  test('amount parsing avoids float errors and rejects bad input', () => {
    assert.equal(parseAmountToPaise('0.1'), 10);
    assert.equal(parseAmountToPaise('1,250.55'), 125055);
    assert.equal(parseAmountToPaise('19.99'), 1999);
    assert.equal(parseAmountToPaise('0'), null);
    assert.equal(parseAmountToPaise('-5'), null);
    assert.equal(parseAmountToPaise('1.234'), null);
    assert.equal(parseAmountToPaise('abc'), null);
  });
  test('date ranges', () => {
    assert.deepEqual(monthRange('2024-02-15'), { start: '2024-02-01', end: '2024-02-29' });
    assert.deepEqual(weekRange('2025-03-05'), { start: '2025-03-03', end: '2025-03-09' }); // Wed → Mon..Sun
    assert.deepEqual(weekRange('2025-03-09'), { start: '2025-03-03', end: '2025-03-09' }); // Sunday
    assert.equal(addMonths('2025-01-31', 1), '2025-02-28');
    // Calendar grid: 6 full Monday-first weeks covering the month.
    const g = monthGrid('2025-02-14'); // Feb 2025 starts on a Saturday
    assert.equal(monthStart('2025-02-14'), '2025-02-01');
    assert.equal(g.length, 42);
    assert.equal(g[0], '2025-01-27'); // Monday before 1 Feb
    assert.equal(g[5], '2025-02-01');
    assert.equal(g[41], '2025-03-09');
    assert.ok(monthGrid('2024-09-30').includes('2024-09-30')); // Sep 2024: 1st is Sunday → needs 6 rows
  });
  test('transaction form validation', () => {
    const bad = validateTransactionForm({
      type: 'expense', amount: '', categoryId: null, date: '2025-02-30', description: '', paymentMethod: null,
    });
    assert.ok(bad.errors.amount && bad.errors.categoryId && bad.errors.date && bad.errors.paymentMethod);
    const ok = validateTransactionForm({
      type: 'income', amount: '1000.5', categoryId: 3, date: '2025-02-28', description: '  hi ', paymentMethod: 'cash',
    });
    assert.deepEqual(ok.value, {
      type: 'income', amount: 100050, categoryId: 3, date: '2025-02-28', description: 'hi', paymentMethod: 'cash',
    });
  });
});

describe('database', () => {
  beforeEach(async () => {
    await freshDb();
  });

  test('migrations create schema and seed default categories', async () => {
    const all = await listCategories();
    assert.equal(all.filter((c) => c.type === 'expense').length, 9);
    assert.equal(all.filter((c) => c.type === 'income').length, 5);
    assert.ok(all.every((c) => c.isDefault));
  });

  test('income and expenses update the balance; edit and delete recalculate', async () => {
    const salary = await add('income', 50000, 'Salary', '2025-03-01');
    const food = await add('expense', 1200, 'Food', '2025-03-02');
    await add('expense', 800, 'Transport', '2025-03-03');
    let t = await getTotals();
    assert.deepEqual(t, { income: 5000000, expense: 200000 });
    assert.equal(t.income - t.expense, 4800000);

    const foodCat = await cat('Food');
    await updateTransaction(food, {
      type: 'expense', amount: 150000, categoryId: foodCat.id, date: '2025-03-02', description: 'x', paymentMethod: 'card',
    });
    t = await getTotals();
    assert.equal(t.expense, 230000);

    await deleteTransaction(salary);
    t = await getTotals();
    assert.deepEqual(t, { income: 0, expense: 230000 });
  });

  test('rejects mismatched category type', async () => {
    const salary = await cat('Salary', 'income');
    await assert.rejects(
      createTransaction({ type: 'expense', amount: 100, categoryId: salary.id, date: '2025-01-01', description: '', paymentMethod: 'cash' }),
      UserError,
    );
  });

  test('filters: type, category, date, search and sort', async () => {
    await add('income', 50000, 'Salary', '2025-03-01', 'March salary');
    await add('expense', 1200, 'Food', '2025-03-02', 'Dinner 50% off');
    await add('expense', 800, 'Transport', '2025-04-03', 'Metro card');
    const food = await cat('Food');

    assert.equal((await listTransactions({ type: 'expense' })).length, 2);
    assert.equal((await listTransactions({ categoryId: food.id })).length, 1);
    assert.equal((await listTransactions({ range: monthRange('2025-03-10') })).length, 2);
    assert.equal((await listTransactions({ search: 'metro' })).length, 1);
    assert.equal((await listTransactions({ search: 'food' })).length, 1); // by category name
    assert.equal((await listTransactions({ search: '50%' })).length, 1); // wildcard escaped
    assert.equal((await listTransactions({ search: '%' })).length, 1);
    const newest = await listTransactions({ sort: 'newest' });
    const oldest = await listTransactions({ sort: 'oldest' });
    assert.equal(newest[0].date, '2025-04-03');
    assert.equal(oldest[0].date, '2025-03-01');
  });

  test('paging: pages follow the full list in order and the summary covers every row', async () => {
    for (let i = 1; i <= 25; i++) {
      await add(i % 5 ? 'expense' : 'income', i * 10, i % 5 ? 'Food' : 'Salary', `2025-03-${String(i).padStart(2, '0')}`, `item ${i}`);
    }
    const full = await listTransactions({ sort: 'newest' });
    const page1 = await listTransactions({ sort: 'newest', limit: 10 });
    const page2 = await listTransactions({ sort: 'newest', limit: 20 });
    assert.deepEqual(page1.map((t) => t.id), full.slice(0, 10).map((t) => t.id));
    assert.deepEqual(page2.map((t) => t.id), full.slice(0, 20).map((t) => t.id));

    const sum = await summarizeTransactions({});
    assert.equal(sum.count, 25);
    assert.equal(sum.income, full.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0));
    assert.equal(sum.expense, full.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0));

    // Same filters → same rows in the list and the summary.
    const f = { type: 'expense' as const, search: 'item 1', range: { start: '2025-03-01', end: '2025-03-15' } };
    const rows = await listTransactions(f);
    const s2 = await summarizeTransactions(f);
    assert.equal(s2.count, rows.length);
    assert.equal(s2.expense, rows.reduce((a, t) => a + t.amount, 0));
    assert.equal(s2.income, 0);
  });

  test('custom categories: create, duplicate check, edit, safe delete with reassignment', async () => {
    const id = await createCategory({ name: 'Pets', type: 'expense', icon: 'paw', color: '#F97316' });
    await assert.rejects(createCategory({ name: 'pets', type: 'expense', icon: 'paw', color: '#F97316' }), UserError);
    await updateCategory(id, { name: 'Pet care', icon: 'paw', color: '#EC4899' });
    const food = await cat('Food');
    await assert.rejects(deleteCategory(food.id), /Default/);

    const pc = await cat('Pet care');
    await createTransaction({ type: 'expense', amount: 5000, categoryId: pc.id, date: '2025-03-01', description: '', paymentMethod: 'cash' });
    await setBudget(pc.id, 100000);
    await assert.rejects(deleteCategory(pc.id), /move them/);
    const salary = await cat('Salary', 'income');
    await assert.rejects(deleteCategory(pc.id, salary.id), /same type/);
    await deleteCategory(pc.id, food.id);
    const txs = await listTransactions();
    assert.equal(txs[0].categoryId, food.id);
    assert.equal((await listBudgets()).length, 0);
  });

  test('built-in categories can be renamed/restyled but not deleted', async () => {
    const food = await cat('Food');
    await add('expense', 300, 'Food', '2025-03-01');
    await updateCategory(food.id, { name: 'Groceries', icon: 'cart', color: '#22C55E' });
    const renamed = (await listCategories('expense')).find((c) => c.id === food.id)!;
    assert.equal(renamed.name, 'Groceries');
    assert.equal(renamed.icon, 'cart');
    assert.equal(renamed.isDefault, true);
    assert.equal((await listTransactions())[0].categoryName, 'Groceries'); // transactions follow
    await assert.rejects(updateCategory(food.id, { name: 'transport', icon: 'cart', color: '#22C55E' }), /already exists/);
    await assert.rejects(deleteCategory(food.id), /Default/);
  });

  test('budgets: overall + category progress, exceeded flag, update and delete', async () => {
    const food = await cat('Food');
    await setBudget(null, 1000000); // ₹10,000 overall
    await setBudget(food.id, 300000); // ₹3,000 food
    await setBudget(food.id, 200000); // update, not duplicate
    assert.equal((await listBudgets()).length, 2);
    await assert.rejects(setBudget((await cat('Salary', 'income')).id, 100), /expense/);

    await add('expense', 2500, 'Food', '2025-03-05');
    await add('expense', 1000, 'Transport', '2025-03-06');
    await add('expense', 9999, 'Food', '2025-02-27'); // other month
    await add('income', 50000, 'Salary', '2025-03-01'); // income ignored

    const progress = await getBudgetProgress(monthRange('2025-03-01'));
    const overall = progress[0];
    assert.equal(overall.categoryId, null);
    assert.equal(overall.spent, 350000);
    assert.equal(overall.remaining, 650000);
    assert.equal(overall.exceeded, false);
    const foodP = progress.find((p) => p.categoryId === food.id)!;
    assert.equal(foodP.spent, 250000);
    assert.equal(foodP.remaining, -50000);
    assert.equal(foodP.exceeded, true);

    await deleteBudget(foodP.id);
    assert.equal((await listBudgets()).length, 1);
  });

  test('budget alerts fire only when an expense crosses 80% or 100%', async () => {
    assert.equal(crossedBudgetThreshold(1000, 700, 790), null);
    assert.equal(crossedBudgetThreshold(1000, 700, 800), 'warning');
    assert.equal(crossedBudgetThreshold(1000, 850, 900), null); // already past 80%
    assert.equal(crossedBudgetThreshold(1000, 900, 1000), null); // exactly at limit is not over
    assert.equal(crossedBudgetThreshold(1000, 900, 1001), 'exceeded');
    assert.equal(crossedBudgetThreshold(1000, 100, 1500), 'exceeded'); // jumps straight over
    assert.equal(crossedBudgetThreshold(1000, 1200, 1300), null); // already over

    const food = await cat('Food');
    await setBudget(null, 1000000); // ₹10,000 overall
    await setBudget(food.id, 300000); // ₹3,000 food
    const save = async (rupees: number, category: string, date = '2025-03-10') => {
      const c = await cat(category);
      const input = { type: 'expense' as const, amount: rupees * 100, categoryId: c.id, date, description: '', paymentMethod: 'upi' as const };
      await createTransaction(input);
      return getBudgetAlertsForExpense(input);
    };
    assert.deepEqual(await save(2000, 'Food'), []); // 67% food, 20% overall
    const warn = await save(500, 'Food'); // food 83%
    assert.equal(warn.length, 1);
    assert.equal(warn[0].level, 'warning');
    assert.equal(warn[0].remaining, 50000);
    assert.deepEqual(await save(100, 'Food'), []); // still under, already warned
    const over = await save(1000, 'Food'); // food ₹3,600 > ₹3,000
    assert.equal(over[0].level, 'exceeded');
    assert.equal(over[0].remaining, -60000);
    const overall = await save(5000, 'Transport'); // overall ₹8,600 → crosses 80%
    assert.deepEqual(overall.map((a) => [a.name, a.level]), [['Overall budget', 'warning']]);
    // April starts fresh: ₹9,000 food crosses the food limit and 80% of the overall budget.
    const april = await save(9000, 'Food', '2025-04-02');
    assert.deepEqual(april.map((x) => [x.name, x.level]), [['Overall budget', 'warning'], ['Food', 'exceeded']]);
    assert.deepEqual(await getBudgetAlertsForExpense({ type: 'income', amount: 1, categoryId: food.id, date: '2025-03-10' }), []);
  });

  test('reports: payment-method split and comparison with the previous period', async () => {
    const food = await cat('Food');
    const pay = (rupees: number, method: 'cash' | 'upi' | 'card' | 'bank_transfer', date: string) =>
      createTransaction({ type: 'expense', amount: rupees * 100, categoryId: food.id, date, description: '', paymentMethod: method });
    await pay(600, 'upi', '2025-03-02');
    await pay(300, 'cash', '2025-03-03');
    await pay(100, 'card', '2025-03-04');
    await pay(500, 'upi', '2025-02-10'); // previous month
    await add('income', 1000, 'Salary', '2025-03-01'); // income ignored in split

    const r = await getReport('monthly', '2025-03-15');
    assert.deepEqual(r.paymentBreakdown.map((p) => [p.method, p.amount, p.share]), [
      ['upi', 60000, 0.6], ['cash', 30000, 0.3], ['card', 10000, 0.1],
    ]);
    assert.deepEqual(r.previousRange, { start: '2025-02-01', end: '2025-02-28' });
    assert.equal(r.previous.expense, 50000);
    assert.deepEqual(compareSpending(r.totals.expense, r.previous.expense), { direction: 'more', difference: 50000, ratio: 1 });

    const w = await getReport('weekly', '2025-03-05');
    assert.deepEqual(w.previousRange, { start: '2025-02-24', end: '2025-03-02' });
    const d = await getReport('daily', '2025-03-03');
    assert.equal(d.previous.expense, 60000);

    assert.deepEqual(compareSpending(880, 1000), { direction: 'less', difference: 120, ratio: 0.12 });
    assert.equal(compareSpending(1001, 1000).direction, 'same');
    assert.equal(compareSpending(500, 0).direction, 'no-previous');
    assert.equal(compareSpending(0, 0).direction, 'same');
  });

  test('reports: totals, breakdown and trends are accurate', async () => {
    await add('income', 40000, 'Salary', '2025-03-01');
    await add('expense', 300, 'Food', '2025-03-03'); // Monday
    await add('expense', 100, 'Food', '2025-03-04');
    await add('expense', 600, 'Bills', '2025-03-09'); // Sunday
    await add('expense', 1000, 'Travel', '2025-03-10'); // next week
    await add('expense', 50, 'Food', '2025-02-15');

    const daily = await getReport('daily', '2025-03-04');
    assert.equal(daily.totals.expense, 10000);
    assert.equal(daily.trend.length, 7);

    const weekly = await getReport('weekly', '2025-03-05');
    assert.deepEqual(weekly.range, { start: '2025-03-03', end: '2025-03-09' });
    assert.equal(weekly.totals.expense, 100000);
    assert.equal(weekly.breakdown[0].name, 'Bills');
    assert.equal(weekly.breakdown[0].share, 0.6);
    assert.equal(weekly.trend.reduce((s, p) => s + p.expense, 0), 100000);

    const monthly = await getReport('monthly', '2025-03-20');
    assert.equal(monthly.totals.income, 4000000);
    assert.equal(monthly.totals.expense, 200000);
    assert.equal(monthly.net, 3800000);
    assert.equal(monthly.trend.length, 31);
    assert.equal(monthly.transactionCount, 5);

    const series = await getMonthlySeries('2025-03-20', 6);
    assert.equal(series.length, 6);
    assert.equal(series[5].expense, 200000);
    assert.equal(series[4].expense, 5000);
  });

  test('settings: name is cleaned, limited, removable and included in backups', async () => {
    assert.equal(await getUserName(), '');
    await setUserName('  Asha   Rao ');
    assert.equal(await getUserName(), 'Asha Rao');
    await assert.rejects(setUserName('x'.repeat(31)), /under 30/);
    assert.equal(await getUserName(), 'Asha Rao'); // unchanged after a rejected save

    const text = JSON.stringify(await buildBackup());
    await resetAllData();
    assert.equal(await getUserName(), '');
    await restoreBackup(parseBackup(text));
    assert.equal(await getUserName(), 'Asha Rao');

    // A tampered name in a backup is ignored rather than restored.
    const bad = JSON.parse(text);
    bad.data.settings.userName = 'x'.repeat(200);
    assert.equal(parseBackup(JSON.stringify(bad)).data.settings.userName, undefined);

    await setUserName('   ');
    assert.equal(await getUserName(), '');
  });

  test('settings: theme preference persists', async () => {
    assert.equal(await getThemePreference(), 'system');
    await setThemePreference('dark');
    assert.equal(await getThemePreference(), 'dark');
  });
});

describe('backup & restore', () => {
  beforeEach(async () => {
    await freshDb();
  });

  async function seedSample() {
    const id = await createCategory({ name: 'Pets', type: 'expense', icon: 'paw', color: '#F97316' });
    await createTransaction({ type: 'expense', amount: 12345, categoryId: id, date: '2025-03-01', description: 'Vet', paymentMethod: 'card' });
    await add('income', 50000, 'Salary', '2025-03-01');
    await setBudget(null, 500000);
    await setBudget(id, 20000);
    await setThemePreference('dark');
  }

  test('export includes all data and round-trips through restore', async () => {
    await seedSample();
    const backup = await buildBackup();
    assert.equal(backup.data.transactions.length, 2);
    assert.equal(backup.data.categories.length, 15);
    assert.equal(backup.data.budgets.length, 2);
    assert.equal(backup.data.settings.theme, 'dark');

    const text = JSON.stringify(backup);
    await resetAllData();
    assert.equal((await listTransactions()).length, 0);
    assert.equal(await getThemePreference(), 'system');

    await restoreBackup(parseBackup(text));
    const again = await buildBackup();
    assert.deepEqual(again.data, backup.data);
  });

  test('restore keeps renamed built-in categories without re-adding the old name', async () => {
    const food = await cat('Food');
    await updateCategory(food.id, { name: 'Groceries', icon: 'cart', color: '#22C55E' });
    const text = JSON.stringify(await buildBackup());
    await resetAllData();
    await restoreBackup(parseBackup(text));
    const names = (await listCategories('expense')).map((c) => c.name);
    assert.ok(names.includes('Groceries'));
    assert.ok(!names.includes('Food'));
    assert.equal(names.length, 9);
  });

  test('restoring a backup without built-ins re-creates them', async () => {
    const b = await buildBackup();
    b.data.categories = b.data.categories.filter((c) => !c.isDefault);
    await restoreBackup(parseBackup(JSON.stringify(b)));
    assert.equal((await listCategories()).length, 14);
  });

  test('invalid backup files are rejected with clear messages', async () => {
    assert.throws(() => parseBackup('not json'), /not valid JSON/);
    assert.throws(() => parseBackup('{"format":"other"}'), /not a Ruvexa backup/);
    assert.throws(() => parseBackup('{"format":"ruvexa-backup","version":99,"data":{}}'), /Unsupported/);
    await seedSample();
    const good = await buildBackup();
    const mutate = (fn: (b: any) => void) => {
      const b = JSON.parse(JSON.stringify(good));
      fn(b);
      return JSON.stringify(b);
    };
    assert.throws(() => parseBackup(mutate((b) => (b.data.transactions[0].amount = -5))), BackupValidationError);
    assert.throws(() => parseBackup(mutate((b) => (b.data.transactions[0].amount = 1.5))), /bad amount/);
    assert.throws(() => parseBackup(mutate((b) => (b.data.transactions[0].categoryId = 9999))), /unknown category/);
    assert.throws(() => parseBackup(mutate((b) => (b.data.transactions[0].date = '2025-13-01'))), /bad date/);
    assert.throws(() => parseBackup(mutate((b) => (b.data.transactions[0].paymentMethod = 'bitcoin'))), /payment/);
    assert.throws(() => parseBackup(mutate((b) => b.data.categories.push({ ...b.data.categories[0], id: 999 }))), /duplicate name/);
    assert.throws(() => parseBackup(mutate((b) => delete b.data.transactions)), /missing/);
    // unknown settings are dropped, not applied
    const p = parseBackup(mutate((b) => (b.data.settings = { theme: 'neon', evil: 'x' })));
    assert.deepEqual(p.data.settings, {});
  });

  test('failed restore rolls back and keeps existing data intact', async () => {
    await seedSample();
    const before = await buildBackup();
    const valid = parseBackup(JSON.stringify(before));
    // Force a failure halfway through restore (FK violation slipped past validation).
    valid.data.transactions.push({ ...valid.data.transactions[0], id: 777, categoryId: 424242 });
    await assert.rejects(restoreBackup(valid));
    const after = await buildBackup();
    assert.deepEqual(after.data, before.data);
  });
});

describe('persistence', () => {
  test('data survives closing and reopening the database file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ruvexa-'));
    const file = join(dir, 'ruvexa.db');
    try {
      const first = await freshDb(file);
      await add('income', 1000, 'Salary', '2025-03-01');
      first.raw.close();
      setDatabase(null);

      const { database, raw } = createNodeDatabase(file);
      setDatabase(database);
      await migrate(database); // idempotent on an existing DB
      const v = await database.first<{ user_version: number }>('PRAGMA user_version');
      assert.equal(v?.user_version, SCHEMA_VERSION);
      assert.deepEqual(await getTotals(), { income: 100000, expense: 0 });
      assert.equal((await listCategories()).length, 14);
      raw.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
