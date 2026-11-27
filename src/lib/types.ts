export type TransactionType = 'income' | 'expense';

export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'bank_transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
};

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
}

/** Amounts are always stored and handled as integer paise (₹1 = 100 paise) to avoid float errors. */
export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number;
  categoryId: number;
  date: string; // YYYY-MM-DD (local date)
  description: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionWithCategory extends Transaction {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

/** A budget is a recurring monthly limit. categoryId === null means the overall monthly budget. */
export interface Budget {
  id: number;
  categoryId: number | null;
  amount: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

/** Ionicons used for each payment method across the app. */
export const PAYMENT_METHOD_ICONS = {
  cash: 'cash-outline',
  upi: 'phone-portrait-outline',
  card: 'card-outline',
  bank_transfer: 'business-outline',
} as const satisfies Record<PaymentMethod, string>;
