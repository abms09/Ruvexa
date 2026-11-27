import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Switch, View } from 'react-native';
import { useAppLock } from '../components/AppLock';
import { AppText, Button, Card, Divider, Field, Input, Row, Screen, SectionHeader, Segmented, Sheet } from '../components/ui';
import { useDataChanged, useQuery } from '../hooks/useData';
import { BackupValidationError } from '../lib/backupFormat';
import { ThemePreference } from '../lib/types';
import { USER_NAME_MAX } from '../lib/validation';
import { backupSummary, clearTransactions, resetAllData, restoreBackup } from '../services/backup';
import { pinLock } from '../services/appPinLock';
import { authenticateBiometric, isBiometricAvailable } from '../services/biometrics';
import { pickBackupFile, saveBackupToFolder, shareBackup } from '../services/backupFiles';
import { getUserName, setUserName } from '../services/settings';
import { spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Settings() {
  const { colors, preference, setPreference, reload: reloadTheme } = useTheme();
  const { enabled: lockEnabled, setEnabled: setLockEnabled } = useAppLock();
  const notify = useDataChanged();
  const { data: bio, reload: reloadBio } = useQuery(
    async () => ({ available: await isBiometricAvailable(), enabled: await pinLock.isBiometricEnabled() }),
    [lockEnabled],
  );

  const toggleBiometric = async (on: boolean) => {
    try {
      if (on && !(await authenticateBiometric('Confirm your fingerprint'))) return;
      await pinLock.setBiometricEnabled(on);
    } catch (e) {
      Alert.alert('Could not change setting', errMsg(e));
    } finally {
      reloadBio();
    }
  };
  const [busy, setBusy] = useState<string | null>(null);
  const { data: userName = '' } = useQuery(getUserName);
  const [nameDraft, setNameDraft] = useState<string | null>(null); // null = editor closed
  const [nameError, setNameError] = useState<string>();

  const saveName = async (value: string) => {
    try {
      await setUserName(value);
      notify();
      setNameDraft(null);
    } catch (e) {
      setNameError(errMsg(e));
    }
  };

  async function run(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  }

  const onShare = () =>
    run('share', async () => {
      try {
        await shareBackup();
      } catch (e) {
        Alert.alert('Backup failed', errMsg(e));
      }
    });

  const onSaveToFolder = () =>
    run('save', async () => {
      try {
        const name = await saveBackupToFolder();
        if (name) Alert.alert('Backup saved', `Saved as ${name} in the folder you chose.`);
      } catch (e) {
        Alert.alert('Backup failed', errMsg(e));
      }
    });

  const onRestore = () =>
    run('restore', async () => {
      let backup;
      try {
        backup = await pickBackupFile();
      } catch (e) {
        const title = e instanceof BackupValidationError ? 'Invalid backup file' : 'Could not read file';
        Alert.alert(title, `${errMsg(e)}\n\nYour current data has not been changed.`);
        return;
      }
      if (!backup) return;
      const s = backupSummary(backup);
      const when = s.exportedAt ? new Date(s.exportedAt).toLocaleString('en-IN') : 'unknown date';
      Alert.alert(
        'Replace all data?',
        `This backup from ${when} contains ${s.transactions} transactions, ${s.categories} categories and ${s.budgets} budgets.\n\n` +
          'Restoring will REPLACE everything currently in Ruvexa (it does not merge). ' +
          'Consider exporting a backup of your current data first.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Replace & restore',
            style: 'destructive',
            onPress: () =>
              run('restore', async () => {
                try {
                  await restoreBackup(backup);
                  await reloadTheme();
                  notify();
                  Alert.alert('Restore complete', `${s.transactions} transactions restored.`);
                } catch (e) {
                  Alert.alert('Restore failed', `${errMsg(e)}\n\nNo changes were made to your data.`);
                }
              }),
          },
        ],
      );
    });

  const confirmDanger = (title: string, message: string, action: string, fn: () => Promise<void>) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () =>
          run('danger', async () => {
            try {
              await fn();
              await reloadTheme();
              notify();
            } catch (e) {
              Alert.alert('Failed', errMsg(e));
            }
          }),
      },
    ]);

  const spinner = (key: string) => (busy === key ? <ActivityIndicator color={colors.primary} /> : undefined);

  return (
    <Screen edges={['bottom']}>
      <SectionHeader title="Profile" />
      <Card padded={false}>
        <Row
          icon="person-outline"
          title="Your name"
          subtitle={userName || 'Add your name for a personal greeting'}
          onPress={() => {
            setNameError(undefined);
            setNameDraft(userName);
          }}
        />
      </Card>

      <SectionHeader title="Appearance" />
      <Card>
        <AppText variant="label" muted style={{ marginBottom: spacing.sm }}>Theme</AppText>
        <Segmented<ThemePreference>
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={preference}
          onChange={(p) => setPreference(p).catch((e) => Alert.alert('Could not save', errMsg(e)))}
        />
      </Card>

      <SectionHeader title="General" />
      <Card padded={false}>
        <Row icon="cash-outline" title="Currency" right={<AppText muted>Indian Rupee (₹ INR)</AppText>} />
        <Divider />
        <Row icon="pricetags-outline" title="Manage categories" subtitle="Add, edit or delete categories" onPress={() => router.push('/categories')} />
      </Card>

      <SectionHeader title="Security" />
      <Card padded={false}>
        <Row
          icon="lock-closed-outline"
          title="App lock"
          subtitle={lockEnabled ? 'PIN required to open Ruvexa' : 'Protect Ruvexa with a 4-digit PIN'}
          onPress={() => router.push(lockEnabled ? '/pin?mode=disable' : '/pin?mode=set')}
          right={
            <Switch
              value={lockEnabled}
              onValueChange={(on) => router.push(on ? '/pin?mode=set' : '/pin?mode=disable')}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
              accessibilityLabel="App lock"
            />
          }
        />
        {lockEnabled && (
          <>
            <Divider />
            <Row icon="keypad-outline" title="Change PIN" onPress={() => router.push('/pin?mode=change')} />
            <Divider />
            <Row
              icon="finger-print"
              title="Unlock with fingerprint"
              subtitle={bio?.available === false ? 'No fingerprint set up on this phone' : 'Your PIN still works as a backup'}
              right={
                <Switch
                  value={!!bio?.enabled}
                  disabled={!bio?.available}
                  onValueChange={toggleBiometric}
                  trackColor={{ true: colors.primary, false: colors.border }}
                  thumbColor={colors.surface}
                  accessibilityLabel="Unlock with fingerprint"
                />
              }
            />
          </>
        )}
      </Card>

      <SectionHeader title="Backup & restore" />
      <Card padded={false}>
        <Row icon="share-outline" title="Export & share backup" subtitle="Save to Drive, Files, email, etc." onPress={onShare} right={spinner('share')} />
        <Divider />
        <Row icon="folder-open-outline" title="Save backup to device folder" subtitle="Choose a folder such as Downloads" onPress={onSaveToFolder} right={spinner('save')} />
        <Divider />
        <Row icon="cloud-download-outline" title="Restore from backup" subtitle="Replaces all current data" onPress={onRestore} right={spinner('restore')} />
      </Card>
      <AppText variant="small" color={colors.textFaint} style={{ marginTop: spacing.sm, paddingHorizontal: 4 }}>
        Backups are JSON files containing all transactions, categories, budgets and settings. Everything stays on your device —
        Ruvexa never uploads your data.
      </AppText>

      <SectionHeader title="Data management" />
      <Card padded={false}>
        <Row
          icon="trash-outline"
          title="Delete all transactions"
          subtitle="Keeps categories, budgets and settings"
          danger
          onPress={() =>
            confirmDanger('Delete all transactions?', 'Every transaction will be permanently removed. This cannot be undone.', 'Delete all', clearTransactions)
          }
          right={spinner('danger')}
        />
        <Divider />
        <Row
          icon="refresh-outline"
          title="Reset app"
          subtitle="Erase everything and start fresh"
          danger
          onPress={() =>
            confirmDanger(
              'Reset Ruvexa?',
              'All transactions, custom categories, budgets, settings and the app PIN will be permanently erased. This cannot be undone.',
              'Reset',
              async () => {
                await resetAllData();
                await pinLock.removePin();
                setLockEnabled(false);
              },
            )
          }
        />
      </Card>

      <SectionHeader title="About" />
      <Card padded={false}>
        <Row icon="information-circle-outline" title="Ruvexa" subtitle="Offline expense tracker" right={<AppText muted>v{Constants.expoConfig?.version ?? '1.0.0'}</AppText>} />
        <Divider />
        <Row icon="lock-closed-outline" title="Privacy" subtitle="No account, no internet, no tracking. Data is stored only on this device." />
      </Card>
      <View style={{ height: spacing.xl }} />

      <Sheet visible={nameDraft !== null} onClose={() => setNameDraft(null)} title="Your name">
        <Field label="Name" error={nameError} hint="Shown on Home, e.g. “Good afternoon, Asha”">
          <Input
            value={nameDraft ?? ''}
            onChangeText={(t) => {
              setNameError(undefined);
              setNameDraft(t);
            }}
            placeholder="Enter your name"
            autoFocus
            autoCapitalize="words"
            maxLength={USER_NAME_MAX}
            returnKeyType="done"
            onSubmitEditing={() => saveName(nameDraft ?? '')}
            error={!!nameError}
          />
        </Field>
        <Button title="Save" icon="checkmark" onPress={() => saveName(nameDraft ?? '')} />
        {!!userName && (
          <Button title="Remove name" variant="ghost" onPress={() => saveName('')} style={{ marginTop: spacing.sm }} />
        )}
      </Sheet>
    </Screen>
  );
}
