import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { describe, test } from 'node:test';
import { isValidPin, lockoutDuration } from '../src/lib/pin';
import { createPinLock, SecureKV } from '../src/services/pinLock';

function setup() {
  const store = new Map<string, string>();
  const kv: SecureKV = {
    get: async (k) => store.get(k) ?? null,
    set: async (k, v) => void store.set(k, v),
    remove: async (k) => void store.delete(k),
  };
  let clock = 1_000_000;
  const lock = createPinLock(
    kv,
    {
      sha256Hex: async (d) => createHash('sha256').update(d).digest('hex'),
      randomHex: (n) => randomBytes(n).toString('hex'),
    },
    () => clock,
  );
  return { lock, store, advance: (ms: number) => (clock += ms) };
}

describe('PIN lock', () => {
  test('PIN format and lockout schedule', () => {
    assert.ok(isValidPin('0000'));
    assert.ok(isValidPin('4821'));
    for (const bad of ['', '123', '12345', '12a4', ' 123']) assert.ok(!isValidPin(bad), bad);
    assert.equal(lockoutDuration(4), 0);
    assert.equal(lockoutDuration(5), 30_000);
    assert.equal(lockoutDuration(6), 60_000);
    assert.equal(lockoutDuration(20), 300_000); // capped at 5 minutes
  });

  test('set, verify, change and remove; PIN is never stored in plain text', async () => {
    const { lock, store } = setup();
    assert.equal(await lock.isEnabled(), false);
    await assert.rejects(lock.setPin('12'), /4 digits/);
    await lock.setPin('4821');
    assert.equal(await lock.isEnabled(), true);
    assert.ok(![...store.values()].includes('4821'));
    assert.deepEqual(await lock.verify('4821'), { ok: true });
    assert.equal((await lock.verify('1111')).ok, false);
    await lock.setPin('9090'); // change
    assert.equal((await lock.verify('4821')).ok, false);
    assert.deepEqual(await lock.verify('9090'), { ok: true });
    await lock.removePin();
    assert.equal(await lock.isEnabled(), false);
    assert.equal(store.size, 0);
  });

  test('same PIN gets a different hash each time (salted)', async () => {
    const a = setup();
    const b = setup();
    await a.lock.setPin('1234');
    await b.lock.setPin('1234');
    assert.notEqual(a.store.get('ruvexa_pin_hash'), b.store.get('ruvexa_pin_hash'));
  });

  test('fingerprint unlock is optional and cleared together with the PIN', async () => {
    const { lock, advance } = setup();
    assert.equal(await lock.isBiometricEnabled(), false);
    await lock.setPin('4821');
    await lock.setBiometricEnabled(true);
    assert.equal(await lock.isBiometricEnabled(), true);
    for (let i = 0; i < 5; i++) await lock.verify('0000');
    assert.ok(await lock.getLockedUntil());
    await lock.resetFailures(); // successful fingerprint clears the wait
    assert.equal(await lock.getLockedUntil(), null);
    advance(1);
    await lock.removePin();
    assert.equal(await lock.isBiometricEnabled(), false);
  });

  test('5 wrong attempts block entry, even with the right PIN, until the wait ends', async () => {
    const { lock, advance } = setup();
    await lock.setPin('4821');
    for (let i = 1; i <= 4; i++) {
      const r = await lock.verify('0000');
      assert.ok(!r.ok && r.reason === 'wrong' && r.attemptsLeft === 5 - i && r.lockedUntil === null);
    }
    const fifth = await lock.verify('0000');
    assert.ok(!fifth.ok && fifth.lockedUntil !== null);
    const blocked = await lock.verify('4821');
    assert.ok(!blocked.ok && blocked.reason === 'locked');
    assert.ok(await lock.getLockedUntil());

    advance(30_001);
    const sixth = await lock.verify('0000'); // next mistake doubles the wait
    assert.ok(!sixth.ok && sixth.lockedUntil !== null);
    advance(60_001);
    assert.deepEqual(await lock.verify('4821'), { ok: true });
    // success resets the counter
    const after = await lock.verify('0000');
    assert.ok(!after.ok && after.reason === 'wrong' && after.attemptsLeft === 4);
  });
});
