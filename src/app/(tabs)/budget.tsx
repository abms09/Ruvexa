import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { CategoryPickerSheet } from '../../components/pickers';
import {
  AppText, Button, Card, CategoryIcon, EmptyState, ErrorState, Field, IconButton, Input, LoadingState, ProgressBar, Screen, SectionHeader, Sheet,
} from '../../components/ui';
import { useDataChanged, useQuery } from '../../hooks/useData';
import { addMonths, formatMonth, monthRange, today } from '../../lib/dates';
import { formatINR, paiseToInput } from '../../lib/money';
import { validateBudgetAmount } from '../../lib/validation';
import { BudgetProgress, deleteBudget, getBudgetProgress, setBudget } from '../../services/budgets';
import { listCategories } from '../../services/categories';
import { radius, spacing } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeProvider';

interface Editing {
  categoryId: number | null;
  amount: string;
  isNew: boolean;
}

export default function BudgetScreen() {
  const { colors } = useTheme();
  const notify = useDataChanged();
  const [anchor, setAnchor] = useState(today());
  const range = monthRange(anchor);
  const { data, error, reload } = useQuery(() => getBudgetProgress(range), [range.start]);
  const { data: expenseCats = [] } = useQuery(() => listCategories('expense'));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [amountError, setAmountError] = useState<string>();
  const [catPicker, setCatPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const overall = data?.find((b) => b.categoryId === null);
  const categoryBudgets = data?.filter((b) => b.categoryId !== null) ?? [];
  const usedIds = new Set(categoryBudgets.map((b) => b.categoryId));
  const available = expenseCats.filter((c) => !usedIds.has(c.id));
  const isCurrentMonth = range.start === monthRange(today()).start;

  const openEdit = (b: BudgetProgress) => {
    setAmountError(undefined);
    setEditing({ categoryId: b.categoryId, amount: paiseToInput(b.limit), isNew: false });
  };

  const save = async () => {
    if (!editing) return;
    const v = validateBudgetAmount(editing.amount);
    if (v.error) return setAmountError(v.error);
    setSaving(true);
    try {
      await setBudget(editing.categoryId, v.amount!);
      notify();
      setEditing(null);
    } catch (e) {
      Alert.alert('Could not save budget', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = (b: BudgetProgress) =>
    Alert.alert('Delete budget?', `Remove the ${b.name.toLowerCase()} limit? Your transactions are not affected.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteBudget(b.id);
            notify();
            setEditing(null);
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  const editingBudget = editing && !editing.isNew ? data?.find((b) => b.categoryId === editing.categoryId) : undefined;
  const editingCat = editing?.categoryId != null ? expenseCats.find((c) => c.id === editing.categoryId) : undefined;

  return (
    <Screen title="Budget">
      <View style={styles.nav}>
        <IconButton icon="chevron-back" label="Previous month" onPress={() => setAnchor((a) => addMonths(a, -1))} />
        <View style={{ alignItems: 'center' }}>
          <AppText variant="h3">{formatMonth(anchor)}</AppText>
          {!isCurrentMonth && (
            <Pressable onPress={() => setAnchor(today())}>
              <AppText variant="small" color={colors.primary}>Back to this month</AppText>
            </Pressable>
          )}
        </View>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => setAnchor((a) => addMonths(a, 1))} />
      </View>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <LoadingState />
      ) : (
        <>
          {overall ? (
            <BudgetCard b={overall} big onPress={() => openEdit(overall)} />
          ) : (
            <Card onPress={() => { setAmountError(undefined); setEditing({ categoryId: null, amount: '', isNew: true }); }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[styles.addIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="add" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <AppText style={{ fontWeight: '600' }}>Set overall monthly budget</AppText>
                  <AppText variant="small" muted>A spending limit for all expenses each month</AppText>
                </View>
              </View>
            </Card>
          )}

          <SectionHeader
            title="Category budgets"
            action={available.length ? 'Add' : undefined}
            onAction={() => {
              setAmountError(undefined);
              setCatPicker(true);
            }}
          />
          {categoryBudgets.length === 0 ? (
            <Card>
              <EmptyState
                icon="pie-chart-outline"
                title="No category budgets"
                message="Set limits for categories like Food or Shopping to keep them in check."
                action="Add category budget"
                onAction={() => setCatPicker(true)}
              />
            </Card>
          ) : (
            categoryBudgets.map((b) => (
              <View key={b.id} style={{ marginBottom: spacing.md }}>
                <BudgetCard b={b} onPress={() => openEdit(b)} />
              </View>
            ))
          )}
          <AppText variant="small" color={colors.textFaint} style={{ textAlign: 'center', marginTop: spacing.md }}>
            Budgets repeat every month. Tap a budget to edit or delete it.
          </AppText>
        </>
      )}

      <CategoryPickerSheet
        visible={catPicker}
        onClose={() => setCatPicker(false)}
        categories={available}
        selectedId={null}
        title="Budget for category"
        onSelect={(id) => id != null && setEditing({ categoryId: id, amount: '', isNew: true })}
      />

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.categoryId == null ? 'Overall monthly budget' : `${editingCat?.name ?? 'Category'} budget`}
      >
        {editing && (
          <>
            <Field label="Monthly limit (₹)" error={amountError}>
              <Input
                value={editing.amount}
                onChangeText={(t) => {
                  setAmountError(undefined);
                  setEditing({ ...editing, amount: t.replace(/[^0-9.,]/g, '') });
                }}
                keyboardType="decimal-pad"
                placeholder="e.g. 20000"
                autoFocus
                error={!!amountError}
              />
            </Field>
            <Button title="Save budget" icon="checkmark" onPress={save} loading={saving} />
            {editingBudget && (
              <Button title="Delete budget" icon="trash-outline" variant="danger" onPress={() => remove(editingBudget)} style={{ marginTop: spacing.md }} />
            )}
          </>
        )}
      </Sheet>
    </Screen>
  );
}

function BudgetCard({ b, big, onPress }: { b: BudgetProgress; big?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const barColor = b.exceeded ? colors.expense : b.ratio >= 0.8 ? colors.warning : big ? colors.primary : b.color;
  return (
    <Card
      glass={big}
      onPress={onPress}
      style={b.exceeded ? { borderColor: colors.expense, borderWidth: 1, backgroundColor: colors.surface } : undefined}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <CategoryIcon icon={b.icon} color={big ? colors.primary : b.color} size={big ? 44 : 38} />
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <AppText style={{ fontWeight: '600' }}>{b.name}</AppText>
          <AppText variant="small" muted>
            {formatINR(b.spent)} of {formatINR(b.limit)}
          </AppText>
        </View>
        {b.exceeded ? (
          <View style={[styles.pill, { backgroundColor: colors.expenseSoft }]}>
            <Ionicons name="warning" size={12} color={colors.expense} />
            <AppText variant="small" color={colors.expense} style={{ fontWeight: '700', marginLeft: 4 }}>Exceeded</AppText>
          </View>
        ) : (
          <AppText variant="label" muted>{Math.round(b.ratio * 100)}%</AppText>
        )}
      </View>
      <View style={{ marginTop: spacing.md }}>
        <ProgressBar ratio={b.ratio} color={barColor} height={big ? 10 : 8} />
      </View>
      <AppText
        variant="small"
        style={{ marginTop: 8, fontWeight: '600' }}
        color={b.exceeded ? colors.expense : colors.textMuted}
      >
        {b.exceeded ? `${formatINR(-b.remaining)} over budget` : `${formatINR(b.remaining)} left`}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  addIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
});
