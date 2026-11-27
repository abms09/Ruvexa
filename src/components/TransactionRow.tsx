import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatDateShort } from '../lib/dates';
import { formatINR } from '../lib/money';
import { PAYMENT_METHOD_LABELS, TransactionWithCategory } from '../lib/types';
import { spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { AppText, CategoryIcon } from './ui';

export const TransactionRow = React.memo(function TransactionRow({
  tx, showDate = true,
}: { tx: TransactionWithCategory; showDate?: boolean }) {
  const { colors } = useTheme();
  const isIncome = tx.type === 'income';
  const meta = [showDate ? formatDateShort(tx.date) : null, PAYMENT_METHOD_LABELS[tx.paymentMethod]]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={() => router.push(`/transaction/${tx.id}`)}
      android_ripple={{ color: colors.surfaceAlt }}
      style={styles.row}
      accessibilityLabel={`${tx.categoryName} ${formatINR(tx.amount)}`}
    >
      <CategoryIcon icon={tx.categoryIcon} color={tx.categoryColor} />
      <View style={{ flex: 1, marginHorizontal: spacing.md }}>
        <AppText numberOfLines={1} style={{ fontWeight: '600' }}>
          {tx.description || tx.categoryName}
        </AppText>
        <AppText variant="small" muted numberOfLines={1} style={{ marginTop: 2 }}>
          {tx.description ? `${tx.categoryName} · ${meta}` : meta}
        </AppText>
      </View>
      <AppText style={{ fontWeight: '700' }} color={isIncome ? colors.income : colors.text}>
        {isIncome ? '+' : '-'}
        {formatINR(tx.amount)}
      </AppText>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: spacing.lg },
});
