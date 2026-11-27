import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Alert, AppState, BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDataChanged } from '../hooks/useData';
import { formatWait } from '../lib/pin';
import { pinLock } from '../services/appPinLock';
import { isAutoLockSuspended } from '../services/autoLockGuard';
import { authenticateBiometric, isBiometricAvailable } from '../services/biometrics';
import { resetAllData } from '../services/backup';
import { useTheme } from '../theme/ThemeProvider';
import { PinPad } from './PinPad';
import { AppText } from './ui';

interface AppLockValue {
  enabled: boolean;
  /** Call after the PIN was set or removed so the lock state follows. */
  setEnabled: (enabled: boolean) => void;
}

const AppLockContext = createContext<AppLockValue>({ enabled: false, setEnabled: () => {} });

export function useAppLock() {
  return useContext(AppLockContext);
}

/**
 * Shows the PIN screen on app start (when a PIN is set) and every time the app returns from
 * the background. The app stays mounted underneath, so nothing the user was doing is lost.
 */
export function AppLockProvider({ initiallyEnabled, children }: { initiallyEnabled: boolean; children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState(initiallyEnabled);
  const [locked, setLocked] = useState(initiallyEnabled);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !isAutoLockSuspended()) setLocked(true);
    });
    return () => sub.remove();
  }, [enabled]);

  const setEnabled = useCallback((value: boolean) => {
    setEnabledState(value);
    if (!value) setLocked(false);
  }, []);

  const value = useMemo(() => ({ enabled, setEnabled }), [enabled, setEnabled]);
  // Stable callbacks so the lock screen doesn't re-trigger the fingerprint prompt on re-renders.
  const unlock = useCallback(() => setLocked(false), []);
  const resetLock = useCallback(() => {
    setEnabledState(false);
    setLocked(false);
  }, []);

  return (
    <AppLockContext.Provider value={value}>
      {children}
      {locked && enabled && (
        <LockScreen onUnlock={unlock} onReset={resetLock} />
      )}
    </AppLockContext.Provider>
  );
}

function LockScreen({ onUnlock, onReset }: { onUnlock: () => void; onReset: () => void }) {
  const { colors, reload: reloadTheme } = useTheme();
  const notify = useDataChanged();
  const [message, setMessage] = useState<string>();
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [canUseBiometric, setCanUseBiometric] = useState(false);

  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric()) {
      await pinLock.resetFailures().catch(() => {});
      onUnlock();
    }
  }, [onUnlock]);

  // Restore an active lockout (e.g. after the app was restarted) and, if fingerprint unlock is
  // turned on and available, show the system prompt straight away.
  useEffect(() => {
    let active = true;
    pinLock.getLockedUntil().then((v) => active && setLockedUntil(v)).catch(() => {});
    (async () => {
      const ok = (await pinLock.isBiometricEnabled().catch(() => false)) && (await isBiometricAvailable());
      if (!active || !ok) return;
      setCanUseBiometric(true);
      tryBiometric();
    })();
    return () => {
      active = false;
    };
  }, [tryBiometric]);

  // Countdown while blocked.
  useEffect(() => {
    if (!lockedUntil) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockedUntil) {
        setLockedUntil(null);
        setMessage(undefined);
      }
    }, 500);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const blocked = !!lockedUntil && lockedUntil > now;

  const verify = async (pin: string) => {
    try {
      const res = await pinLock.verify(pin);
      if (res.ok) {
        setMessage(undefined);
        onUnlock();
        return true;
      }
      if (res.lockedUntil) {
        setNow(Date.now());
        setLockedUntil(res.lockedUntil);
        setMessage('Too many wrong attempts');
      } else if (res.reason === 'wrong') {
        setMessage(
          res.attemptsLeft <= 2
            ? `Wrong PIN · ${res.attemptsLeft} attempt${res.attemptsLeft === 1 ? '' : 's'} left before a short wait`
            : 'Wrong PIN, try again',
        );
      }
      return false;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not check PIN');
      return false;
    }
  };

  const forgot = () =>
    Alert.alert(
      'Forgot your PIN?',
      'Ruvexa stores everything only on this phone, so a forgotten PIN cannot be recovered.\n\n' +
        'You can erase ALL data (transactions, categories, budgets and settings) and remove the PIN, ' +
        'then restore from a backup file if you have one.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase everything',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetAllData();
              await pinLock.removePin();
              await reloadTheme();
              notify();
              onReset();
            } catch (e) {
              Alert.alert('Could not reset', e instanceof Error ? e.message : String(e));
            }
          },
        },
      ],
    );

  return (
    <Modal
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      // Back on the lock screen leaves the app instead of revealing it.
      onRequestClose={() => BackHandler.exitApp()}
    >
      <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
        <View style={styles.center}>
          <PinPad
            title="Enter your PIN"
            subtitle="Ruvexa is locked"
            disabled={blocked}
            message={blocked ? `Too many wrong attempts. Try again in ${formatWait(lockedUntil! - now)}` : message}
            messageIsError={!!message || blocked}
            onComplete={verify}
            leftAction={{ label: 'Forgot?', onPress: forgot }}
          />
          {canUseBiometric && (
            <Pressable onPress={tryBiometric} style={styles.bio} accessibilityRole="button">
              <Ionicons name="finger-print" size={22} color={colors.primary} />
              <AppText variant="label" color={colors.primary} style={{ marginLeft: 8 }}>Use fingerprint</AppText>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  bio: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginTop: 20, padding: 10 },
});
