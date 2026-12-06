import {
  ActivityLog,
  NotificationItem,
  NotificationSettings,
  UserProfile,
  WorkItem,
  WorkMessage,
} from '../types/domain';

const nowIso = () => new Date().toISOString();

/**
 * Clean workspace seed: contains ONLY the Superadmin account.
 * All duplicated/sample demo staffs, works, messages, and logs are removed.
 */
export const SEED_USERS: UserProfile[] = [
  {
    uid: 'admin_1',
    name: 'Nishanth V',
    email: 'corenishanth@gmail.com',
    phone: '+91 98400 11001',
    role: 'superadmin',
    staffStatus: 'active',
    staffCategory: 'non_teaching',
    department: 'School Campus HQ',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

export const SEED_WORKS: WorkItem[] = [];
export const SEED_MESSAGES: WorkMessage[] = [];
export const SEED_NOTIFICATIONS: NotificationItem[] = [];
export const SEED_ACTIVITIES: ActivityLog[] = [];

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  autoRemindersEnabled: true,
  strongVibrationEnabled: true,
  endTimeAlarmEnabled: true,
  browserPushEnabled: true,
  quietHoursEnabled: false,
  quietStart: '22:00',
  quietEnd: '07:00',
  enabledTypes: {
    work_assigned: true,
    step_reminder: true,
    auto_nudge: true,
    work_started: true,
    work_completed: true,
    problem_reported: true,
    lead_promoted: true,
    end_alarm: true,
    manual_reminder: true,
  },
};
