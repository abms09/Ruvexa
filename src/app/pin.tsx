import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppLock } from '../components/AppLock';
import { PinPad } from '../components/PinPad';
import { formatWait } from '../lib/pin';
import { pinLock } from '../services/appPinLock';
import { useTheme } from '../theme/ThemeProvider';

type Mode = 'set' | 'change' | 'disable';
type Step = 'current' | 'new' | 'confirm';

const TITLES: Record<Step, string> = {
  current: 'Enter current PIN',
  new: 'Create a 4-digit PIN',
  confirm: 'Confirm your PIN',
};

/** Set up, change or turn off the app PIN. Route: /pin?mode=set|change|disable */
export default function PinSetup() {
  const { colors } = useTheme();
  const { setEnabled } = useAppLock();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: Mode = params.mode === 'change' || params.mode === 'disable' ? params.mode : 'set';
  const [step, setStep] = useState<Step>(mode === 'set' ? 'new' : 'current');
  const [firstPin, setFirstPin] = useState('');
  const [message, setMessage] = useState<string>();
  const [isError, setIsError] = useState(false);

  const fail = (msg: string) => {
    setMessage(msg);
    setIsError(true);
    return false;
  };

  const subtitle =
    step === 'new'
      ? "You'll need it every time you open Ruvexa."
      : step === 'confirm'
        ? 'Enter the same PIN again.'
        : mode === 'disable'
          ? 'Enter your PIN to turn off the app lock.'
          : 'Enter your PIN to change it.';

  const onComplete = async (pin: string): Promise<boolean> => {
    try {
      if (step === 'current') {
        const res = await pinLock.verify(pin);
        if (!res.ok) {
          if (res.lockedUntil) return fail(`Too many wrong attempts. Try again in ${formatWait(res.lockedUntil - Date.now())}`);
          return fail('Wrong PIN, try again');
        }
        if (mode === 'disable') {
          await pinLock.removePin();
          setEnabled(false);
          Alert.alert('App lock turned off', 'Ruvexa will open without a PIN.');
          router.back();
          return true;
        }
        setMessage(undefined);
        setIsError(false);
        setStep('new');
        return true;
      }
      if (step === 'new') {
        setFirstPin(pin);
        setMessage(undefined);
        setIsError(false);
        setStep('confirm');
        return true;
      }
      // confirm
      if (pin !== firstPin) {
        setFirstPin('');
        setStep('new');
        return fail("PINs didn't match. Start again.");
      }
      await pinLock.setPin(pin);
      setEnabled(true);
      Alert.alert(
        mode === 'change' ? 'PIN changed' : 'App lock is on',
        mode === 'change'
          ? 'Use your new PIN from now on.'
          : 'Ruvexa will ask for this PIN whenever you open it. If you forget it, the only way in is to erase all data — keep a backup.',
      );
      router.back();
      return true;
    } catch (e) {
      return fail(e instanceof Error ? e.message : 'Something went wrong');
    }
  };

  return (
    <SafeAreaView edges={['bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        <PinPad
          key={step}
          title={TITLES[step]}
          subtitle={subtitle}
          message={message}
          messageIsError={isError}
          onComplete={onComplete}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
});
