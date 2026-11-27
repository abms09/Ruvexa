import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { PIN_LENGTH } from '../lib/pin';
import { font } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { MetallicText } from './metallic';
import { AppText } from './ui';

/**
 * Numeric keypad with PIN dots. Calls `onComplete` when 4 digits are entered; if it resolves
 * to `false` the dots shake and clear so the user can try again.
 */
export function PinPad({
  title, subtitle, message, messageIsError, disabled, onComplete, leftAction,
}: {
  title: string;
  subtitle?: string;
  message?: string;
  messageIsError?: boolean;
  disabled?: boolean;
  onComplete: (pin: string) => Promise<boolean>;
  leftAction?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake] = useState(() => new Animated.Value(0));

  const runShake = () => {
    shake.setValue(0);
    Animated.sequence(
      [10, -10, 8, -8, 4, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 45, useNativeDriver: true })),
    ).start();
  };

  const press = async (digit: string) => {
    if (disabled || busy || pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    if (next.length < PIN_LENGTH) return;
    setBusy(true);
    try {
      const ok = await onComplete(next);
      if (!ok) runShake();
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  const backspace = () => {
    if (!busy) setPin((p) => p.slice(0, -1));
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const keyStyle = ({ pressed }: { pressed: boolean }) => [
    styles.key,
    { backgroundColor: pressed ? colors.primarySoft : colors.surfaceAlt, opacity: disabled ? 0.4 : 1 },
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.logo, { backgroundColor: colors.heroStart }]}>
        <MetallicText tone="onDark" fontSize={30} width={56} align="center">₹</MetallicText>
      </View>
      <AppText variant="h2" style={{ textAlign: 'center' }}>{title}</AppText>
      {subtitle && (
        <AppText muted style={{ textAlign: 'center', marginTop: 6, maxWidth: 300 }}>{subtitle}</AppText>
      )}

      <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]} accessibilityLabel={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                borderColor: messageIsError ? colors.expense : colors.primary,
                backgroundColor: i < pin.length ? (messageIsError ? colors.expense : colors.primary) : 'transparent',
              },
            ]}
          />
        ))}
      </Animated.View>
      <AppText
        variant="label"
        color={messageIsError ? colors.expense : colors.textMuted}
        style={{ textAlign: 'center', minHeight: 20, marginBottom: 16 }}
      >
        {message ?? ' '}
      </AppText>

      <View style={styles.grid}>
        {keys.map((k) => (
          <Pressable key={k} onPress={() => press(k)} disabled={disabled} style={keyStyle} accessibilityLabel={k}>
            <Text style={[styles.keyText, { color: colors.text }]}>{k}</Text>
          </Pressable>
        ))}
        {leftAction ? (
          <Pressable onPress={leftAction.onPress} style={styles.keyBlank} accessibilityRole="button">
            <AppText variant="label" color={colors.primary} style={{ textAlign: 'center' }}>{leftAction.label}</AppText>
          </Pressable>
        ) : (
          <View style={styles.keyBlank} />
        )}
        <Pressable onPress={() => press('0')} disabled={disabled} style={keyStyle} accessibilityLabel="0">
          <Text style={[styles.keyText, { color: colors.text }]}>0</Text>
        </Pressable>
        <Pressable onPress={backspace} style={styles.keyBlank} accessibilityLabel="Delete digit">
          <Ionicons name="backspace-outline" size={26} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const KEY = 72;
const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: 24 },
  logo: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  dots: { flexDirection: 'row', gap: 18, marginTop: 28, marginBottom: 14 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: KEY * 3 + 24 * 2, justifyContent: 'space-between', rowGap: 16 },
  key: { width: KEY, height: KEY, borderRadius: KEY / 2, alignItems: 'center', justifyContent: 'center' },
  keyBlank: { width: KEY, height: KEY, alignItems: 'center', justifyContent: 'center' },
  keyText: { ...font.h1, fontWeight: '500' },
});
