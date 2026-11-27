import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { AppText, Button, Card, CategoryIcon, Divider, EmptyState, ErrorState, LoadingState, Row, Screen } from '../../components/ui';
import { useDataChanged, useQuery } from '../../hooks/useData';
import { formatRelativeDay } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { PAYMENT_METHOD_LABELS } from '../../lib/types';
import { deleteTransaction, getTransaction } from '../../services/transactions';
import { spacing } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeProvider';

function formatTimestamp(ts: string) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function TransactionDetails() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const notify = useDataChanged();
  const { data: tx, loading, error, reload } = useQuery(() => getTransaction(txId), [txId]);

  if (error) return <Screen edges={[]}><ErrorState message={error} onRetry={reload} /></Screen>;
  if (loading && tx === undefined) return <Screen edges={[]}><LoadingState /></Screen>;
  if (!tx) {
    return (
      <Screen edges={[]}>
        <EmptyState icon="search" title="Transaction not found" message="It may have been deleted." action="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }

  const isIncome = tx.type === 'income';

  const confirmDelete = () =>
    Alert.alert('Delete transaction?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTransaction(tx.id);
            notify();
            router.back();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  return (
    <Screen edges={['bottom']}>
      <View style={styles.hero}>
        <CategoryIcon icon={tx.categoryIcon} color={tx.categoryColor} size={64} />
        <AppText variant="label" muted style={{ marginTop: spacing.md }}>{tx.categoryName}</AppText>
        <AppText style={styles.amount} color={isIncome ? colors.income : colors.expense}>
          {isIncome ? '+' : '-'}{formatINR(tx.amount)}
        </AppText>
        <View style={[styles.badge, { backgroundColor: isIncome ? colors.incomeSoft : colors.expenseSoft }]}>
          <AppText variant="small" color={isIncome ? colors.income : colors.expense} style={{ fontWeight: '600' }}>
            {isIncome ? 'Income' : 'Expense'}
          </AppText>
        </View>
      </View>

      <Card padded={false}>
        <Row icon="calendar-outline" title="Date" right={<AppText muted>{formatRelativeDay(tx.date)}</AppText>} />
        <Divider />
        <Row icon="card-outline" title="Payment method" right={<AppText muted>{PAYMENT_METHOD_LABELS[tx.paymentMethod]}</AppText>} />
        <Divider />
        <Row icon="pricetag-outline" title="Category" right={<AppText muted>{tx.categoryName}</AppText>} />
        <Divider />
        <Row icon="document-text-outline" title="Description" subtitle={tx.description || 'No description'} />
      </Card>

      <AppText variant="small" color={colors.textFaint} style={{ marginTop: spacing.md, textAlign: 'center' }}>
        Added {formatTimestamp(tx.createdAt)}
        {tx.updatedAt !== tx.createdAt ? ` · Edited ${formatTimestamp(tx.updatedAt)}` : ''}
      </AppText>

      <Button
        title="Repeat transaction"
        icon="copy-outline"
        variant="secondary"
        onPress={() => router.push(`/transaction/new?copyFrom=${tx.id}`)}
        style={{ marginTop: spacing.xl }}
      />
      <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
        <Button title="Delete" icon="trash-outline" variant="danger" onPress={confirmDelete} style={{ flex: 1 }} />
        <Button title="Edit" icon="create-outline" onPress={() => router.push(`/transaction/edit/${tx.id}`)} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.xl },
  amount: { fontSize: 36, fontWeight: '800', letterSpacing: -1, marginVertical: 6 },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
});
