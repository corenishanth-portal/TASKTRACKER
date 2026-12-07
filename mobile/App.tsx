import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertTriangle, X } from 'lucide-react-native';
import { AppNavigator, navigationRef } from './src/navigation/AppNavigator';
import { subscribeToNotificationTapNavigation } from './src/services/notificationService';
import { useTaskTrackStore } from './src/store/useTaskTrackStore';
import { AppThemeProvider, useAppTheme } from './src/theme/theme';

function RootShell() {
  const theme = useAppTheme();
  const apiError = useTaskTrackStore((s) => s.apiError);
  const dismissApiError = useTaskTrackStore((s) => s.dismissApiError);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bgCanvas }}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <AppNavigator />
      {apiError ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: theme.amberSoft,
              borderColor: theme.amberBorder,
            },
          ]}
        >
          <AlertTriangle size={16} color={theme.amberText} />
          <Text
            style={[styles.errorText, { color: theme.amberText }]}
            numberOfLines={2}
          >
            {apiError}
          </Text>
          <Pressable onPress={dismissApiError} hitSlop={8}>
            <X size={16} color={theme.amberText} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  const themeMode = useTaskTrackStore((s) => s.theme);
  const initializeApp = useTaskTrackStore((s) => s.initializeApp);

  useEffect(() => {
    const cleanup = initializeApp();
    const unsubTap = subscribeToNotificationTapNavigation(
      (workId, notificationId) => {
        if (notificationId) {
          useTaskTrackStore.getState().markNotificationRead(notificationId);
        }
        if (navigationRef.isReady()) {
          navigationRef.navigate('WorkDetail', { workId });
        }
      },
    );
    return () => {
      cleanup();
      unsubTap();
    };
  }, [initializeApp]);

  return (
    <SafeAreaProvider>
      <AppThemeProvider mode={themeMode}>
        <RootShell />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    position: 'absolute',
    bottom: 84,
    left: 16,
    right: 16,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
});
