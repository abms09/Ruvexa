/** Pure PIN-lock rules (no device APIs), shared by the app and the test suite. */

export const PIN_LENGTH = 4;
/** Wrong attempts allowed before entry is temporarily blocked. */
export const FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30_000;
const MAX_LOCKOUT_MS = 5 * 60_000;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/**
 * How long entry is blocked after `failedAttempts` consecutive wrong PINs.
 * 0 for the first 5 mistakes, then 30s, 60s, 120s… capped at 5 minutes.
 */
export function lockoutDuration(failedAttempts: number): number {
  if (failedAttempts < FREE_ATTEMPTS) return 0;
  const exp = failedAttempts - FREE_ATTEMPTS;
  return Math.min(BASE_LOCKOUT_MS * 2 ** exp, MAX_LOCKOUT_MS);
}

export function formatWait(ms: number): string {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}
