import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetProvider, GlassIconBubble, GlassTabBarBackground } from '../../components/glass';
import { MetallicFill, ON_METAL } from '../../components/metallic';
import { IconName } from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

/* Floating glass dock: inset from the screen edges, fully rounded, icon-only. */
const DOCK_HEIGHT = 64;
const DOCK_RADIUS = DOCK_HEIGHT / 2;
const DOCK_SIDE_GAP = 16;
const DOCK_BOTTOM_GAP = 10;
const DOCK_PADDING = 5; // the tab item adds another 5px, so 44px bubbles sit centred
const BUBBLE = 44;
const ADD_SIZE = 50;

const icon = (active: IconName, inactive: IconName) => {
  function TabBarIcon({ focused }: { focused: boolean }) {
    const { colors } = useTheme();
    return (
      <GlassIconBubble focused={focused} size={BUBBLE}>
        <Ionicons name={focused ? active : inactive} size={21} color={focused ? colors.gold : colors.dockIcon} />
      </GlassIconBubble>
    );
  }
  return TabBarIcon;
};

/** Centre action: a gold glass button with a soft light rim. */
function AddButton() {
  const { colors } = useTheme();
  return (
    <View style={styles.addWrap} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
        onPress={() => router.push('/transaction/new')}
        style={({ pressed }) => [
          styles.add,
          { shadowColor: colors.gold, transform: [{ scale: pressed ? 0.93 : 1 }] },
        ]}
      >
        <MetallicFill radius={ADD_SIZE / 2} />
        <Ionicons name="add" size={28} color={ON_METAL} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <BlurTargetProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: {
            position: 'absolute',
            marginHorizontal: DOCK_SIDE_GAP,
            bottom: insets.bottom + DOCK_BOTTOM_GAP,
            height: DOCK_HEIGHT,
            paddingTop: DOCK_PADDING,
            paddingBottom: DOCK_PADDING,
            paddingHorizontal: 6,
            borderRadius: DOCK_RADIUS,
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            elevation: 0,
          },
          tabBarIconStyle: { width: BUBBLE, height: BUBBLE },
          tabBarBackground: () => <GlassTabBarBackground radius={DOCK_RADIUS} />,
          sceneStyle: { backgroundColor: colors.background },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }} />
        <Tabs.Screen name="activity" options={{ title: 'Activity', tabBarIcon: icon('list', 'list-outline') }} />
        <Tabs.Screen
          name="add"
          options={{ title: 'Add', tabBarButton: () => <AddButton />, tabBarAccessibilityLabel: 'Add transaction' }}
        />
        <Tabs.Screen name="reports" options={{ title: 'Reports', tabBarIcon: icon('pie-chart', 'pie-chart-outline') }} />
        <Tabs.Screen name="budget" options={{ title: 'Budget', tabBarIcon: icon('wallet', 'wallet-outline') }} />
      </Tabs>
    </BlurTargetProvider>
  );
}

const styles = StyleSheet.create({
  addWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  add: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(247,232,188,0.55)', // champagne rim
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
