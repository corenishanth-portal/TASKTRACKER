import { NotificationSettings } from '../types/domain';

export const STRONG_REMINDER_VIBRATION: number[] = [450, 140, 450, 140, 650];
export const END_ALARM_VIBRATION: number[] = [550, 150, 550, 150, 750];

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

export function triggerStrongVibration(
  pattern: number[] = STRONG_REMINDER_VIBRATION,
): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Plays ONE crisp 3-tone Web Audio chime for Fixed Working End Time expiration.
 */
export function playEndTimeAlarmChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const tones = [660, 880, 1046.5];
    const startAt = ctx.currentTime;

    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.22);

      gain.gain.setValueAtTime(0.001, startAt + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.2, startAt + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + idx * 0.22 + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.22);
      osc.stop(startAt + idx * 0.22 + 0.21);
    });

    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1000);
  } catch {
    // Ignore locked audio context errors in background/headless environments
  }
}

export async function registerMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestBrowserPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

function showSystemBrowserNotification(
  title: string,
  body: string,
  options: { tag: string; silent?: boolean; vibrate?: number[]; requireInteraction?: boolean },
): void {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return;
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(title, {
          body,
          icon: '/assets/tasktrack-icon-192.png',
          badge: '/assets/tasktrack-icon-192.png',
          tag: options.tag,
          silent: Boolean(options.silent),
          requireInteraction: Boolean(options.requireInteraction),
          ...(options.vibrate ? { vibrate: options.vibrate } : {}),
        }),
      )
      .catch(() => {
        try {
          new Notification(title, {
            body,
            icon: '/assets/tasktrack-icon-192.png',
            silent: Boolean(options.silent),
            tag: options.tag,
          });
        } catch {
          // Ignore restricted environments
        }
      });
    return;
  }

  try {
    new Notification(title, {
      body,
      icon: '/assets/tasktrack-icon-192.png',
      silent: Boolean(options.silent),
      tag: options.tag,
    });
  } catch {
    // Ignore restricted environments
  }
}

export async function sendTestWebSystemNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      message: 'Browser notifications are not supported on this device.',
    };
  }

  let perm = Notification.permission;
  if (perm !== 'granted') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') {
    return {
      ok: false,
      message:
        'Notification permission was denied. Enable notifications in your phone browser site settings.',
    };
  }

  await registerMessagingServiceWorker();
  triggerStrongVibration(STRONG_REMINDER_VIBRATION);
  showSystemBrowserNotification(
    'TaskTrack System Notification Active',
    'Test alert delivered! Lock-screen & system alerts are working on this installed device.',
    {
      tag: `tasktrack-test-${Date.now()}`,
      silent: false,
      vibrate: STRONG_REMINDER_VIBRATION,
      requireInteraction: true,
    },
  );
  return {
    ok: true,
    message: 'Test system notification sent to this device.',
  };
}

export function dispatchGentleNotification(
  settings: NotificationSettings,
  title: string,
  body: string,
  options?: { vibrate?: boolean },
): void {
  if (isWithinQuietHours(settings)) return;
  if (options?.vibrate && settings.strongVibrationEnabled) {
    triggerStrongVibration(STRONG_REMINDER_VIBRATION);
  }
  if (settings.browserPushEnabled) {
    showSystemBrowserNotification(title, body, {
      tag: 'tasktrack-auto-step',
      silent: true,
      vibrate: options?.vibrate ? STRONG_REMINDER_VIBRATION : undefined,
    });
  }
}

export function dispatchStrongVibrationReminder(
  settings: NotificationSettings,
  title: string,
  body: string,
): void {
  if (isWithinQuietHours(settings)) return;
  if (settings.strongVibrationEnabled) {
    triggerStrongVibration(STRONG_REMINDER_VIBRATION);
  }
  if (settings.browserPushEnabled) {
    showSystemBrowserNotification(title, body, {
      tag: 'tasktrack-gentle-vibrate',
      silent: false,
      vibrate: STRONG_REMINDER_VIBRATION,
      requireInteraction: true,
    });
  }
}

export function dispatchEndTimeAlarm(
  settings: NotificationSettings,
  title: string,
  body: string,
): void {
  if (isWithinQuietHours(settings)) return;
  if (settings.endTimeAlarmEnabled) {
    playEndTimeAlarmChime();
  }
  if (settings.strongVibrationEnabled) {
    triggerStrongVibration(END_ALARM_VIBRATION);
  }
  if (
    settings.browserPushEnabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(title, {
        body,
        silent: false,
        tag: 'tasktrack-end-alarm',
      });
    } catch {
      // Ignore SW-only Notification errors
    }
  }
}
