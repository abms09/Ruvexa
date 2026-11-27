import { FREE_ATTEMPTS, isValidPin, lockoutDuration } from '../lib/pin';

/** Minimal key-value storage (Android secure storage in the app, a Map in tests). */
export interface SecureKV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface PinCrypto {
  sha256Hex(data: string): Promise<string>;
  randomHex(bytes: number): string;
}

const K = {
  hash: 'ruvexa_pin_hash',
  salt: 'ruvexa_pin_salt',
  failed: 'ruvexa_pin_failed',
  lockedUntil: 'ruvexa_pin_locked_until',
  biometric: 'ruvexa_biometric_unlock',
};

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: 'wrong'; attemptsLeft: number; lockedUntil: number | null }
  | { ok: false; reason: 'locked'; lockedUntil: number };

/**
 * PIN storage and verification. Only a salted SHA-256 hash of the PIN is stored, never the PIN
 * itself, and it lives in secure storage — not in the database, so it is never part of a backup.
 */
export function createPinLock(kv: SecureKV, crypto: PinCrypto, now: () => number = Date.now) {
  const hashPin = (pin: string, salt: string) => crypto.sha256Hex(`ruvexa:${salt}:${pin}`);

  async function getLockedUntil(): Promise<number | null> {
    const v = Number(await kv.get(K.lockedUntil));
    return v && v > now() ? v : null;
  }

  return {
    async isEnabled(): Promise<boolean> {
      return !!(await kv.get(K.hash));
    },

    async setPin(pin: string): Promise<void> {
      if (!isValidPin(pin)) throw new Error('PIN must be exactly 4 digits');
      const salt = crypto.randomHex(16);
      const hash = await hashPin(pin, salt);
      await kv.set(K.salt, salt);
      await kv.set(K.hash, hash);
      await kv.remove(K.failed);
      await kv.remove(K.lockedUntil);
    },

    async removePin(): Promise<void> {
      await kv.remove(K.hash);
      await kv.remove(K.salt);
      await kv.remove(K.failed);
      await kv.remove(K.lockedUntil);
      await kv.remove(K.biometric);
    },

    /** Fingerprint unlock is an optional shortcut on top of the PIN (never a replacement). */
    async isBiometricEnabled(): Promise<boolean> {
      return (await kv.get(K.biometric)) === '1' && !!(await kv.get(K.hash));
    },

    async setBiometricEnabled(on: boolean): Promise<void> {
      if (on) await kv.set(K.biometric, '1');
      else await kv.remove(K.biometric);
    },

    /** Clears wrong-PIN counters after a successful fingerprint unlock. */
    async resetFailures(): Promise<void> {
      await kv.remove(K.failed);
      await kv.remove(K.lockedUntil);
    },

    getLockedUntil,

    /** Checks a PIN, counting failures and applying the temporary lockout. */
    async verify(pin: string): Promise<VerifyResult> {
      const lockedUntil = await getLockedUntil();
      if (lockedUntil) return { ok: false, reason: 'locked', lockedUntil };
      const [hash, salt] = await Promise.all([kv.get(K.hash), kv.get(K.salt)]);
      if (!hash || !salt) return { ok: true }; // no PIN set
      if (isValidPin(pin) && (await hashPin(pin, salt)) === hash) {
        await kv.remove(K.failed);
        await kv.remove(K.lockedUntil);
        return { ok: true };
      }
      const failed = (Number(await kv.get(K.failed)) || 0) + 1;
      await kv.set(K.failed, String(failed));
      const wait = lockoutDuration(failed);
      const until = wait ? now() + wait : null;
      if (until) await kv.set(K.lockedUntil, String(until));
      return { ok: false, reason: 'wrong', attemptsLeft: Math.max(0, FREE_ATTEMPTS - failed), lockedUntil: until };
    },
  };
}

export type PinLock = ReturnType<typeof createPinLock>;
