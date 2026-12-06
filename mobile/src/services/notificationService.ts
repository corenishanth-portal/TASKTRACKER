import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { NotificationSettings } from '../types/domain';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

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

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('tasktrack-default', {
      name: 'TaskTrack Reminders & Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 350, 150, 350],
      lightColor: '#EA580C',
    });
  }

  if (!Device.isDevice) {
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync();
    return token.data;
  } catch {
    return null;
  }
}

export async function dispatchGentleNotification(
  settings: NotificationSettings,
  title: string,
  body: string,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.browserPushEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: false },
      trigger: null,
    }).catch(() => undefined);
  }
}

export async function dispatchStrongVibrationReminder(
  settings: NotificationSettings,
  title: string,
  body: string,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.strongVibrationEnabled) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => undefined,
    );
  }
  if (settings.browserPushEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: false },
      trigger: null,
    }).catch(() => undefined);
  }
}

export async function dispatchEndTimeAlarm(
  settings: NotificationSettings,
  title: string,
  body: string,
): Promise<void> {
  if (isWithinQuietHours(settings)) return;
  if (settings.strongVibrationEnabled) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      () => undefined,
    );
  }
  if (settings.endTimeAlarmEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null,
    }).catch(() => undefined);
  }
}
