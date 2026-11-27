/** Device file handling for backups (no network involved). */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BackupFile, BackupValidationError, parseBackup } from '../lib/backupFormat';
import { today } from '../lib/dates';
import { withAutoLockSuspended } from './autoLockGuard';
import { buildBackup } from './backup';

function backupFileName() {
  const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
  return `ruvexa-backup-${today()}-${stamp}.json`;
}

/** Writes a backup to the cache directory and opens the Android share sheet (Drive, Files, email…). */
export async function shareBackup(): Promise<void> {
  const backup = await buildBackup();
  const file = new File(Paths.cache, backupFileName());
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup, null, 2));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device. Use "Save to folder" instead.');
  }
  await withAutoLockSuspended(() =>
    Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Save or share Ruvexa backup',
      UTI: 'public.json',
    }),
  );
}

/**
 * Lets the user pick a folder on the device (e.g. Downloads) and saves the backup there.
 * Returns the saved file name, or null if the user cancelled.
 */
export async function saveBackupToFolder(): Promise<string | null> {
  let dir: Directory;
  try {
    dir = await withAutoLockSuspended(() => Directory.pickDirectoryAsync());
  } catch (e) {
    // The picker rejects when the user backs out.
    if (String(e).toLowerCase().includes('cancel')) return null;
    throw e;
  }
  if (!dir) return null;
  const backup = await buildBackup();
  const name = backupFileName();
  const file = dir.createFile(name, 'application/json');
  file.write(JSON.stringify(backup, null, 2));
  return name;
}

/** Opens the document picker and returns a validated backup, or null if cancelled. */
export async function pickBackupFile(): Promise<BackupFile | null> {
  const res = await withAutoLockSuspended(() =>
    DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', 'application/octet-stream', '*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    }),
  );
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (asset.size != null && asset.size > 50 * 1024 * 1024) {
    throw new BackupValidationError('The file is too large to be a Ruvexa backup.');
  }
  const text = await new File(asset.uri).text();
  return parseBackup(text);
}
