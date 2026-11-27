import { TransactionType } from '../lib/types';

export interface SeedCategory {
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  { name: 'Food', type: 'expense', icon: 'fast-food', color: '#F97316' },
  { name: 'Shopping', type: 'expense', icon: 'bag-handle', color: '#EC4899' },
  { name: 'Transport', type: 'expense', icon: 'car', color: '#3B82F6' },
  { name: 'Bills', type: 'expense', icon: 'receipt', color: '#EAB308' },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#8B5CF6' },
  { name: 'Health', type: 'expense', icon: 'medkit', color: '#EF4444' },
  { name: 'Education', type: 'expense', icon: 'school', color: '#0EA5E9' },
  { name: 'Travel', type: 'expense', icon: 'airplane', color: '#14B8A6' },
  { name: 'Other', type: 'expense', icon: 'ellipsis-horizontal', color: '#64748B' },
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981' },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#06B6D4' },
  { name: 'Business', type: 'income', icon: 'storefront', color: '#6366F1' },
  { name: 'Investments', type: 'income', icon: 'trending-up', color: '#22C55E' },
  { name: 'Other', type: 'income', icon: 'ellipsis-horizontal', color: '#64748B' },
];

/** Icons and colours offered when creating custom categories (Ionicons names). */
export const CATEGORY_ICONS = [
  'fast-food', 'cafe', 'bag-handle', 'cart', 'car', 'bus', 'receipt', 'flash', 'water',
  'film', 'game-controller', 'musical-notes', 'medkit', 'fitness', 'school', 'book',
  'airplane', 'bed', 'home', 'paw', 'gift', 'shirt', 'phone-portrait', 'wifi',
  'briefcase', 'laptop', 'storefront', 'trending-up', 'cash', 'wallet', 'card', 'heart',
  'construct', 'leaf', 'people', 'ellipsis-horizontal',
] as const;

export const CATEGORY_COLORS = [
  '#F97316', '#EC4899', '#3B82F6', '#EAB308', '#8B5CF6', '#EF4444', '#0EA5E9',
  '#14B8A6', '#10B981', '#06B6D4', '#6366F1', '#22C55E', '#F43F5E', '#A855F7', '#64748B',
];
