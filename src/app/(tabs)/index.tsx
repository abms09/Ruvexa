import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IncomeExpenseBars } from '../../components/charts';
import { HeroSheen } from '../../components/glass';
import { MetallicText } from '../../components/metallic';
import { TransactionRow } from '../../components/TransactionRow';
import {
  AppText, Card, EmptyState, ErrorState, IconButton, IconName, LoadingState, ProgressBar, Screen, SectionHeader,
} from '../../components/ui';
import { useQuery } from '../../hooks/useData';
import { monthRange, today } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { getBudgetProgress } from '../../services/budgets';
import { getMonthlySeries } from '../../services/reports';
import { getUserName } from '../../services/settings';
import { getTotals, listTransactions } from '../../services/transactions';
import { radius, spacing } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeProvider';

async function loadDashboard() {
  const t = today();
  const month = monthRange(t);
  const [allTime, monthTotals, recent, budgets, series] = await Promise.all([
    getTotals(),
    getTotals(month),
    listTransactions({ limit: 5 }),
    getBudgetProgress(month),
    getMonthlySeries(t, 6),
  ]);
  return {
    balance: allTime.income - allTime.expense,
    monthTotals,
    recent,
    overall: budgets.find((b) => b.categoryId === null) ?? null,
    series,
  };
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Title, current month and the Settings button. Shown in every state so Settings is always reachable. */
function DashboardHeader() {
  const { data: name } = useQuery(getUserName);
  return (
    <View style={styles.header}>
      <View style={{ flexShrink: 1 }}>
        <AppText variant="label" muted numberOfLines={1}>
          {name ? `${greeting()}, ${name}` : greeting()}
        </AppText>
        <MetallicText fontSize={28} fontWeight="800" letterSpacing={-0.5} width={128}>Ruvexa</MetallicText>
      </View>
      <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
    </View>
  );
}

export default function Dashboard() {
  const { colors } = useTheme();
  const { data, loading, error, reload } = useQuery(loadDashboard);

  if (error) {
    return (
      <Screen>
        <DashboardHeader />
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <DashboardHeader />
        {loading ? <LoadingState /> : null}
      </Screen>
    );
  }

  const { balance, monthTotals, recent, overall, series } = data;
  const hasAny = recent.length > 0;

  return (
    <Screen>
      <DashboardHeader />

      {/* Balance hero */}
      <View style={[styles.hero, { backgroundColor: colors.heroStart, borderColor: colors.gold + '59' }]}>
        <HeroSheen />
        <AppText variant="label" color={colors.gold} style={{ letterSpacing: 0.4 }}>Total balance</AppText>
        <MetallicText
          tone="onDark"
          fontSize={formatINR(balance).length > 13 ? 27 : 34}
          letterSpacing={-0.8}
          style={styles.heroAmount}
        >
          {formatINR(balance)}
        </MetallicText>
        <View style={styles.heroRow}>
          <HeroStat icon="arrow-down" label="Income this month" value={monthTotals.income} tint="#34D399" />
          <View style={[styles.heroDivider, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
          <HeroStat icon="arrow-up" label="Expenses this month" value={monthTotals.expense} tint="#F87171" />
        </View>
      </View>

      {/* Remaining budget */}
      <Card glass style={{ marginTop: spacing.lg }} onPress={() => router.push('/budget')}>
        {overall ? (
          <>
            <View style={styles.budgetTop}>
              <AppText variant="label" muted>Remaining budget</AppText>
              <AppText variant="small" muted>of {formatINR(overall.limit)}</AppText>
            </View>
            <AppText variant="h2" color={overall.exceeded ? colors.expense : colors.text} style={{ marginVertical: 6 }}>
              {overall.exceeded ? `${formatINR(-overall.remaining)} over` : formatINR(overall.remaining)}
            </AppText>
            <ProgressBar
              ratio={overall.ratio}
              color={overall.exceeded ? colors.expense : overall.ratio > 0.8 ? colors.warning : colors.primary}
            />
            <AppText variant="small" muted style={{ marginTop: 6 }}>
              {Math.round(overall.ratio * 100)}% of monthly budget used
            </AppText>
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={[styles.iconBubble, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="wallet-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <AppText style={{ fontWeight: '600' }}>Set a monthly budget</AppText>
              <AppText variant="small" muted>Track how much you have left to spend</AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </View>
        )}
      </Card>

      <SectionHeader title="Income vs expense" action="Reports" onAction={() => router.push('/reports')} />
      <Card glass>
        <AppText variant="small" muted style={{ marginBottom: 8 }}>Last 6 months</AppText>
        <IncomeExpenseBars data={series} />
      </Card>

      <SectionHeader title="Recent transactions" action={hasAny ? 'See all' : undefined} onAction={() => router.push('/activity')} />
      <Card glass padded={false} style={{ overflow: 'hidden' }}>
        {hasAny ? (
          recent.map((tx) => <TransactionRow key={tx.id} tx={tx} />)
        ) : (
          <EmptyState
            icon="receipt-outline"
            title="No transactions yet"
            message="Add your first income or expense to see it here."
            action="Add transaction"
            onAction={() => router.push('/transaction/new')}
          />
        )}
      </Card>
    </Screen>
  );
}

function HeroStat({ icon, label, value, tint }: { icon: IconName; label: string; value: number; tint: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
        <View style={[styles.heroIcon, { backgroundColor: tint + '33' }]}>
          <Ionicons name={icon} size={12} color={tint} />
        </View>
        <AppText variant="small" color={colors.heroMuted} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</AppText>
      </View>
      <AppText variant="h3" color={colors.heroText} style={{ fontWeight: '700' }}>{formatINR(value)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  // Charcoal 'velvet' card with a fine gold edge.
  hero: { borderRadius: radius.xl, padding: spacing.xl, borderWidth: 1, overflow: 'hidden' },
  heroAmount: { marginTop: 6, marginBottom: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroDivider: { width: 1, height: 36, marginHorizontal: spacing.md },
  heroIcon: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  budgetTop: { flexDirection: 'row', justifyContent: 'space-between' },
  iconBubble: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
