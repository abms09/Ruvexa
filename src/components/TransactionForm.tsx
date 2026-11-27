import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '../hooks/useData';
import { today } from '../lib/dates';
import { PAYMENT_METHOD_ICONS, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, TransactionType } from '../lib/types';
import { DESCRIPTION_MAX, TransactionForm as FormState, TransactionInput, validateTransactionForm } from '../lib/validation';
import { listCategories } from '../services/categories';
import { font, radius, spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { CategoryPickerSheet, DateField } from './pickers';
import { AppText, Button, CategoryIcon, Field, Input, Segmented } from './ui';

export function TransactionForm({
  initial, submitLabel, onSubmit,
}: {
  initial?: Partial<FormState>;
  submitLabel: string;
  onSubmit: (input: TransactionInput) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [form, setForm] = useState<FormState>({
    type: 'expense',
    amount: '',
    categoryId: null,
    date: today(),
    description: '',
    paymentMethod: 'upi',
    ...initial,
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { data: categories = [] } = useQuery(() => listCategories(form.type), [form.type]);

  const selected = useMemo(() => categories.find((c) => c.id === form.categoryId), [categories, form.categoryId]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // Categories belong to one type, so switching income/expense clears the chosen category.
  const changeType = (type: TransactionType) => {
    if (type === form.type) return;
    setForm((f) => ({ ...f, type, categoryId: null }));
    setErrors((e) => ({ ...e, type: undefined, categoryId: undefined }));
  };

  const accent = form.type === 'income' ? colors.income : colors.expense;

  async function submit() {
    const res = validateTransactionForm(form);
    setErrors(res.errors);
    if (!res.value) return;
    setSaving(true);
    try {
      await onSubmit(res.value);
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Segmented<TransactionType>
            options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]}
            value={form.type}
            onChange={changeType}
            colorFor={(v) => (v === 'income' ? colors.income : colors.expense)}
          />

          <View style={[styles.amountBox, { borderColor: errors.amount ? colors.expense : colors.border, backgroundColor: colors.surface }]}>
            <AppText style={styles.rupee} color={accent}>₹</AppText>
            <TextInput
              value={form.amount}
              onChangeText={(t) => set('amount', t.replace(/[^0-9.,]/g, ''))}
              placeholder="0"
              placeholderTextColor={colors.textFaint}
              keyboardType="decimal-pad"
              autoFocus={!initial?.amount}
              accessibilityLabel="Amount"
              style={[styles.amountInput, { color: colors.text }]}
              maxLength={14}
            />
          </View>
          {errors.amount && (
            <AppText variant="small" color={colors.expense} style={{ marginTop: -8, marginBottom: spacing.md }}>{errors.amount}</AppText>
          )}

          <Field label="Category" error={errors.categoryId}>
            <Pressable
              onPress={() => setPickerOpen(true)}
              accessibilityRole="button"
              style={[styles.select, { backgroundColor: colors.surface, borderColor: errors.categoryId ? colors.expense : colors.border }]}
            >
              {selected ? (
                <>
                  <CategoryIcon icon={selected.icon} color={selected.color} size={30} />
                  <AppText style={{ flex: 1, marginLeft: 10 }}>{selected.name}</AppText>
                </>
              ) : (
                <AppText style={{ flex: 1 }} color={colors.textFaint}>Choose a category</AppText>
              )}
              <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
            </Pressable>
          </Field>

          <Field label="Date" error={errors.date}>
            <DateField value={form.date} onChange={(d) => set('date', d)} error={!!errors.date} />
          </Field>

          <Field label="Payment method" error={errors.paymentMethod}>
            {/* Four equal tiles on one row (icon above label) so "Bank Transfer" never wraps. */}
            <View style={styles.pmRow}>
              {PAYMENT_METHODS.map((m) => {
                const selected = form.paymentMethod === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => set('paymentMethod', m)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={PAYMENT_METHOD_LABELS[m]}
                    style={({ pressed }) => [
                      styles.pmTile,
                      {
                        backgroundColor: selected ? accent : colors.surface,
                        borderColor: selected ? accent : colors.border,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Ionicons name={PAYMENT_METHOD_ICONS[m]} size={18} color={selected ? colors.onAccent : colors.textMuted} />
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={[font.small, styles.pmLabel, { color: selected ? colors.onAccent : colors.text }]}
                    >
                      {PAYMENT_METHOD_LABELS[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>

          <Field label="Description (optional)" error={errors.description} hint={`${form.description.length}/${DESCRIPTION_MAX}`}>
            <Input
              value={form.description}
              onChangeText={(t) => set('description', t)}
              placeholder="e.g. Groceries at the market"
              maxLength={DESCRIPTION_MAX}
              error={!!errors.description}
            />
          </Field>
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
          <Button title={submitLabel} onPress={submit} loading={saving} color={accent} icon="checkmark" />
        </View>
      </KeyboardAvoidingView>

      <CategoryPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        categories={categories}
        selectedId={form.categoryId}
        onSelect={(id) => id != null && set('categoryId', id)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    marginVertical: spacing.lg,
    height: 76,
  },
  rupee: { fontSize: 30, fontWeight: '700', marginRight: 6 },
  amountInput: { flex: 1, fontSize: 34, fontWeight: '700', letterSpacing: -0.5 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  pmRow: { flexDirection: 'row', gap: spacing.sm },
  pmTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  pmLabel: { marginTop: 4, fontWeight: '600' },
  footer: { padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth },
});
