import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleProp, StyleSheet,
  Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenBackdrop } from './glass';
import { MetallicFill, ON_METAL } from './metallic';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ---------- Text ---------- */

type Variant = keyof typeof font;
export function AppText({
  variant = 'body', color, style, children, numberOfLines, muted,
}: {
  variant?: Variant;
  color?: string;
  muted?: boolean;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  numberOfLines?: number;
}) {
  const { colors } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[font[variant], { color: color ?? (muted ? colors.textMuted : colors.text) }, style]}
    >
      {children}
    </Text>
  );
}

/* ---------- Layout ---------- */

export function Screen({
  children, scroll = true, title, right, contentStyle, edges = ['top'],
}: {
  children: React.ReactNode;
  scroll?: boolean;
  title?: string;
  right?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom')[];
}) {
  const header = title ? (
    <View style={styles.screenHeader}>
      <AppText variant="h1">{title}</AppText>
      {right}
    </View>
  ) : null;
  return (
    <ScreenBackdrop>
    <SafeAreaView edges={edges} style={{ flex: 1 }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>
          {header && <View style={{ paddingHorizontal: spacing.lg }}>{header}</View>}
          {children}
        </View>
      )}
    </SafeAreaView>
    </ScreenBackdrop>
  );
}

/**
 * Content card. The glass variant gives the premium frosted look (translucent fill over the screen glow,
 * thin gold-tinted border, soft top highlight) — use it for dashboard cards and summary panels only.
 */
export function Card({
  children, style, onPress, padded = true, glass = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
  glass?: boolean;
}) {
  const { colors } = useTheme();
  const base: ViewStyle = glass
    ? {
        backgroundColor: colors.glassFill,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        padding: padded ? spacing.lg : 0,
        // No Android elevation: its shadow would show through the translucent fill.
        shadowColor: colors.shadow,
        shadowOpacity: colors.mode === 'light' ? 0.06 : 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
      }
    : {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        padding: padded ? spacing.lg : 0,
        shadowColor: colors.shadow,
        shadowOpacity: colors.mode === 'light' ? 0.05 : 0,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: colors.mode === 'light' ? 1 : 0,
      };
  const highlight = glass ? (
    <View pointerEvents="none" style={[styles.glassHighlight, { backgroundColor: colors.glassHighlight }]} />
  ) : null;
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        android_ripple={{ color: glass ? colors.glassBorder : colors.surfaceAlt }}
        style={({ pressed }) => [base, pressed && { opacity: 0.92 }, style]}
      >
        {highlight}
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[base, style]}>
      {highlight}
      {children}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="h3">{title}</AppText>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <AppText variant="label" color={colors.primary}>{action}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------- Buttons ---------- */

export function Button({
  title, onPress, variant = 'primary', icon, disabled, loading, style, color,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  color?: string;
}) {
  const { colors } = useTheme();
  // Brand primary buttons get the metallic gold finish; a custom colour stays flat.
  const metallic = variant === 'primary' && !color;
  const bg = {
    primary: metallic ? 'transparent' : color,
    secondary: colors.surfaceAlt,
    danger: colors.expenseSoft,
    ghost: 'transparent',
  }[variant];
  const fg = {
    // A custom colour (e.g. green/red on the transaction form) gets white text; gold gets onPrimary.
    primary: metallic ? ON_METAL : colors.onAccent,
    secondary: colors.text,
    danger: colors.expense,
    ghost: colors.primary,
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {metallic && <MetallicFill radius={radius.md} />}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} />}
          <Text style={[font.h3, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon, onPress, color, size = 22, style, label,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

/* ---------- Inputs ---------- */

export function Field({
  label, error, children, hint,
}: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <AppText variant="label" muted style={{ marginBottom: 6 }}>{label}</AppText>
      {children}
      {error ? (
        <AppText variant="small" color={colors.expense} style={{ marginTop: 4 }}>{error}</AppText>
      ) : hint ? (
        <AppText variant="small" color={colors.textFaint} style={{ marginTop: 4 }}>{hint}</AppText>
      ) : null}
    </View>
  );
}

export function Input(props: TextInputProps & { error?: boolean; icon?: IconName }) {
  const { colors } = useTheme();
  const { error, icon, style, ...rest } = props;
  return (
    <View
      style={[
        styles.input,
        { backgroundColor: colors.surface, borderColor: error ? colors.expense : colors.border },
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={colors.textFaint} style={{ marginRight: 8 }} />}
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[font.body, { flex: 1, color: colors.text, paddingVertical: 10 }, style]}
        {...rest}
      />
    </View>
  );
}

export function Chip({
  label, selected, onPress, icon, color,
}: { label: string; selected?: boolean; onPress: () => void; icon?: IconName; color?: string }) {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;
  const onFill = color ? colors.onAccent : colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? accent : colors.surface,
          borderColor: selected ? accent : colors.border,
        },
      ]}
    >
      {icon && (
        <Ionicons name={icon} size={14} color={selected ? onFill : colors.textMuted} style={{ marginRight: 6 }} />
      )}
      <AppText variant="label" color={selected ? onFill : colors.text}>{label}</AppText>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange, colorFor,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  colorFor?: (v: T) => string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.segment,
              active && {
                backgroundColor: colors.surface,
                shadowColor: colors.shadow,
                shadowOpacity: 0.08,
                shadowRadius: 4,
                elevation: 1,
              },
            ]}
          >
            <AppText
              variant="label"
              color={active ? (colorFor?.(o.value) ?? colors.text) : colors.textMuted}
              style={{ fontWeight: active ? '700' : '500' }}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Display ---------- */

export function CategoryIcon({ icon, color, size = 40 }: { icon: string; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: color + '22',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon as IconName} size={size * 0.5} color={color} />
    </View>
  );
}

export function ProgressBar({ ratio, color, height = 8 }: { ratio: number; color: string; height?: number }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function EmptyState({
  icon, title, message, action, onAction,
}: { icon: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <AppText variant="h3" style={{ textAlign: 'center' }}>{title}</AppText>
      {message && (
        <AppText muted style={{ textAlign: 'center', marginTop: 6, maxWidth: 280 }}>{message}</AppText>
      )}
      {action && onAction && (
        <Button title={action} onPress={onAction} variant="secondary" style={{ marginTop: spacing.lg }} />
      )}
    </View>
  );
}

export function LoadingState() {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="alert-circle"
      title="Something went wrong"
      message={message}
      action={onRetry ? 'Try again' : undefined}
      onAction={onRetry}
    />
  );
}

/* ---------- Bottom sheet ---------- */

export function Sheet({
  visible, onClose, title, children,
}: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View style={{ flex: 1 }} pointerEvents="box-none" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeader}>
            <AppText variant="h2">{title}</AppText>
            <IconButton icon="close" label="Close" onPress={onClose} size={20} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Row({
  icon, iconColor, title, subtitle, right, onPress, danger,
}: {
  icon?: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={{ color: colors.surfaceAlt }}
      style={styles.row}
    >
      {icon && (
        <View style={[styles.rowIcon, { backgroundColor: danger ? colors.expenseSoft : colors.surfaceAlt }]}>
          <Ionicons name={icon} size={18} color={danger ? colors.expense : (iconColor ?? colors.text)} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <AppText color={danger ? colors.expense : undefined} style={{ fontWeight: '500' }}>{title}</AppText>
        {subtitle && <AppText variant="small" muted style={{ marginTop: 2 }}>{subtitle}</AppText>}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null)}
    </Pressable>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 60 }} />;
}

const styles = StyleSheet.create({
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  // Extra bottom space: the frosted tab bar floats over the content.
  screenContent: { padding: spacing.lg, paddingBottom: 150 },
  // A 1px light edge along the top of glass cards (inset so it follows the rounded corners).
  glassHighlight: { position: 'absolute', top: 0, left: radius.lg, right: radius.lg, height: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  button: {
    height: 50,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 4 },
  segment: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: spacing.xl },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.sm },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: spacing.lg, gap: 12 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
