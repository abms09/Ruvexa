/**
 * Metallic gold finish — multi-tone gradients (bronze edges → warm gold → champagne highlight →
 * gold → bronze). Used sparingly: logo, key balance figure, primary buttons, active navigation.
 * Built with react-native-svg (already a dependency), so it works in Expo Go.
 */
import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

type Tone = 'onDark' | 'onLight';

/** Gradient stops. `onLight` is deeper (antique gold) so text stays readable on ivory. */
const STOPS: Record<Tone, [number, string][]> = {
  onDark: [
    [0, '#8A6619'],
    [0.2, '#C9A042'],
    [0.42, '#F7E8BC'],
    [0.55, '#E3C46F'],
    [0.8, '#B58829'],
    [1, '#7A5716'],
  ],
  onLight: [
    [0, '#6B4C10'],
    [0.25, '#9C7623'],
    [0.45, '#C9A552'],
    [0.6, '#A98327'],
    [1, '#5E420E'],
  ],
};

function goldStops(tone: Tone) {
  return STOPS[tone].map(([o, c]) => <Stop key={o} offset={o} stopColor={c} stopOpacity={1} />);
}

/** Tone that suits the current theme's normal background. */
export function useGoldTone(): Tone {
  return useTheme().colors.mode === 'dark' ? 'onDark' : 'onLight';
}

/** Absolute-fill metallic gold surface (for buttons). Diagonal, so the highlight reads as a sheen. */
export function MetallicFill({ radius = 0 }: { radius?: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="metalFill" x1="0" y1="0" x2="1" y2="1">
            {goldStops('onDark')}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill="url(#metalFill)" />
      </Svg>
    </View>
  );
}

/** Thin metallic ring (for the active navigation bubble). */
export function MetallicRing({ size, stroke = 1.4 }: { size: number; stroke?: number }) {
  const r = size / 2 - stroke / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="metalRing" x1="0" y1="0" x2="1" y2="1">
            {goldStops('onDark')}
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#metalRing)" strokeWidth={stroke} fill="none" />
      </Svg>
    </View>
  );
}

/**
 * Text painted with metallic gold (vertical gradient, like light falling on engraved metal).
 * Renders in a fixed-height box; `accessibilityLabel` keeps it readable by screen readers.
 */
export function MetallicText({
  children, fontSize, fontWeight = '800', tone, style, letterSpacing = 0, width, align = 'left',
}: {
  children: string;
  fontSize: number;
  fontWeight?: '600' | '700' | '800';
  tone?: Tone;
  style?: ViewStyle;
  letterSpacing?: number;
  /** Fixed width; omit to fill the parent's width. */
  width?: number;
  align?: 'left' | 'center';
}) {
  const themeTone = useGoldTone();
  const t = tone ?? themeTone;
  const height = Math.round(fontSize * 1.3);
  return (
    <View
      style={[width ? { width, height } : { height, alignSelf: 'stretch' }, style]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={children}
    >
      <Svg width={width ?? '100%'} height={height}>
        <Defs>
          <LinearGradient id="metalText" x1="0" y1="0" x2="0" y2="1">
            {goldStops(t)}
          </LinearGradient>
        </Defs>
        <SvgText
          x={align === 'center' ? '50%' : 0}
          textAnchor={align === 'center' ? 'middle' : 'start'}
          y={Math.round(fontSize * 1.02)}
          fontSize={fontSize}
          fontWeight={fontWeight}
          letterSpacing={letterSpacing}
          fill="url(#metalText)"
        >
          {children}
        </SvgText>
      </Svg>
    </View>
  );
}

/** Dark ink for text and icons sitting on a metallic gold surface (good contrast on every stop). */
export const ON_METAL = '#1E160A';
