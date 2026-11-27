import { isValidISODate } from './dates';
import { MAX_AMOUNT_PAISE } from './money';
import {
  CATEGORY_NAME_MAX, DESCRIPTION_MAX, isPaymentMethod, isTransactionType, normalizeUserName,
} from './validation';
import { PaymentMethod, TransactionType } from './types';

export const BACKUP_FORMAT = 'ruvexa-backup';
export const BACKUP_VERSION = 1;

export interface BackupCategory {
  id: number;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
}
export interface BackupTransaction {
  id: number;
  type: TransactionType;
  amount: number; // paise
  categoryId: number;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
  updatedAt: string;
}
export interface BackupBudget {
  id: number;
  categoryId: number | null;
  amount: number; // paise
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  app: 'Ruvexa';
  exportedAt: string;
  currency: 'INR';
  data: {
    categories: BackupCategory[];
    transactions: BackupTransaction[];
    budgets: BackupBudget[];
    settings: Record<string, string>;
  };
}

export const ALLOWED_SETTINGS: Record<string, (v: string) => boolean> = {
  theme: (v) => v === 'system' || v === 'light' || v === 'dark',
  userName: (v) => {
    const r = normalizeUserName(v);
    return r.error === undefined && r.value === v && v.length > 0;
  },
};

export class BackupValidationError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isPosInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;
const isStr = (v: unknown, max = 1000): v is string => typeof v === 'string' && v.length <= max;
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const isIcon = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);

/**
 * Parses and fully validates a backup's text. Throws BackupValidationError with a
 * human-readable message on the first problem found. Never touches the database.
 */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupValidationError('The file is not valid JSON.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) {
    throw new BackupValidationError('This is not a Ruvexa backup file.');
  }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION || raw.version < 1) {
    throw new BackupValidationError(
      `Unsupported backup version (${String(raw.version)}). Please update Ruvexa.`,
    );
  }
  const data = raw.data;
  if (!isObj(data)) throw new BackupValidationError('Backup is missing its data section.');
  const { categories, transactions, budgets, settings } = data;
  if (!Array.isArray(categories) || !Array.isArray(transactions) || !Array.isArray(budgets)) {
    throw new BackupValidationError('Backup is missing categories, transactions or budgets.');
  }
  if (settings !== undefined && !isObj(settings)) {
    throw new BackupValidationError('Backup settings are malformed.');
  }

  const fail = (what: string, i: number, why: string): never => {
    throw new BackupValidationError(`${what} #${i + 1} is invalid: ${why}.`);
  };

  // Categories
  const catById = new Map<number, BackupCategory>();
  const names = new Set<string>();
  const outCats: BackupCategory[] = categories.map((c, i) => {
    if (!isObj(c)) return fail('Category', i, 'not an object');
    if (!isPosInt(c.id)) fail('Category', i, 'bad id');
    if (catById.has(c.id as number)) fail('Category', i, 'duplicate id');
    if (!isStr(c.name, CATEGORY_NAME_MAX) || !(c.name as string).trim()) fail('Category', i, 'bad name');
    if (!isTransactionType(c.type)) fail('Category', i, 'bad type');
    if (!isIcon(c.icon)) fail('Category', i, 'bad icon');
    if (!isColor(c.color)) fail('Category', i, 'bad colour');
    const key = `${c.type}:${(c.name as string).trim().toLowerCase()}`;
    if (names.has(key)) fail('Category', i, `duplicate name "${c.name}"`);
    names.add(key);
    const cat: BackupCategory = {
      id: c.id as number,
      name: (c.name as string).trim(),
      type: c.type as TransactionType,
      icon: c.icon as string,
      color: c.color as string,
      isDefault: c.isDefault === true,
    };
    catById.set(cat.id, cat);
    return cat;
  });

  // Transactions
  const txIds = new Set<number>();
  const outTx: BackupTransaction[] = transactions.map((t, i) => {
    if (!isObj(t)) return fail('Transaction', i, 'not an object');
    if (!isPosInt(t.id) || txIds.has(t.id)) fail('Transaction', i, 'bad or duplicate id');
    txIds.add(t.id as number);
    if (!isTransactionType(t.type)) fail('Transaction', i, 'bad type');
    if (!isPosInt(t.amount) || (t.amount as number) > MAX_AMOUNT_PAISE) fail('Transaction', i, 'bad amount');
    const cat = catById.get(t.categoryId as number);
    if (!cat) fail('Transaction', i, 'unknown category');
    if (cat!.type !== t.type) fail('Transaction', i, 'category type mismatch');
    if (!isValidISODate(t.date)) fail('Transaction', i, 'bad date');
    if (!isStr(t.description ?? '', DESCRIPTION_MAX)) fail('Transaction', i, 'description too long');
    if (!isPaymentMethod(t.paymentMethod)) fail('Transaction', i, 'bad payment method');
    const fallback = new Date().toISOString();
    return {
      id: t.id as number,
      type: t.type as TransactionType,
      amount: t.amount as number,
      categoryId: t.categoryId as number,
      date: t.date as string,
      description: ((t.description as string | undefined) ?? '').trim(),
      paymentMethod: t.paymentMethod as PaymentMethod,
      createdAt: isStr(t.createdAt, 40) ? (t.createdAt as string) : fallback,
      updatedAt: isStr(t.updatedAt, 40) ? (t.updatedAt as string) : fallback,
    };
  });

  // Budgets
  const budgetIds = new Set<number>();
  const budgetKeys = new Set<number>();
  const outBudgets: BackupBudget[] = budgets.map((b, i) => {
    if (!isObj(b)) return fail('Budget', i, 'not an object');
    if (!isPosInt(b.id) || budgetIds.has(b.id)) fail('Budget', i, 'bad or duplicate id');
    budgetIds.add(b.id as number);
    if (!isPosInt(b.amount) || (b.amount as number) > MAX_AMOUNT_PAISE) fail('Budget', i, 'bad amount');
    const categoryId = b.categoryId ?? null;
    if (categoryId !== null) {
      const cat = catById.get(categoryId as number);
      if (!cat) fail('Budget', i, 'unknown category');
      if (cat!.type !== 'expense') fail('Budget', i, 'budget on an income category');
    }
    const key = (categoryId as number | null) ?? 0;
    if (budgetKeys.has(key)) fail('Budget', i, 'duplicate budget for the same category');
    budgetKeys.add(key);
    return { id: b.id as number, categoryId: categoryId as number | null, amount: b.amount as number };
  });

  // Settings: keep only known keys with valid values (unknown keys are ignored, not fatal).
  const outSettings: Record<string, string> = {};
  if (isObj(settings)) {
    for (const [k, v] of Object.entries(settings)) {
      if (typeof v === 'string' && ALLOWED_SETTINGS[k]?.(v)) outSettings[k] = v;
    }
  }

  return {
    format: BACKUP_FORMAT,
    version: raw.version as number,
    app: 'Ruvexa',
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    currency: 'INR',
    data: { categories: outCats, transactions: outTx, budgets: outBudgets, settings: outSettings },
  };
}
