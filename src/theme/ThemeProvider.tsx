import * as SystemUI from 'expo-system-ui';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ThemePreference } from '../lib/types';
import { getThemePreference, setThemePreference } from '../services/settings';
import { darkPalette, lightPalette, Palette } from './colors';

interface ThemeContextValue {
  colors: Palette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => Promise<void>;
  reload: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children, initialPreference = 'system',
}: {
  children: React.ReactNode;
  /** Saved preference, read before the first render so the app never flashes the wrong theme. */
  initialPreference?: ThemePreference;
}) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>(initialPreference);

  const reload = useCallback(async () => {
    setPref(await getThemePreference());
  }, []);

  const setPreference = useCallback(async (p: ThemePreference) => {
    setPref(p);
    await setThemePreference(p);
  }, []);

  const mode = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const colors = mode === 'dark' ? darkPalette : lightPalette;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const value = useMemo(
    () => ({ colors, preference, setPreference, reload }),
    [colors, preference, setPreference, reload],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
