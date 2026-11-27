import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { formatAxis, formatINR } from '../lib/money';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './ui';

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** Rounds a max value up to a "nice" axis maximum. */
function niceMax(v: number): number {
  if (v <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return nice * exp;
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((i) => (
        <View key={i.label} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: i.color }]} />
          <AppText variant="small" muted>{i.label}</AppText>
        </View>
      ))}
    </View>
  );
}

/** Grouped bars: income vs expense for each label. */
export function IncomeExpenseBars({
  data, height = 180,
}: { data: { label: string; income: number; expense: number }[]; height?: number }) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const padLeft = 36;
  const padBottom = 22;
  const chartH = height - padBottom - 8;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.income, d.expense)), 0));
  const groupW = data.length ? (width - padLeft) / data.length : 0;
  const barW = Math.max(3, Math.min(14, groupW / 3.2));
  const ticks = [0, 0.5, 1];

  return (
    <View onLayout={onLayout} accessibilityLabel="Income versus expense chart">
      {width > 0 && (
        <Svg width={width} height={height}>
          {ticks.map((t) => {
            const y = 8 + chartH * (1 - t);
            return (
              <G key={t}>
                <Line x1={padLeft} x2={width} y1={y} y2={y} stroke={colors.border} strokeDasharray={t === 0 ? undefined : '3,4'} />
                <SvgText x={padLeft - 6} y={y + 4} fontSize={10} fill={colors.textFaint} textAnchor="end">
                  {formatAxis(max * t)}
                </SvgText>
              </G>
            );
          })}
          {data.map((d, i) => {
            const cx = padLeft + groupW * i + groupW / 2;
            const ih = (d.income / max) * chartH;
            const eh = (d.expense / max) * chartH;
            return (
              <G key={i}>
                <Rect x={cx - barW - 1.5} y={8 + chartH - ih} width={barW} height={Math.max(ih, 0)} rx={Math.min(4, barW / 2)} fill={colors.income} />
                <Rect x={cx + 1.5} y={8 + chartH - eh} width={barW} height={Math.max(eh, 0)} rx={Math.min(4, barW / 2)} fill={colors.expense} />
                {(data.length <= 12 || i % Math.ceil(data.length / 8) === 0) && (
                  <SvgText x={cx} y={height - 6} fontSize={10} fill={colors.textMuted} textAnchor="middle">
                    {d.label}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      )}
      <Legend items={[{ label: 'Income', color: colors.income }, { label: 'Expense', color: colors.expense }]} />
    </View>
  );
}

/** Smooth area/line chart for spending trends. */
export function TrendChart({
  data, height = 170,
}: { data: { label: string; income: number; expense: number }[]; height?: number }) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const padLeft = 36;
  const padBottom = 22;
  const top = 10;
  const chartH = height - padBottom - top;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.expense, d.income)), 0));
  const n = data.length;
  const x = (i: number) => padLeft + (n <= 1 ? (width - padLeft) / 2 : ((width - padLeft - 8) * i) / (n - 1));
  const y = (v: number) => top + chartH * (1 - v / max);

  const linePath = (key: 'income' | 'expense') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
  const expenseLine = linePath('expense');
  const area = n ? `${expenseLine} L${x(n - 1)},${top + chartH} L${x(0)},${top + chartH} Z` : '';
  const labelEvery = Math.ceil(n / 7);

  return (
    <View onLayout={onLayout} accessibilityLabel="Spending trend chart">
      {width > 0 && n > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.expense} stopOpacity={0.28} />
              <Stop offset="1" stopColor={colors.expense} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[0, 0.5, 1].map((t) => (
            <G key={t}>
              <Line x1={padLeft} x2={width} y1={y(max * t)} y2={y(max * t)} stroke={colors.border} strokeDasharray={t === 0 ? undefined : '3,4'} />
              <SvgText x={padLeft - 6} y={y(max * t) + 4} fontSize={10} fill={colors.textFaint} textAnchor="end">
                {formatAxis(max * t)}
              </SvgText>
            </G>
          ))}
          <Path d={area} fill="url(#trendFill)" />
          <Path d={linePath('income')} stroke={colors.income} strokeWidth={2} fill="none" strokeDasharray="5,4" />
          <Path d={expenseLine} stroke={colors.expense} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
          {n <= 7 && data.map((d, i) => <Circle key={i} cx={x(i)} cy={y(d.expense)} r={3.5} fill={colors.surface} stroke={colors.expense} strokeWidth={2} />)}
          {data.map((d, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <SvgText key={`l${i}`} x={x(i)} y={height - 6} fontSize={10} fill={colors.textMuted} textAnchor="middle">
                {d.label}
              </SvgText>
            ) : null,
          )}
        </Svg>
      )}
      <Legend items={[{ label: 'Expense', color: colors.expense }, { label: 'Income', color: colors.income }]} />
    </View>
  );
}

/** Donut for category breakdown with the total in the centre. */
export function Donut({
  slices, size = 170, thickness = 22, centerLabel,
}: {
  slices: { value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel: string;
}) {
  const { colors } = useTheme();
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  let offset = 0;
  const gap = slices.length > 1 ? 2 : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={thickness} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {total > 0 &&
            slices.map((s, i) => {
              const len = (s.value / total) * c;
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeDasharray={`${Math.max(len - gap, 0.1)} ${c}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </G>
      </Svg>
      <AppText variant="small" muted>Spent</AppText>
      <AppText variant="h3" style={{ fontWeight: '700' }}>{centerLabel}</AppText>
    </View>
  );
}

export function TotalsComparison({ income, expense }: { income: number; expense: number }) {
  const { colors } = useTheme();
  const max = Math.max(income, expense, 1);
  const bar = (label: string, v: number, color: string) => (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <AppText variant="label" muted>{label}</AppText>
        <AppText variant="label" style={{ fontWeight: '700' }}>{formatINR(v)}</AppText>
      </View>
      <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
        <View style={{ width: `${(v / max) * 100}%`, height: 12, borderRadius: 6, backgroundColor: color }} />
      </View>
    </View>
  );
  return (
    <View>
      {bar('Income', income, colors.income)}
      {bar('Expense', expense, colors.expense)}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
