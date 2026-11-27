import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppLockProvider } from '../components/AppLock';
import { setDatabase } from '../db/client';
import { migrate } from '../db/migrations';
import { openDatabase } from '../db/open';
import { DataVersionProvider } from '../hooks/useData';
import { ThemePreference } from '../lib/types';
import { pinLock } from '../services/appPinLock';
import { getThemePreference } from '../services/settings';
import { lightPalette } from '../theme/colors';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';

// Hold the splash screen (charcoal + gold ₹) until startup work is done: no spinner, no flash.
SplashScreen.preventAutoHideAsync().catch(() => {});

function AppStack() {
  const { colors } = useTheme();
  return (
    <>
      <StatusBar style={colors.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '600' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="transaction/new" options={{ title: 'Add transaction', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Transaction' }} />
        <Stack.Screen name="transaction/edit/[id]" options={{ title: 'Edit transaction' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="categories" options={{ title: 'Categories' }} />
        <Stack.Screen name="pin" options={{ title: 'App lock' }} />
      </Stack>
    </>
  );
}

/** Same colour as the native splash (app.json), shown underneath it while starting. */
const SPLASH_BG = '#1C1920';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>('system');

  const init = useCallback(async () => {
    try {
      const database = await openDatabase();
      setDatabase(database);
      await migrate(database);
      // Read the theme and lock state before the first render, so nothing flashes.
      const [pref, lock] = await Promise.all([
        getThemePreference().catch((): ThemePreference => 'system'),
        pinLock.isEnabled().catch(() => false),
      ]);
      setThemePref(pref);
      setLockEnabled(lock);
      setReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    // Defer to a microtask so no state is set synchronously inside the effect.
    Promise.resolve().then(() => {
      if (active) init();
    });
    return () => {
      active = false;
    };
  }, [init]);

  // Reveal the app once its first screen (or the error message) is rendered.
  useEffect(() => {
    if (ready || error) SplashScreen.hideAsync().catch(() => {});
  }, [ready, error]);

  const retry = () => {
    setError(null);
    init();
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: error ? lightPalette.background : SPLASH_BG, padding: 24 }}>
        {error ? (
          <>
            <Text style={{ fontSize: 16, fontWeight: '600', color: lightPalette.text }}>{"Couldn't open your data"}</Text>
            <Text style={{ color: lightPalette.textMuted, textAlign: 'center', marginVertical: 12 }}>{error}</Text>
            <Pressable onPress={retry} style={{ backgroundColor: lightPalette.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 }}>
              <Text style={{ color: lightPalette.onPrimary, fontWeight: '600' }}>Try again</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider initialPreference={themePref}>
        <DataVersionProvider>
          <AppLockProvider initiallyEnabled={lockEnabled}>
            <AppStack />
          </AppLockProvider>
        </DataVersionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
