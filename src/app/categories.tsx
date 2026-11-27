import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { CategoryPickerSheet } from '../components/pickers';
import {
  AppText, Button, Card, CategoryIcon, Divider, ErrorState, Field, IconName, Input, LoadingState, Screen, Segmented, Sheet,
} from '../components/ui';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../db/seed';
import { useDataChanged, useQuery } from '../hooks/useData';
import { Category, TransactionType } from '../lib/types';
import { CATEGORY_NAME_MAX, validateCategoryName } from '../lib/validation';
import {
  countTransactionsForCategory, createCategory, deleteCategory, listCategories, updateCategory,
} from '../services/categories';
import { radius, spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';

interface Draft {
  id?: number;
  name: string;
  icon: string;
  color: string;
  isDefault?: boolean;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Categories() {
  const { colors } = useTheme();
  const notify = useDataChanged();
  const [type, setType] = useState<TransactionType>('expense');
  const { data, error, reload } = useQuery(() => listCategories(type), [type]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [nameError, setNameError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [reassign, setReassign] = useState<{ cat: Category; count: number } | null>(null);

  const defaults = data?.filter((c) => c.isDefault) ?? [];
  const custom = data?.filter((c) => !c.isDefault) ?? [];

  const save = async () => {
    if (!draft) return;
    const err = validateCategoryName(draft.name);
    if (err) return setNameError(err);
    setSaving(true);
    try {
      if (draft.id) await updateCategory(draft.id, draft);
      else await createCategory({ ...draft, type });
      notify();
      setDraft(null);
    } catch (e) {
      setNameError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const startDelete = async (cat: Category) => {
    try {
      const count = await countTransactionsForCategory(cat.id);
      if (count > 0) {
        setDraft(null);
        setReassign({ cat, count });
        return;
      }
      Alert.alert('Delete category?', `"${cat.name}" will be removed. Any budget for it is also removed.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(cat.id);
              notify();
              setDraft(null);
            } catch (e) {
              Alert.alert('Could not delete', errMsg(e));
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert('Could not delete', errMsg(e));
    }
  };

  const doReassign = (targetId: number | null) => {
    if (!reassign || targetId == null) return;
    const { cat, count } = reassign;
    const target = data?.find((c) => c.id === targetId);
    Alert.alert(
      'Move & delete?',
      `${count} transaction${count === 1 ? '' : 's'} will be moved from "${cat.name}" to "${target?.name}", then "${cat.name}" will be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Move & delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(cat.id, targetId);
              notify();
            } catch (e) {
              Alert.alert('Could not delete', errMsg(e));
            }
          },
        },
      ],
    );
  };

  const renderRow = (c: Category, i: number, arr: Category[]) => (
    <View key={c.id}>
      <Pressable
        onPress={() => {
          setNameError(undefined);
          setDraft({ id: c.id, name: c.name, icon: c.icon, color: c.color, isDefault: c.isDefault });
        }}
        android_ripple={{ color: colors.surfaceAlt }}
        style={styles.row}
        accessibilityLabel={`Edit ${c.name}`}
      >
        <CategoryIcon icon={c.icon} color={c.color} size={36} />
        <AppText style={{ flex: 1, marginLeft: spacing.md, fontWeight: '500' }}>{c.name}</AppText>
        {c.isDefault && (
          <AppText variant="small" color={colors.textFaint} style={{ marginRight: spacing.sm }}>Default</AppText>
        )}
        <Ionicons name="create-outline" size={18} color={colors.textFaint} />
      </Pressable>
      {i < arr.length - 1 && <Divider />}
    </View>
  );

  return (
    <Screen edges={['bottom']}>
      <Segmented<TransactionType>
        options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]}
        value={type}
        onChange={setType}
      />
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <LoadingState />
      ) : (
        <>
          <View style={styles.headerRow}>
            <AppText variant="h3">Custom</AppText>
            <Button
              title="New"
              icon="add"
              variant="secondary"
              style={{ height: 36 }}
              onPress={() => {
                setNameError(undefined);
                setDraft({ name: '', icon: CATEGORY_ICONS[0], color: CATEGORY_COLORS[0] });
              }}
            />
          </View>
          <Card padded={false}>
            {custom.length ? (
              custom.map(renderRow)
            ) : (
              <AppText muted style={{ padding: spacing.lg }}>No custom {type} categories yet.</AppText>
            )}
          </Card>
          <AppText variant="h3" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>Built-in</AppText>
          <Card padded={false}>{defaults.map(renderRow)}</Card>
        </>
      )}

      <Sheet visible={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit category' : `New ${type} category`}>
        {draft && (
          <>
            <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
              <CategoryIcon icon={draft.icon} color={draft.color} size={60} />
            </View>
            <Field label="Name" error={nameError}>
              <Input
                value={draft.name}
                onChangeText={(t) => {
                  setNameError(undefined);
                  setDraft({ ...draft, name: t });
                }}
                placeholder="e.g. Pets"
                maxLength={CATEGORY_NAME_MAX}
                error={!!nameError}
              />
            </Field>
            <AppText variant="label" muted style={{ marginBottom: 8 }}>Colour</AppText>
            <View style={styles.wrap}>
              {CATEGORY_COLORS.map((col) => (
                <Pressable
                  key={col}
                  onPress={() => setDraft({ ...draft, color: col })}
                  accessibilityLabel={`Colour ${col}`}
                  style={[styles.swatch, { backgroundColor: col, borderColor: draft.color === col ? colors.text : 'transparent' }]}
                />
              ))}
            </View>
            <AppText variant="label" muted style={{ marginTop: spacing.md, marginBottom: 8 }}>Icon</AppText>
            <View style={styles.wrap}>
              {CATEGORY_ICONS.map((ic) => (
                <Pressable
                  key={ic}
                  onPress={() => setDraft({ ...draft, icon: ic })}
                  style={[styles.iconCell, { backgroundColor: draft.icon === ic ? draft.color + '26' : colors.surfaceAlt, borderColor: draft.icon === ic ? draft.color : 'transparent' }]}
                >
                  <Ionicons name={ic as IconName} size={20} color={draft.icon === ic ? draft.color : colors.textMuted} />
                </Pressable>
              ))}
            </View>
            <Button title="Save" icon="checkmark" onPress={save} loading={saving} style={{ marginTop: spacing.lg }} />
            {draft.isDefault && (
              <AppText variant="small" color={colors.textFaint} style={{ textAlign: 'center', marginTop: spacing.md }}>
                Built-in categories can be renamed and restyled, but not deleted.
              </AppText>
            )}
            {draft.id && !draft.isDefault && (
              <Button
                title="Delete category"
                icon="trash-outline"
                variant="danger"
                style={{ marginTop: spacing.md }}
                onPress={() => {
                  const c = data?.find((x) => x.id === draft.id);
                  if (c) startDelete(c);
                }}
              />
            )}
          </>
        )}
      </Sheet>

      <CategoryPickerSheet
        visible={!!reassign}
        onClose={() => setReassign(null)}
        categories={(data ?? []).filter((c) => c.id !== reassign?.cat.id)}
        selectedId={null}
        title={reassign ? `Move ${reassign.count} transaction${reassign.count === 1 ? '' : 's'} to…` : ''}
        onSelect={doReassign}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: spacing.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 3 },
  iconCell: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
});
