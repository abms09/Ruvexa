import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatDate } from '../lib/dates';
import { Category } from '../lib/types';
import { radius, spacing } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { CalendarSheet } from './CalendarSheet';
import { AppText, CategoryIcon, Sheet } from './ui';

/** Date input that opens the app's own calendar sheet. */
export function DateField({
  value, onChange, error, max, min,
}: { value: string; onChange: (iso: string) => void; error?: boolean; max?: string; min?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
    <Pressable
      onPress={() => setOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={`Date, ${formatDate(value)}`}
      style={[styles.field, { backgroundColor: colors.surface, borderColor: error ? colors.expense : colors.border }]}
    >
      <Ionicons name="calendar-outline" size={18} color={colors.textFaint} />
      <AppText style={{ flex: 1, marginLeft: 8 }}>{formatDate(value)}</AppText>
      <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
    </Pressable>
    {open && <CalendarSheet value={value} onChange={onChange} onClose={() => setOpen(false)} min={min} max={max} />}
    </>
  );
}

/** Grid of categories inside a bottom sheet. */
export function CategoryPickerSheet({
  visible, onClose, categories, selectedId, onSelect, title = 'Choose category', allowAll,
}: {
  visible: boolean;
  onClose: () => void;
  categories: Category[];
  selectedId: number | null | undefined;
  onSelect: (id: number | null) => void;
  title?: string;
  allowAll?: boolean;
}) {
  const { colors } = useTheme();
  const items: { id: number | null; name: string; icon: string; color: string }[] = [
    ...(allowAll ? [{ id: null, name: 'All', icon: 'apps', color: colors.primary }] : []),
    ...categories,
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.grid}>
        {items.map((c) => {
          const selected = c.id === (selectedId ?? null);
          return (
            <Pressable
              key={`${c.id}`}
              onPress={() => {
                onSelect(c.id);
                onClose();
              }}
              style={[
                styles.gridItem,
                { borderColor: selected ? c.color : 'transparent', backgroundColor: selected ? c.color + '14' : 'transparent' },
              ]}
            >
              <CategoryIcon icon={c.icon} color={c.color} size={44} />
              <AppText variant="small" numberOfLines={1} style={{ marginTop: 6, textAlign: 'center' }}>
                {c.name}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  gridItem: {
    width: '25%',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
});
