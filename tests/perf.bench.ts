/**
 * Performance benchmark (not part of `npm test`): fills the real schema with a large dataset
 * and times the queries each screen runs. Run with `npm run bench`.
 * Phones are slower than a PC, so treat these as relative numbers (roughly ×3–8 on a mid-range phone).
 */
import { performance } from 'node:perf_hooks';
import { db } from '../src/db/client';
import { addDays, monthRange, today } from '../src/lib/dates';
import { PAYMENT_METHODS } from '../src/lib/types';
import { buildBackup } from '../src/services/backup';
import { getBudgetProgress, setBudget } from '../src/services/budgets';
import { listCategories } from '../src/services/categories';
import { getMonthlySeries, getReport } from '../src/services/reports';
import { getTotals, listTransactions, summarizeTransactions } from '../src/services/transactions';
import { freshDb } from './helpers';

const COUNT = Number(process.env.COUNT ?? 20000);

async function time<T>(label: string, fn: () => Promise<T>, runs = 5): Promise<T> {
  let result!: T;
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    result = await fn();
    samples.push(performance.now() - t);
  }
  samples.sort((a, b) => a - b);
  console.log(`${label.padEnd(44)} median ${samples[Math.floor(runs / 2)].toFixed(1).padStart(7)} ms`);
  return result;
}

async function main() {
  await freshDb();
  const cats = await listCategories();
  const start = addDays(today(), -365 * 10);
  const t0 = performance.now();
  await db().transaction(async (tx) => {
    for (let i = 0; i < COUNT; i++) {
      const c = cats[i % cats.length];
      await tx.run(
        `INSERT INTO transactions (type, amount, category_id, date, description, payment_method, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [c.type, 1000 + ((i * 7919) % 500000), c.id, addDays(start, Math.floor((i / COUNT) * 3650)),
          i % 3 ? `Purchase ${i}` : '', PAYMENT_METHODS[i % 4], new Date().toISOString(), new Date().toISOString()],
      );
    }
  });
  console.log(`Inserted ${COUNT} transactions in ${(performance.now() - t0).toFixed(0)} ms\n`);
  await setBudget(null, 5000000);
  await setBudget(cats.find((c) => c.type === 'expense')!.id, 1000000);

  const month = monthRange(today());
  console.log('— Home');
  await time('totals (all time + month)', () => Promise.all([getTotals(), getTotals(month)]));
  await time('recent 5', () => listTransactions({ limit: 5 }));
  await time('6-month chart', () => getMonthlySeries(today(), 6));
  await time('budget progress', () => getBudgetProgress(month));
  console.log('— Activity');
  await time('first page (100) + summary — what Activity loads', () => Promise.all([listTransactions({ limit: 100 }), summarizeTransactions({})]));
  await time('after scrolling to 500 rows', () => listTransactions({ limit: 500 }));
  await time('search page + summary', () => Promise.all([listTransactions({ search: 'purchase 12', limit: 100 }), summarizeTransactions({ search: 'purchase 12' })]));
  const all = await time('(old) all 20,000 rows at once', () => listTransactions({}));
  console.log(`  (${all.length} rows)`);
  await time('this month', () => listTransactions({ range: month }));
  await time('search "purchase 12"', () => listTransactions({ search: 'purchase 12' }));
  await time('filter by category', () => listTransactions({ categoryId: cats[0].id }));
  console.log('— Reports');
  await time('daily report', () => getReport('daily', today()));
  await time('weekly report', () => getReport('weekly', today()));
  await time('monthly report', () => getReport('monthly', today()));
  console.log('— Settings');
  const b = await time('build backup', () => buildBackup(), 3);
  console.log(`  backup JSON size ${(JSON.stringify(b).length / 1024 / 1024).toFixed(1)} MB`);
}

main();
