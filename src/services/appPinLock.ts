/** The app's PIN lock instance, backed by Android secure storage and expo-crypto. */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createPinLock } from './pinLock';

export const pinLock = createPinLock(
  {
    get: (k) => SecureStore.getItemAsync(k),
    set: (k, v) => SecureStore.setItemAsync(k, v),
    remove: (k) => SecureStore.deleteItemAsync(k),
  },
  {
    sha256Hex: (data) =>
      Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, data, {
        encoding: Crypto.CryptoEncoding.HEX,
      }),
    randomHex: (bytes) =>
      Array.from(Crypto.getRandomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join(''),
  },
);
