# Ruvexa

An offline-first Android expense tracker in Indian Rupees (₹), built with React Native, Expo and SQLite.
No account, no backend and no internet needed — all data stays on the phone.

## Features

- **Dashboard** — total balance, this month's income and expenses, remaining budget, 6-month chart, recent transactions
- **Transactions** — add, edit, delete and repeat; Cash, UPI, Card or Bank Transfer; search, filter by date/type/category, sort
- **Categories** — built-in income and expense categories plus custom ones; safe delete (moves existing transactions first)
- **Budgets** — overall and per-category monthly limits with progress, alerts at 80% and 100%
- **Reports** — daily, weekly and monthly; income vs expense, trends, category and payment-method breakdown, comparison with the previous period
- **Backup & restore** — export all data to a JSON file (share or save to a folder) and restore it with validation
- **Security** — optional 4-digit PIN lock with fingerprint unlock
- **Design** — Velvet Charcoal & Gold theme with light, dark and system modes

## Tech

Expo SDK 58 · React Native · TypeScript · Expo Router · expo-sqlite · react-native-svg

## Getting started

```bash
npm install
npx expo start        # then scan the QR code with Expo Go
```

## Checks

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm test              # database and logic tests (Node's built-in SQLite)
npm run bench         # speed benchmark with 20,000 transactions
```

## Build an installable APK

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

The `preview` profile in `eas.json` produces a standalone `.apk` (package `com.ruvexa.expenses`).

## Project structure

```
src/
  app/          screens and navigation (Expo Router)
  components/   reusable UI (cards, charts, calendar, PIN pad, glass and metallic finishes)
  db/           SQLite connection, migrations and seed data
  services/     business logic and database queries
  lib/          pure helpers (money, dates, validation, backup format)
  theme/        colour palettes and theme provider
tests/          automated tests and benchmark
```
