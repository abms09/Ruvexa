/**
 * In-app calendar in the Velvet Charcoal & Gold style (replaces the stock Android date dialog).
 * Modes: 'day' (pick a date), 'week' (pick a Mon–Sun week), 'month' (pick a month).
 * Render it only while open: `{open && <CalendarSheet … />}` — it starts on the selected value.
 */
import React, { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addMonths, formatMonth, MONTH_LABELS_SHORT, monthGrid, monthStart, parseISODate, today, weekRange,
  WEEKDAY_LABELS_MON_FIRST,
} from '../lib/dates';
import { font, radius, spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { MetallicFill, ON_METAL } from './metallic';
import { AppText, Button, IconButton, Sheet } from './ui';

export type CalendarMode = 'day' | 'week' | 'month';

const TITLES: Record<CalendarMode, string> = { day: 'Choose a date', week: 'Choose a week', month: 'Choose a month' };
const CELL = 40;

export function CalendarSheet({
  mode = 'day', value, onChange, onClose, min, max, title,
}: {
  mode?: CalendarMode;
  value: string;
  onChange: (iso: string) => void;
  onClose: () => void;
  min?: string;
  max?: string;
  title?: string;
}) {
  const pick = (iso: string) => {
    onChange(iso);
    onClose();
  };
  const todayIso = today();
  const quickLabel = mode === 'day' ? 'Today' : mode === 'week' ? 'This week' : 'This month';
  const todayAllowed = (!max || todayIso <= max) && (!min || todayIso >= min);

  return (
    <Sheet visible onClose={onClose} title={title ?? TITLES[mode]}>
      {mode === 'month' ? (
        <MonthPicker value={value} min={min} max={max} onPick={pick} />
      ) : (
        <DayGrid mode={mode} value={value} min={min} max={max} onPick={pick} />
      )}
      {todayAllowed && (
        <Button title={quickLabel} variant="secondary" icon="today-outline" onPress={() => pick(todayIso)} style={{ marginTop: spacing.lg }} />
      )}
    </Sheet>
  );
}

/* ---------------- Day / week grid ---------------- */

function DayGrid({
  mode, value, min, max, onPick,
}: { mode: 'day' | 'week'; value: string; min?: string; max?: string; onPick: (iso: string) => void }) {
  const { colors } = useTheme();
  const [view, setView] = useState(() => monthStart(value));
  const days = useMemo(() => monthGrid(view), [view]);
  const weeks = useMemo(() => Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)), [days]);
  const selectedWeek = mode === 'week' ? weekRange(value) : null;
  const todayIso = today();

  const canPrev = !min || monthStart(min) < view;
  const canNext = !max || addMonths(view, 1) <= max;

  return (
    <View>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Previous month" onPress={() => canPrev && setView(addMonths(view, -1))} color={canPrev ? undefined : colors.textFaint} />
        <AppText variant="h3">{formatMonth(view)}</AppText>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => canNext && setView(addMonths(view, 1))} color={canNext ? undefined : colors.textFaint} />
      </View>

      <View style={styles.row}>
        {WEEKDAY_LABELS_MON_FIRST.map((d) => (
          <AppText key={d} variant="small" muted style={styles.weekday}>{d.slice(0, 2)}</AppText>
        ))}
      </View>

      {weeks.map((week) => {
        const inSelectedWeek = !!selectedWeek && week[0] === selectedWeek.start;
        return (
          <View
            key={week[0]}
            style={[
              styles.row,
              styles.weekRow,
              inSelectedWeek && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            {week.map((iso) => (
              <DayCell
                key={iso}
                iso={iso}
                inMonth={iso.slice(0, 7) === view.slice(0, 7)}
                selected={mode === 'day' && iso === value}
                inSelectedWeek={inSelectedWeek}
                isToday={iso === todayIso}
                disabled={(!!max && iso > max) || (!!min && iso < min)}
                onPick={onPick}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

const DayCell = memo(function DayCell({
  iso, inMonth, selected, inSelectedWeek, isToday, disabled, onPick,
}: {
  iso: string;
  inMonth: boolean;
  selected: boolean;
  inSelectedWeek: boolean;
  isToday: boolean;
  disabled: boolean;
  onPick: (iso: string) => void;
}) {
  const { colors } = useTheme();
  const day = parseISODate(iso).getDate();
  const color = selected
    ? ON_METAL
    : disabled
      ? colors.border
      : inSelectedWeek
        ? colors.text
        : inMonth
          ? colors.text
          : colors.textFaint;
  return (
    <View style={styles.cellWrap}>
      <Pressable
        disabled={disabled}
        onPress={() => onPick(iso)}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
        accessibilityLabel={iso}
        style={({ pressed }) => [
          styles.cell,
          isToday && !selected && { borderWidth: 1, borderColor: colors.primary },
          pressed && !selected && { backgroundColor: colors.surfaceAlt },
        ]}
      >
        {selected && <MetallicFill radius={CELL / 2} />}
        <Text style={[font.body, { color, fontWeight: selected || isToday || inSelectedWeek ? '700' : '400' }]}>{day}</Text>
      </Pressable>
    </View>
  );
});

/* ---------------- Month picker ---------------- */

function MonthPicker({
  value, min, max, onPick,
}: { value: string; min?: string; max?: string; onPick: (iso: string) => void }) {
  const { colors } = useTheme();
  const [year, setYear] = useState(() => parseISODate(value).getFullYear());
  const selectedKey = value.slice(0, 7);
  const currentKey = today().slice(0, 7);
  const canPrev = !min || Number(min.slice(0, 4)) < year;
  const canNext = !max || Number(max.slice(0, 4)) > year;

  return (
    <View>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Previous year" onPress={() => canPrev && setYear(year - 1)} color={canPrev ? undefined : colors.textFaint} />
        <AppText variant="h3">{year}</AppText>
        <IconButton icon="chevron-forward" label="Next year" onPress={() => canNext && setYear(year + 1)} color={canNext ? undefined : colors.textFaint} />
      </View>
      <View style={styles.monthGrid}>
        {MONTH_LABELS_SHORT.map((label, i) => {
          const key = `${year}-${String(i + 1).padStart(2, '0')}`;
          const disabled = (!!max && key > max.slice(0, 7)) || (!!min && key < min.slice(0, 7));
          const selected = key === selectedKey;
          const isCurrent = key === currentKey;
          return (
            <View key={key} style={styles.monthWrap}>
              <Pressable
                disabled={disabled}
                onPress={() => onPick(`${key}-01`)}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                style={({ pressed }) => [
                  styles.monthCell,
                  { backgroundColor: selected ? 'transparent' : pressed ? colors.surfaceAlt : colors.surface, borderColor: isCurrent && !selected ? colors.primary : colors.border },
                ]}
              >
                {selected && <MetallicFill radius={radius.md} />}
                <Text
                  style={[
                    font.label,
                    { fontWeight: selected ? '700' : '600', color: selected ? ON_METAL : disabled ? colors.border : colors.text },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', marginBottom: 6, fontWeight: '600' },
  // Week rows get a pill highlight in "week" mode; the transparent border keeps sizes identical.
  weekRow: { borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent', marginBottom: 2 },
  cellWrap: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  cell: { width: CELL, height: CELL, borderRadius: CELL / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  monthWrap: { width: '33.333%', padding: 4 },
  monthCell: { height: 52, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
