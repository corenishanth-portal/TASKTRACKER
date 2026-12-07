import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, LogOut, RefreshCw } from 'lucide-react-native';
import { AppBadge, AppButton, AppCard } from '../components/UIPrimitives';
import { DOMAIN_PRESETS } from '../config/domains';
import { TRANSLATIONS } from '../config/i18n';
import {
  registerForPushNotificationsAsync,
  savePushTokenToSupabase,
  sendTestSystemNotification,
} from '../services/notificationService';
import { isSupabaseConfigured } from '../services/supabase';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { DomainPresetKey } from '../types/domain';

export function SettingsScreen() {
  const theme = useAppTheme();
  const themeMode = useTaskTrackStore((s) => s.theme);
  const language = useTaskTrackStore((s) => s.language);
  const domainPreset = useTaskTrackStore((s) => s.domainPreset);
  const hoursPerDay = useTaskTrackStore((s) => s.hoursPerDay);
  const notificationSettings = useTaskTrackStore((s) => s.notificationSettings);
  const categoryPreferences = useTaskTrackStore((s) => s.categoryPreferences);
  const pushPermissionStatus = useTaskTrackStore((s) => s.pushPermissionStatus);
  const authUser = useTaskTrackStore((s) => s.authUser);
  const expoPushToken = useTaskTrackStore((s) => s.expoPushToken);
  const isSyncing = useTaskTrackStore((s) => s.isSyncing);

  const toggleTheme = useTaskTrackStore((s) => s.toggleTheme);
  const toggleLanguage = useTaskTrackStore((s) => s.toggleLanguage);
  const setDomainPreset = useTaskTrackStore((s) => s.setDomainPreset);
  const setHoursPerDay = useTaskTrackStore((s) => s.setHoursPerDay);
  const updateNotificationSettings = useTaskTrackStore(
    (s) => s.updateNotificationSettings,
  );
  const updateCategoryPreferences = useTaskTrackStore(
    (s) => s.updateCategoryPreferences,
  );
  const refreshFromSupabase = useTaskTrackStore((s) => s.refreshFromSupabase);
  const attemptLogout = useTaskTrackStore((s) => s.attemptLogout);
  const users = useTaskTrackStore((s) => s.users);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const currentUser = users.find((u) => u.uid === activeDemoUid) || users[0];
  const isSoleSuperadmin =
    currentUser?.email.toLowerCase() === 'corenishanth@gmail.com';

  const t = TRANSLATIONS[language];

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgCanvas }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {t.navSettings}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <AppCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Supabase Connection
            </Text>
            <AppBadge
              label={
                isSupabaseConfigured
                  ? authUser
                    ? 'Connected & Signed In'
                    : 'Configured'
                  : 'Offline / Demo'
              }
              tone={isSupabaseConfigured ? 'success' : 'amber'}
            />
          </View>
          {authUser?.email ? (
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
              Signed in as {authUser.email}
            </Text>
          ) : null}
          {expoPushToken ? (
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>
              Expo Push Token registered
            </Text>
          ) : null}
          <AppButton
            title="Sync Now"
            variant="secondary"
            loading={isSyncing}
            onPress={() => void refreshFromSupabase()}
            icon={<RefreshCw size={15} color={theme.textPrimary} />}
          />
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Appearance & Language
          </Text>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              Dark Mode
            </Text>
            <Switch
              value={themeMode === 'dark'}
              onValueChange={toggleTheme}
              trackColor={{ true: theme.accent, false: theme.border }}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              Language ({language === 'en' ? 'English' : 'தமிழ்'})
            </Text>
            <AppButton
              title={language === 'en' ? 'Switch to தமிழ்' : 'Switch to EN'}
              size="sm"
              variant="secondary"
              onPress={toggleLanguage}
            />
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Domain & Working Hours
          </Text>
          <View style={styles.chipsRow}>
            {(Object.keys(DOMAIN_PRESETS) as DomainPresetKey[]).map((key) => (
              <Pressable
                key={key}
                onPress={() => setDomainPreset(key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      domainPreset === key ? theme.accent : theme.bgCanvas,
                    borderColor:
                      domainPreset === key ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: domainPreset === key ? '#FFFFFF' : theme.textPrimary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {DOMAIN_PRESETS[key].label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              Hours per Working Day: {hoursPerDay}h
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AppButton
                title="-"
                size="sm"
                variant="secondary"
                onPress={() => setHoursPerDay(hoursPerDay - 1)}
              />
              <AppButton
                title="+"
                size="sm"
                variant="secondary"
                onPress={() => setHoursPerDay(hoursPerDay + 1)}
              />
            </View>
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Notifications &amp; Preferences
            </Text>
            <AppBadge
              label={`Push: ${pushPermissionStatus.toUpperCase()}`}
              tone={pushPermissionStatus === 'granted' ? 'success' : 'amber'}
            />
          </View>
          {(
            [
              ['taskAssignment', 'Task Assignment'],
              ['taskUpdates', 'Task Updates'],
              ['taskCompletion', 'Task Completion'],
              ['deadlineReminders', 'Deadline Reminders'],
              ['adminMessages', 'Admin Messages'],
              ['pushNotifications', 'Push Notifications'],
              ['inAppNotifications', 'In-App Notifications'],
            ] as const
          ).map(([key, label]) => (
            <View key={key} style={styles.rowBetween}>
              <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
                {label}
              </Text>
              <Switch
                value={categoryPreferences[key]}
                onValueChange={(v) => updateCategoryPreferences({ [key]: v })}
                trackColor={{ true: theme.accent, false: theme.border }}
              />
            </View>
          ))}
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              Strong Vibration / Haptics
            </Text>
            <Switch
              value={notificationSettings.strongVibrationEnabled}
              onValueChange={(v) =>
                updateNotificationSettings({ strongVibrationEnabled: v })
              }
              trackColor={{ true: theme.accent, false: theme.border }}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              End-Time Alarm
            </Text>
            <Switch
              value={notificationSettings.endTimeAlarmEnabled}
              onValueChange={(v) =>
                updateNotificationSettings({ endTimeAlarmEnabled: v })
              }
              trackColor={{ true: theme.accent, false: theme.border }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            {pushPermissionStatus !== 'granted' ? (
              <AppButton
                title="Enable System Alerts"
                size="sm"
                onPress={() =>
                  void registerForPushNotificationsAsync().then((res) => {
                    useTaskTrackStore.setState({
                      expoPushToken: res.token,
                      pushPermissionStatus: res.permissionStatus,
                    });
                    if (res.token && currentUser?.uid) {
                      void savePushTokenToSupabase(currentUser.uid, res.token);
                    }
                    if (res.permissionStatus === 'denied') {
                      Alert.alert(
                        'Permission Required',
                        'Open device settings to allow TaskTrack lock-screen notifications.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Open Settings',
                            onPress: () => void Linking.openSettings(),
                          },
                        ],
                      );
                    }
                  })
                }
                icon={<Bell size={14} color="#FFFFFF" />}
                style={{ flex: 1 }}
              />
            ) : null}
            <AppButton
              title="Test System Alert"
              size="sm"
              variant="secondary"
              onPress={() =>
                void sendTestSystemNotification().catch((err) =>
                  Alert.alert(
                    'Notification Error',
                    err instanceof Error ? err.message : String(err),
                  ),
                )
              }
              icon={<Bell size={14} color={theme.textPrimary} />}
              style={{ flex: 1 }}
            />
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Phone Session Security
            </Text>
            <AppBadge
              label={
                isSoleSuperadmin
                  ? 'Superadmin Unlocked'
                  : currentUser?.logoutAllowed
                    ? 'Logout Approved'
                    : currentUser?.logoutRequested
                      ? 'Approval Requested'
                      : 'Locked on Phone'
              }
              tone={
                isSoleSuperadmin || currentUser?.logoutAllowed
                  ? 'success'
                  : 'amber'
              }
            />
          </View>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
            {isSoleSuperadmin
              ? 'Superadmin can always log out directly.'
              : 'Once signed in, logout requires Admin or Superadmin permission.'}
          </Text>
          <AppButton
            title={
              isSoleSuperadmin || currentUser?.logoutAllowed
                ? 'Sign Out'
                : 'Request Logout Permission'
            }
            variant="danger"
            size="lg"
            onPress={() =>
              void attemptLogout().then((res) => {
                if (!res.allowed && res.message) {
                  Alert.alert('Logout Locked', res.message);
                }
              })
            }
            icon={<LogOut size={16} color="#FFFFFF" />}
          />
        </AppCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontWeight: '800' },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
});
