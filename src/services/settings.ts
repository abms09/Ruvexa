import { db } from '../db/client';
import { ThemePreference } from '../lib/types';
import { normalizeUserName } from '../lib/validation';

export async function getSetting(key: string): Promise<string | null> {
  const r = await db().first<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return r?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db().run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function getThemePreference(): Promise<ThemePreference> {
  const v = await getSetting('theme');
  return v === 'light' || v === 'dark' ? v : 'system';
}

export function setThemePreference(p: ThemePreference) {
  return setSetting('theme', p);
}

/** The user's display name for the Home greeting ('' when not set). */
export async function getUserName(): Promise<string> {
  return (await getSetting('userName')) ?? '';
}

/** Saves the display name; an empty name removes it. */
export async function setUserName(name: string): Promise<void> {
  const r = normalizeUserName(name);
  if (r.error !== undefined) throw new Error(r.error);
  if (!r.value) {
    await db().run('DELETE FROM settings WHERE key = ?', ['userName']);
    return;
  }
  await setSetting('userName', r.value);
}
