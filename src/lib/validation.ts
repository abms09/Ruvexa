import { isValidISODate } from './dates';
import { parseAmountToPaise } from './money';
import { PAYMENT_METHODS, PaymentMethod, TransactionType } from './types';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export interface ValidationResult<T, K extends string> {
  value?: T;
  errors: FieldErrors<K>;
}

export const isTransactionType = (v: unknown): v is TransactionType =>
  v === 'income' || v === 'expense';

export const isPaymentMethod = (v: unknown): v is PaymentMethod =>
  typeof v === 'string' && (PAYMENT_METHODS as readonly string[]).includes(v);

export const DESCRIPTION_MAX = 200;
export const CATEGORY_NAME_MAX = 30;
export const USER_NAME_MAX = 30;

/** Cleans a display name (trims, collapses spaces); returns an error message when invalid. */
export function normalizeUserName(input: string): { value: string; error?: undefined } | { value?: undefined; error: string } {
  const value = input.replace(/\s+/g, ' ').trim();
  if (value.length > USER_NAME_MAX) return { error: `Keep it under ${USER_NAME_MAX} characters` };
  // Disallow control characters (e.g. pasted line breaks or invisible codes).
  if (/[\u0000-\u001F\u007F]/.test(value)) return { error: 'Use letters, numbers and spaces' };
  return { value };
}

export interface TransactionInput {
  type: TransactionType;
  amount: number; // paise
  categoryId: number;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
}

export interface TransactionForm {
  type: TransactionType;
  amount: string;
  categoryId: number | null;
  date: string;
  description: string;
  paymentMethod: PaymentMethod | null;
}

type TxField = 'amount' | 'categoryId' | 'date' | 'description' | 'paymentMethod' | 'type';

export function validateTransactionForm(
  form: TransactionForm,
): ValidationResult<TransactionInput, TxField> {
  const errors: FieldErrors<TxField> = {};
  if (!isTransactionType(form.type)) errors.type = 'Choose income or expense';
  const amount = parseAmountToPaise(form.amount);
  if (!form.amount.trim()) errors.amount = 'Enter an amount';
  else if (amount === null) errors.amount = 'Enter a valid amount greater than 0 (max 2 decimals)';
  if (form.categoryId == null) errors.categoryId = 'Choose a category';
  if (!isValidISODate(form.date)) errors.date = 'Choose a valid date';
  if (!isPaymentMethod(form.paymentMethod)) errors.paymentMethod = 'Choose a payment method';
  const description = form.description.trim();
  if (description.length > DESCRIPTION_MAX) {
    errors.description = `Keep it under ${DESCRIPTION_MAX} characters`;
  }
  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    value: {
      type: form.type,
      amount: amount!,
      categoryId: form.categoryId!,
      date: form.date,
      description,
      paymentMethod: form.paymentMethod!,
    },
  };
}

export function validateCategoryName(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Enter a name';
  if (n.length > CATEGORY_NAME_MAX) return `Keep it under ${CATEGORY_NAME_MAX} characters`;
  return null;
}

export function validateBudgetAmount(input: string): { amount?: number; error?: string } {
  if (!input.trim()) return { error: 'Enter a budget amount' };
  const amount = parseAmountToPaise(input);
  if (amount === null) return { error: 'Enter a valid amount greater than 0' };
  return { amount };
}
