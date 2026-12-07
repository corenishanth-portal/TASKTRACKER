import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { NotificationSettings } from '../types/domain';
import { isSupabaseConfigured, supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface PushRegistrationResult {
  token: string | null;
  permissionStatus: 'granted' | 'denied' | 'undetermined';
}

export function isWithinQuietHours(
  settings: NotificationSettings,
  nowDate: Date = new Date(),
): boolean {
  if (!settings.quietHoursEnabled) return false;
  const [startH, startM] = settings.quietStart.split(':').map(Number);
  const [endH, endM] = settings.quietEnd.split(':').map(Number);
  if (Number.isNaN(startH) || Number.isNaN(endH)) return false;

  const currentMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const startMins = startH * 60 + (startM || 0);
  const endMins = endH * 60 + (endM || 0);

  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins <= endMins;
  }
  return currentMins >= startMins || currentMins <= endMins;
}

export async function setupAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('tasktrack-default', {
    name: 'TaskTrack Reminders & Updates',
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    vibrationPattern: [0, 350, 150, 350],
    lightColor: '#EA580C',
    enableLights: true,
    enableVibrate: true,
    sound: 'default',
  }).catch(() => undefined);

  await Notifications.setNotificationChannelAsync('tasktrack-urgent', {
    name: 'TaskTrack Urgent & Lock-Screen Alarms',
    importance: Notifications.AndroidImportance.MAX,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    vibrationPattern: [0, 500, 150, 500, 150, 700],
    lightColor: '#EA580C',
    enableLights: true,
    enableVibrate: true,
    bypassDnd: true,
    sound: 'default',
  }).catch(() => undefined);
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  await setupAndroidNotificationChannels();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return {
      token: null,
      permissionStatus: finalStatus === 'denied' ? 'denied' : 'undetermined',
    };
  }

  if (!Device.isDevice) {
    return { token: null, permissionStatus: 'granted' };
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;
    const tokenRes = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();
    return { token: tokenRes.data, permissionStatus: 'granted' };
  } catch {
    return { token: null, permissionStatus: 'granted' };
  }
}

export async function savePushTokenToSupabase(
  userId: string,
  expoPushToken: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId || !expoPushToken) return;
  const platform =
    Platform.OS === 'ios'
      ? 'ios'
      : Platform.OS === 'android'
        ? 'android'
        : 'web';
  const id = `${userId}_${platform}`;
  await supabase.from('user_push_tokens').upsert(
    {
      id,
      user_id: userId,
      expo_push_token: expoPushToken,
      platform,
      device_name: Device.modelName || Platform.OS,
      is_active: true,
      last_seen_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'expo_push_token' },
  );
}

export async function deactivatePushTokenInSupabase(
  expoPushToken: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !expoPushToken) return;
  await supabase
    .from('user_push_tokens')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('expo_push_token', expoPushToken);
}

export async function sendServerPushNotification(params: {
  notificationId: string;
  recipientUserId: string;
  title: string;
  body: string;
  workId?: string;
  type: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.functions.invoke('send-push-notification', {
      body: {
        notificationId: params.notificationId,
        recipientUserId: params.recipientUserId,
        title: params.title,
        body: params.body,
        category: params.type,
        data: {
          notificationId: params.notificationId,
          workId: params.workId || '',
          type: params.type,
        },
      },
    });
  } catch {
    // Non-blocking: Edge Function errors are logged server-side and must not crash UI
  }
}

export function subscribeToNotificationTapNavigation(
  onNavigateToWork: (workId: string, notificationId?: string) => void,
): () => void {
  // Handle cold-start (terminated app) tap
  void Notifications.getLastNotificationResponseAsync().then((response) => {
    const data = response?.notification.request.content.data as
      | { workId?: string; notificationId?: string }
      | undefined;
    if (data?.workId) {
      onNavigateToWork(data.workId, data.notificationId);
    }
  });

  // Handle foreground/background tap
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as
      | { workId?: string; notificationId?: string }
      | undefined;
    if (data?.workId) {
      onNavigateToWork(data.workId, data.notificationId);
    }
  });

  return () => sub.remove();
}

export async function sendTestSystemNotification(): Promise<void> {
  await setupAndroidNotificationChannels();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'TaskTrack System Notification Active',
      body: 'Lock-screen and heads-up alerts are enabled and working.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      ...(Platform.OS === 'android' ? { channelId: 'tasktrack-urgent' } : {}),
    },
    trigger: null,
  });
}

export async function dispatchGentleNotification(
  settings: NotificationSettings,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.browserPushEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        ...(Platform.OS === 'android' ? { channelId: 'tasktrack-default' } : {}),
        data: data || {},
      },
      trigger: null,
    }).catch(() => undefined);
  }
}

export async function dispatchStrongVibrationReminder(
  settings: NotificationSettings,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.strongVibrationEnabled) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => undefined,
    );
  }
  if (settings.browserPushEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android' ? { channelId: 'tasktrack-urgent' } : {}),
        data: data || {},
      },
      trigger: null,
    }).catch(() => undefined);
  }
}

export async function dispatchEndTimeAlarm(
  settings: NotificationSettings,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.strongVibrationEnabled) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      () => undefined,
    );
  }
  if (settings.endTimeAlarmEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android' ? { channelId: 'tasktrack-urgent' } : {}),
        data: data || {},
      },
      trigger: null,
    }).catch(() => undefined);
  }
}
