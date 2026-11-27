/**
 * Glass finish for Ruvexa ("Velvet Charcoal & Gold").
 *
 * - <ScreenBackdrop> paints soft gold/velvet glows behind a screen and marks it as the
 *   Android blur source for the tab bar.
 * - <GlassTabBarBackground> is the frosted bottom navigation.
 * - Glass cards themselves are a variant of <Card> in ui.tsx (translucent fill, thin gold-tinted
 *   border, top highlight) — no per-card blur, which keeps scrolling smooth.
 */
import { useFocusEffect } from 'expo-router';
import { BlurTargetView, BlurView } from 'expo-blur';
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop, LinearGradient } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { MetallicRing } from './metallic';

type TargetRef = React.RefObject<React.ComponentRef<typeof View> | null>;

/** Which screen the tab bar should blur (the one currently focused). */
const BlurTargetContext = createContext<{ target: TargetRef | null; setTarget: (t: TargetRef) => void } | null>(null);

export function BlurTargetProvider({ children }: { children: React.ReactNode }) {
  const [target, setTargetState] = useState<TargetRef | null>(null);
  const setTarget = useCallback((t: TargetRef) => setTargetState(() => t), []);
  const value = useMemo(() => ({ target, setTarget }), [target, setTarget]);
  return <BlurTargetContext.Provider value={value}>{children}</BlurTargetContext.Provider>;
}

/** Fixed ambient glows. Purely decorative and non-interactive. */
function Glows() {
  const { colors } = useTheme();
  const dark = colors.mode === 'dark';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glowGold" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.glowGold} stopOpacity={dark ? 0.16 : 0.24} />
            <Stop offset="1" stopColor={colors.glowGold} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowVelvet" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.glowVelvet} stopOpacity={dark ? 0.26 : 0.12} />
            <Stop offset="1" stopColor={colors.glowVelvet} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="88%" cy="6%" rx="70%" ry="32%" fill="url(#glowGold)" />
        <Ellipse cx="0%" cy="62%" rx="75%" ry="35%" fill="url(#glowVelvet)" />
        <Ellipse cx="100%" cy="100%" rx="55%" ry="22%" fill="url(#glowGold)" />
      </Svg>
    </View>
  );
}

/**
 * Screen background with glows. Its contents are the Android blur source for the frosted tab
 * bar; whichever screen is focused registers itself.
 */
export function ScreenBackdrop({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme();
  const ctx = useContext(BlurTargetContext);
  const ref = useRef<React.ComponentRef<typeof View>>(null);

  useFocusEffect(
    useCallback(() => {
      ctx?.setTarget(ref);
    }, [ctx]),
  );

  const bg = [styles.fill, { backgroundColor: colors.background }, style];
  // Only screens under the tab dock need to be a blur source; others use a plain view (cheaper).
  if (!ctx) {
    return (
      <View style={bg}>
        <Glows />
        {children}
      </View>
    );
  }
  return (
    <BlurTargetView ref={ref} style={bg}>
      <Glows />
      {children}
    </BlurTargetView>
  );
}

/**
 * Floating glass dock behind the bottom navigation: real blur of the content underneath
 * (Android 12+; older phones get the tinted glass only), charcoal tint and a fine gold rim.
 * Rounded into a pill by `radius`.
 */
export function GlassTabBarBackground({ radius }: { radius: number }) {
  const { colors } = useTheme();
  const ctx = useContext(BlurTargetContext);
  const round = { borderRadius: radius };
  return (
    <View style={[StyleSheet.absoluteFill, round, { overflow: 'hidden' }]} pointerEvents="none">
      <BlurView
        style={[StyleSheet.absoluteFill, round]}
        tint="dark"
        intensity={45}
        blurMethod="dimezisBlurViewSdk31Plus"
        blurTarget={ctx?.target ?? undefined}
      />
      <View style={[StyleSheet.absoluteFill, round, { backgroundColor: colors.dockFill }]} />
      <View style={[StyleSheet.absoluteFill, round, { borderWidth: 1, borderColor: colors.dockBorder }]} />
    </View>
  );
}

/** A small glass bubble for a dock icon; gold-tinted when its tab is active. */
export function GlassIconBubble({ focused, children, size = 44 }: { focused: boolean; children: React.ReactNode; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.bubble,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: focused ? colors.dockBubbleActive : colors.dockBubble,
          borderColor: focused ? 'transparent' : colors.dockBubbleBorder,
        },
      ]}
    >
      {focused && <MetallicRing size={size} />}
      {children}
    </View>
  );
}

/** Subtle glossy sheen for the charcoal hero card (sits under its content). */
export function HeroSheen() {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.09} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <RadialGradient id="heroGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.gold} stopOpacity={0.22} />
            <Stop offset="1" stopColor={colors.gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#sheen)" />
        <Ellipse cx="100%" cy="0%" rx="55%" ry="70%" fill="url(#heroGlow)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bubble: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
