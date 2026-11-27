/**
 * Opening Android system screens (share sheet, file/folder pickers) sends Ruvexa to the
 * background. Wrapping those calls here stops the PIN lock from kicking in mid-backup.
 */
let suspended = 0;

export async function withAutoLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  suspended++;
  try {
    return await fn();
  } finally {
    suspended--;
  }
}

export function isAutoLockSuspended(): boolean {
  return suspended > 0;
}
