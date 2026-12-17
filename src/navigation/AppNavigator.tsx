import { Ionicons } from '@expo/vector-icons';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from '../screens/HomeScreen';
import IpoDetailScreen from '../screens/IpoDetailScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SmeScreen from '../screens/SmeScreen';
import ToolsScreen from '../screens/ToolsScreen';
import WatchlistScreen from '../screens/WatchlistScreen';
import { useTheme } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['business', 'business-outline'],
  Sme: ['rocket', 'rocket-outline'],
  Watchlist: ['star', 'star-outline'],
  Tools: ['calculator', 'calculator-outline'],
  Settings: ['settings', 'settings-outline'],
};

function Tabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Keep the bar clear of the system navigation bar / gesture area, with enough room for icon + label.
  const bottomPad = Math.max(insets.bottom, 8);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 56 + bottomPad,
          paddingTop: 0,
          paddingBottom: bottomPad,
          // Keep the first and last items away from the rounded screen corners.
          paddingHorizontal: Math.max(insets.left, insets.right, 0) + 12,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
        // Centre the icon + label vertically inside the 56 px content area.
        tabBarItemStyle: { justifyContent: 'center', alignItems: 'center', paddingVertical: 0 },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Mainboard' }} />
      <Tab.Screen name="Sme" component={SmeScreen} options={{ title: 'SME' }} />
      <Tab.Screen name="Watchlist" component={WatchlistScreen} />
      <Tab.Screen name="Tools" component={ToolsScreen} options={{ title: 'Calculator' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen
          name="IpoDetail"
          component={IpoDetailScreen}
          options={({ route }) => ({ title: route.params.name ?? 'IPO details', headerBackButtonDisplayMode: 'minimal' })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
