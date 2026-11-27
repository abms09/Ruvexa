import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Donut, TotalsComparison, TrendChart } from '../../components/charts';
import { CalendarMode, CalendarSheet } from '../../components/CalendarSheet';
import { TransactionRow } from '../../components/TransactionRow';
import {
  AppText, Card, CategoryIcon, EmptyState, ErrorState, IconButton, LoadingState, ProgressBar, Screen, Segmented, SectionHeader,
} from '../../components/ui';
import { useQuery } from '../../hooks/useData';
import { formatMonth, formatRange, formatRelativeDay, today } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { PAYMENT_METHOD_ICONS, PAYMENT_METHOD_LABELS } from '../../lib/types';
import { compareSpending, getReport, ReportPeriod, shiftAnchor } from '../../services/reports';
import { listTransactions } from '../../services/transactions';
import { radius, spacing } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeProvider';

export default function Reports() {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [anchor, setAnchor] = useState(today());
  const [pickerOpen, setPickerOpen] = useState(false);
  const { data: report, error, reload } = useQuery(() => getReport(period, anchor), [period, anchor]);
  // Daily view also lists that day's individual payments.
  const { data: dayTransactions = [] } = useQuery(
    () => (period === 'daily' ? listTransactions({ range: { start: anchor, end: anchor }, sort: 'newest' }) : Promise.resolve([])),
    [period, anchor],
  );

  const label = !report
    ? ''
    : period === 'daily'
      ? formatRelativeDay(anchor)
      : period === 'monthly'
        ? formatMonth(anchor)
        : formatRange(report.range);
  const isFuture = report ? report.range.end >= today() : true;

  return (
    <Screen title="Reports">
      <Segmented<ReportPeriod>
        options={[
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setAnchor(today());
        }}
      />

      <View style={styles.nav}>
        <IconButton icon="chevron-back" label="Previous period" onPress={() => setAnchor((a) => shiftAnchor(period, a, -1))} />
        <Pressable
          onPress={() => setPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}. Choose a ${PICKER_MODE[period]}`}
          hitSlop={8}
          style={({ pressed }) => [styles.dateButton, { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <AppText variant="h3" style={{ marginLeft: 6 }}>{label}</AppText>
          <Ionicons name="chevron-down" size={14} color={colors.textMuted} style={{ marginLeft: 4 }} />
        </Pressable>
        <IconButton
          icon="chevron-forward"
          label="Next period"
          onPress={() => !isFuture && setAnchor((a) => shiftAnchor(period, a, 1))}
          color={isFuture ? colors.textFaint : undefined}
        />
      </View>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !report ? (
        <LoadingState />
      ) : (
        <>
          <View style={styles.statRow}>
            <Stat label="Income" value={report.totals.income} color={colors.income} bg={colors.incomeSoft} icon="arrow-down" />
            <Stat label="Expenses" value={report.totals.expense} color={colors.expense} bg={colors.expenseSoft} icon="arrow-up" />
          </View>
          <Card glass style={{ marginTop: spacing.md }}>
            <View style={styles.netRow}>
              <View>
                <AppText variant="label" muted>Net savings</AppText>
                <AppText variant="h2" color={report.net >= 0 ? colors.income : colors.expense}>
                  {report.net >= 0 ? '+' : ''}{formatINR(report.net)}
                </AppText>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <AppText variant="small" muted>{report.transactionCount} transactions</AppText>
                {period !== 'daily' && (
                  <AppText variant="small" muted>Avg. {formatINR(report.avgDailyExpense)}/day spent</AppText>
                )}
              </View>
            </View>
            <ComparisonLine
              current={report.totals.expense}
              previous={report.previous.expense}
              period={period}
              isCurrent={report.range.end >= today()}
            />
          </Card>

          {report.transactionCount === 0 ? (
            <Card style={{ marginTop: spacing.lg }}>
              <EmptyState icon="bar-chart-outline" title="No data for this period" message="Transactions you add for these dates will appear here." />
            </Card>
          ) : (
            <>
              {period === 'daily' && dayTransactions.length > 0 && (
                <>
                  <SectionHeader title={`Transactions (${dayTransactions.length})`} />
                  <Card padded={false} style={{ overflow: 'hidden' }}>
                    {dayTransactions.map((tx) => (
                      <TransactionRow key={tx.id} tx={tx} showDate={false} />
                    ))}
                  </Card>
                </>
              )}

              <SectionHeader title="Income vs expense" />
              <Card>
                <TotalsComparison income={report.totals.income} expense={report.totals.expense} />
                <AppText variant="small" muted>
                  {report.totals.income > 0
                    ? `You spent ${Math.round((report.totals.expense / report.totals.income) * 100)}% of your income.`
                    : 'No income recorded in this period.'}
                </AppText>
              </Card>

              <SectionHeader title="Spending trend" />
              <Card>
                <AppText variant="small" muted style={{ marginBottom: 8 }}>{report.trendTitle}</AppText>
                <TrendChart data={report.trend} />
              </Card>

              <SectionHeader title="Spending by category" />
              <Card>
                {report.breakdown.length === 0 ? (
                  <AppText muted>No expenses in this period.</AppText>
                ) : (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
                      <Donut
                        slices={report.breakdown.map((b) => ({ value: b.amount, color: b.color }))}
                        centerLabel={formatINR(report.totals.expense, { compact: true })}
                      />
                    </View>
                    {report.breakdown.map((b) => (
                      <View key={b.categoryId} style={styles.catRow}>
                        <CategoryIcon icon={b.icon} color={b.color} size={36} />
                        <View style={{ flex: 1, marginLeft: spacing.md }}>
                          <View style={styles.catTop}>
                            <AppText style={{ fontWeight: '600' }}>{b.name}</AppText>
                            <AppText style={{ fontWeight: '600' }}>{formatINR(b.amount)}</AppText>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={{ flex: 1 }}><ProgressBar ratio={b.share} color={b.color} height={6} /></View>
                            <AppText variant="small" muted style={{ width: 38, textAlign: 'right' }}>{Math.round(b.share * 100)}%</AppText>
                          </View>
                        </View>
                      </View>
                    ))}
                  </>
                )}
              </Card>

              {report.paymentBreakdown.length > 0 && (
                <>
                  <SectionHeader title="Spending by payment method" />
                  <Card>
                    {report.paymentBreakdown.map((p, i) => (
                      <View key={p.method} style={[styles.catRow, i === report.paymentBreakdown.length - 1 && { marginBottom: 0 }]}>
                        <View style={[styles.pmIcon, { backgroundColor: colors.primarySoft }]}>
                          <Ionicons name={PAYMENT_METHOD_ICONS[p.method]} size={18} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1, marginLeft: spacing.md }}>
                          <View style={styles.catTop}>
                            <AppText style={{ fontWeight: '600' }}>{PAYMENT_METHOD_LABELS[p.method]}</AppText>
                            <AppText style={{ fontWeight: '600' }}>{formatINR(p.amount)}</AppText>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={{ flex: 1 }}><ProgressBar ratio={p.share} color={colors.primary} height={6} /></View>
                            <AppText variant="small" muted style={{ width: 38, textAlign: 'right' }}>{Math.round(p.share * 100)}%</AppText>
                          </View>
                        </View>
                      </View>
                    ))}
                  </Card>
                </>
              )}
            </>
          )}
        </>
      )}
      {pickerOpen && (
        <CalendarSheet
          mode={PICKER_MODE[period]}
          value={anchor}
          max={today()}
          onChange={setAnchor}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </Screen>
  );
}

/** Daily picks a day, Weekly a Mon–Sun week, Monthly a month. */
const PICKER_MODE: Record<ReportPeriod, CalendarMode> = { daily: 'day', weekly: 'week', monthly: 'month' };

const PREVIOUS_LABEL: Record<ReportPeriod, { current: string; past: string }> = {
  daily: { current: 'yesterday', past: 'the day before' },
  weekly: { current: 'last week', past: 'the week before' },
  monthly: { current: 'last month', past: 'the month before' },
};

/** "You spent 12% less than last month (₹1,200 less)". */
function ComparisonLine({
  current, previous, period, isCurrent,
}: { current: number; previous: number; period: ReportPeriod; isCurrent: boolean }) {
  const { colors } = useTheme();
  const c = compareSpending(current, previous);
  const prev = isCurrent ? PREVIOUS_LABEL[period].current : PREVIOUS_LABEL[period].past;
  const soFar = isCurrent && period !== 'daily' ? ' so far' : '';
  let icon: 'trending-down' | 'trending-up' | 'remove' = 'remove';
  let color = colors.textMuted;
  let text: string;
  if (c.direction === 'no-previous') {
    text = `No spending recorded ${prev} to compare with.`;
  } else if (c.direction === 'same') {
    text = current === 0 ? `No spending here or ${prev}.` : `You've spent about the same as ${prev}${soFar}.`;
  } else {
    const pct = Math.round((c.ratio ?? 0) * 100);
    const less = c.direction === 'less';
    icon = less ? 'trending-down' : 'trending-up';
    color = less ? colors.income : colors.expense;
    text = `You've spent ${pct}% ${less ? 'less' : 'more'} than ${prev}${soFar} (${formatINR(c.difference)} ${less ? 'less' : 'more'}).`;
  }
  return (
    <View style={[styles.compare, { borderTopColor: colors.border }]}>
      <Ionicons name={icon} size={16} color={color} />
      <AppText variant="small" color={c.direction === 'more' || c.direction === 'less' ? color : colors.textMuted} style={{ flex: 1, marginLeft: 8 }}>
        {text}
      </AppText>
    </View>
  );
}

function Stat({ label, value, color, bg, icon }: { label: string; value: number; color: string; bg: string; icon: 'arrow-down' | 'arrow-up' }) {
  return (
    <Card glass style={{ flex: 1 }}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <AppText variant="label" muted style={{ marginTop: spacing.sm }}>{label}</AppText>
      <AppText variant="h3" style={{ fontWeight: '700', marginTop: 2 }} numberOfLines={1}>{formatINR(value)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.lg },
  dateButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  statRow: { flexDirection: 'row', gap: spacing.md },
  statIcon: { width: 32, height: 32, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  netRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  pmIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  compare: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
