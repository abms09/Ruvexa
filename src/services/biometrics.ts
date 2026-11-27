/** Fingerprint / face unlock via the phone's own biometric prompt (fully offline). */
import * as LocalAuthentication from 'expo-local-authentication';
import { withAutoLockSuspended } from './autoLockGuard';

/** True when the phone has a sensor AND the user has registered a fingerprint/face. */
export async function isBiometricAvailable(): Promise<boolean> {
  try {
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

/** Shows the system prompt. Resolves true only on a successful match. */
export async function authenticateBiometric(promptMessage = 'Unlock Ruvexa'): Promise<boolean> {
  try {
    const res = await withAutoLockSuspended(() =>
      LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Use PIN',
        // Our own PIN is the fallback, not the phone's screen lock.
        disableDeviceFallback: true,
      }),
    );
    return res.success;
  } catch {
    return false;
  }
}
