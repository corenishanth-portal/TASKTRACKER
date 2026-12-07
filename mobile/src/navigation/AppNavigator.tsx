import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  createNavigationContainerRef,
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  ClipboardList,
  History,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react-native';
import { TRANSLATIONS } from '../config/i18n';
import { DashboardScreen } from '../screens/DashboardScreen';
import { HistoryExportScreen } from '../screens/HistoryExportScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SplashAuthScreen } from '../screens/SplashAuthScreen';
import { TeamSetupScreen } from '../screens/TeamSetupScreen';
import { WorkDetailScreen } from '../screens/WorkDetailScreen';
import { WorkTrackerScreen } from '../screens/WorkTrackerScreen';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';

export const navigationRef = createNavigationContainerRef<any>();

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const theme = useAppTheme();
  const language = useTaskTrackStore((s) => s.language);
  const t = TRANSLATIONS[language];

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.bgSurface,
          borderTopColor: theme.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: t.navDashboard,
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="WorkTracker"
        component={WorkTrackerScreen}
        options={{
          tabBarLabel: 'Works',
          tabBarIcon: ({ color, size }) => (
            <ClipboardList size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="TeamSetup"
        component={TeamSetupScreen}
        options={{
          tabBarLabel: 'Team',
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryExportScreen}
        options={{
          tabBarLabel: t.navHistory,
          tabBarIcon: ({ color, size }) => (
            <History size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: t.navSettings,
          tabBarIcon: ({ color, size }) => (
            <Settings size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const theme = useAppTheme();
  const enteredWorkspace = useTaskTrackStore((s) => s.enteredWorkspace);

  const navTheme =
    theme.mode === 'dark'
      ? {
          ...DarkTheme,
          colors: {
            ...DarkTheme.colors,
            background: theme.bgCanvas,
            card: theme.bgSurface,
            text: theme.textPrimary,
            border: theme.border,
            primary: theme.accent,
          },
        }
      : {
          ...DefaultTheme,
          colors: {
            ...DefaultTheme.colors,
            background: theme.bgCanvas,
            card: theme.bgSurface,
            text: theme.textPrimary,
            border: theme.border,
            primary: theme.accent,
          },
        };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      {!enteredWorkspace ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="SplashAuth" component={SplashAuthScreen} />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: theme.bgSurface },
            headerTintColor: theme.textPrimary,
            headerTitleStyle: { fontWeight: '700' },
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="WorkDetail"
            component={WorkDetailScreen}
            options={{ title: 'Work Details' }}
          />
          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{ title: 'Notifications' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
