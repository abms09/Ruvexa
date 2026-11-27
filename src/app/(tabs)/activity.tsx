import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenBackdrop } from '../../components/glass';
import { CategoryPickerSheet, DateField } from '../../components/pickers';
import { TransactionRow } from '../../components/TransactionRow';
import {
  AppText, Button, Chip, EmptyState, ErrorState, IconButton, Input, LoadingState, Sheet,
} from '../../components/ui';
import { useQuery } from '../../hooks/useData';
import { addDays, addMonths, DateRange, formatRange, formatRelativeDay, monthRange, today } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { TransactionType } from '../../lib/types';
import { listCategories } from '../../services/categories';
import { listTransactions, summarizeTransactions, TransactionFilter } from '../../services/transactions';
import { radius, spacing } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeProvider';

/** Transactions loaded per page while scrolling. */
const PAGE_SIZE = 100;

type DatePreset = 'all' | 'month' | 'lastMonth' | '7d' | '30d' | 'custom';
const PRESET_LABELS: Record<DatePreset, string> = {
  all: 'All time', month: 'This month', lastMonth: 'Last month', '7d': 'Last 7 days', '30d': 'Last 30 days', custom: 'Custom',
};

function presetRange(p: DatePreset, custom: DateRange): DateRange | undefined {
  const t = today();
  switch (p) {
    case 'month': return monthRange(t);
    case 'lastMonth': return monthRange(addMonths(t, -1));
    case '7d': return { start: addDays(t, -6), end: t };
    case '30d': return { start: addDays(t, -29), end: t };
    case 'custom': return custom;
    default: return undefined;
  }
}

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function Activity() {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [preset, setPreset] = useState<DatePreset>('all');
  const [custom, setCustom] = useState<DateRange>({ start: addDays(today(), -30), end: today() });
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);

  const range = presetRange(preset, custom);
  const { data: categories = [] } = useQuery(() => listCategories(type === 'all' ? undefined : type), [type]);

  // Rows load page by page (smooth even with years of data); totals come from one SUM query.
  const filter: TransactionFilter = {
    search: q,
    type: type === 'all' ? undefined : type,
    categoryId: categoryId ?? undefined,
    range,
    sort,
  };
  const filterKey = JSON.stringify([q, type, categoryId, range?.start, range?.end, sort]);
  const [page, setPage] = useState({ key: filterKey, limit: PAGE_SIZE });
  const limit = page.key === filterKey ? page.limit : PAGE_SIZE; // new filters start from page 1
  const { data: result, loading, error, reload } = useQuery(async () => {
    const [rows, summary] = await Promise.all([
      listTransactions({ ...filter, limit }),
      summarizeTransactions(filter),
    ]);
    return { rows, summary };
  }, [filterKey, limit]);
  const data = result?.rows;
  const totals = result?.summary ?? { count: 0, income: 0, expense: 0 };
  const hasMore = !!data && data.length < totals.count;
  const loadMore = () => {
    if (hasMore && !loading) setPage({ key: filterKey, limit: limit + PAGE_SIZE });
  };

  const sections = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>>();
    for (const tx of data ?? []) {
      const arr = map.get(tx.date) ?? [];
      arr.push(tx);
      map.set(tx.date, arr);
    }
    return [...map.entries()].map(([date, items]) => ({
      date,
      net: items.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0),
      data: items,
    }));
  }, [data]);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  // Changing the type filter clears a category filter of the other type.
  const changeType = (t: TransactionType | 'all') => {
    setType(t);
    if (t !== 'all' && selectedCategory && selectedCategory.type !== t) setCategoryId(null);
  };
  const activeFilters = (preset !== 'all' ? 1 : 0) + (categoryId != null ? 1 : 0);
  const filtering = !!q || type !== 'all' || activeFilters > 0;

  const clearAll = () => {
    setSearch('');
    setType('all');
    setCategoryId(null);
    setPreset('all');
  };

  return (
    <ScreenBackdrop>
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <View style={styles.header}>
          <AppText variant="h1">Activity</AppText>
          <IconButton
            icon={sort === 'newest' ? 'arrow-down' : 'arrow-up'}
            label={`Sort: ${sort} first`}
            onPress={() => setSort((s) => (s === 'newest' ? 'oldest' : 'newest'))}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Input
              icon="search"
              value={search}
              onChangeText={setSearch}
              placeholder="Search description, category, amount"
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            accessibilityLabel="Filters"
            style={[styles.filterBtn, { backgroundColor: activeFilters ? colors.primary : colors.surface, borderColor: activeFilters ? colors.primary : colors.border }]}
          >
            <Ionicons name="options-outline" size={20} color={activeFilters ? colors.onPrimary : colors.text} />
            {activeFilters > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.expense }]}>
                <AppText variant="small" color={colors.onAccent} style={{ fontSize: 10, fontWeight: '700' }}>{activeFilters}</AppText>
              </View>
            )}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.md }} contentContainerStyle={{ alignItems: 'center' }}>
          {(['all', 'expense', 'income'] as const).map((t) => (
            <Chip key={t} label={t === 'all' ? 'All' : t === 'income' ? 'Income' : 'Expenses'} selected={type === t} onPress={() => changeType(t)} />
          ))}
          {preset !== 'all' && (
            <Chip label={preset === 'custom' ? formatRange(custom) : PRESET_LABELS[preset]} icon="close" selected onPress={() => setPreset('all')} />
          )}
          {selectedCategory && (
            <Chip label={selectedCategory.name} icon="close" selected color={selectedCategory.color} onPress={() => setCategoryId(null)} />
          )}
        </ScrollView>
        {data && data.length > 0 && (
          <View style={styles.summary}>
            <AppText variant="small" muted>{totals.count} transaction{totals.count === 1 ? '' : 's'}</AppText>
            <AppText variant="small">
              <AppText variant="small" color={colors.income}>+{formatINR(totals.income)}</AppText>
              {'  '}
              <AppText variant="small" color={colors.expense}>-{formatINR(totals.expense)}</AppText>
            </AppText>
          </View>
        )}
      </View>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <LoadingState />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(t) => String(t.id)}
          stickySectionHeadersEnabled={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          initialNumToRender={14}
          maxToRenderPerBatch={12}
          windowSize={9}
          removeClippedSubviews
          ListFooterComponent={hasMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.lg }} /> : undefined}
          contentContainerStyle={{ paddingBottom: 150 }}
          keyboardShouldPersistTaps="handled"
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <AppText variant="label" muted>{formatRelativeDay(section.date)}</AppText>
              <AppText variant="label" color={section.net >= 0 ? colors.income : colors.textMuted}>
                {section.net >= 0 ? '+' : '-'}{formatINR(Math.abs(section.net))}
              </AppText>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <View
              style={[
                { backgroundColor: colors.surface, marginHorizontal: spacing.lg, overflow: 'hidden', borderColor: colors.border, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
                index === 0 && { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: StyleSheet.hairlineWidth },
                index === section.data.length - 1 && { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderBottomWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <TransactionRow tx={item} showDate={false} />
            </View>
          )}
          ListEmptyComponent={
            loading ? undefined : filtering ? (
              <EmptyState icon="search" title="No matching transactions" message="Try a different search or clear your filters." action="Clear filters" onAction={clearAll} />
            ) : (
              <EmptyState icon="receipt-outline" title="No transactions yet" message="Tap + to record your first income or expense." action="Add transaction" onAction={() => router.push('/transaction/new')} />
            )
          }
        />
      )}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <AppText variant="label" muted style={{ marginBottom: 8 }}>Date</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {(Object.keys(PRESET_LABELS) as DatePreset[]).map((p) => (
            <Chip key={p} label={PRESET_LABELS[p]} selected={preset === p} onPress={() => setPreset(p)} />
          ))}
        </View>
        {preset === 'custom' && (
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <AppText variant="small" muted style={{ marginBottom: 4 }}>From</AppText>
              <DateField value={custom.start} max={custom.end} onChange={(d) => setCustom((c) => ({ ...c, start: d }))} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="small" muted style={{ marginBottom: 4 }}>To</AppText>
              <DateField value={custom.end} min={custom.start} onChange={(d) => setCustom((c) => ({ ...c, end: d }))} />
            </View>
          </View>
        )}
        <AppText variant="label" muted style={{ marginTop: spacing.lg, marginBottom: 8 }}>Category</AppText>
        <Pressable
          onPress={() => {
            setFiltersOpen(false);
            setCatOpen(true);
          }}
          style={[styles.select, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText style={{ flex: 1 }}>{selectedCategory?.name ?? 'All categories'}</AppText>
          <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl }}>
          <Button title="Reset" variant="secondary" style={{ flex: 1 }} onPress={() => { setPreset('all'); setCategoryId(null); }} />
          <Button title="Apply" style={{ flex: 1 }} onPress={() => setFiltersOpen(false)} />
        </View>
      </Sheet>

      <CategoryPickerSheet
        visible={catOpen}
        onClose={() => setCatOpen(false)}
        categories={categories}
        selectedId={categoryId}
        onSelect={setCategoryId}
        allowAll
        title="Filter by category"
      />
    </SafeAreaView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  filterBtn: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, marginBottom: 4 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg + 4, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  select: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 48 },
});
