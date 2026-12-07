export type UserRole = 'superadmin' | 'admin' | 'lead' | 'staff' | 'non_staff';

export type StaffStatus = 'active' | 'on_duty' | 'busy' | 'offline';

export type StaffCategory = 'teaching' | 'non_teaching';

export type WorkStatus = 'pending' | 'ongoing' | 'completed';

export type WorkScheduleType = 'instant' | 'everyday' | 'upcoming';

export type NotificationType =
  | 'work_assigned'
  | 'task_accepted'
  | 'step_reminder'
  | 'auto_nudge'
  | 'work_started'
  | 'task_progress'
  | 'work_completed'
  | 'evidence_submitted'
  | 'extension_requested'
  | 'task_reopened'
  | 'admin_message'
  | 'deadline_reminder'
  | 'problem_reported'
  | 'lead_promoted'
  | 'end_alarm'
  | 'manual_reminder';

export type AppLanguage = 'en' | 'ta';

export type DomainPresetKey =
  | 'school'
  | 'general'
  | 'construction'
  | 'event'
  | 'hospital'
  | 'field_work';

export interface UserProfile {
  uid: string;
  orgId?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  staffStatus: StaffStatus;
  staffCategory?: StaffCategory;
  isNextImportantLead?: boolean;
  leadId?: string;
  department?: string;
  avatarUrl?: string;
  logoutAllowed?: boolean;
  logoutRequested?: boolean;
  logoutRequestedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkStep {
  id: string;
  title: string;
  inchargeId?: string;
  inchargeName?: string;
  completed: boolean;
  completedAt?: string;
  completedBy?: string;
  reminderMinutes: number;
}

export interface WorkAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  orgId?: string;
  title: string;
  description: string;
  scheduleType: WorkScheduleType;
  totalHours: number;
  calculatedDays: number;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  endAlarmTriggeredAt?: string;
  postEndReminderMinutes: number;
  lastPostEndReminderAt?: string;
  createdBy: string;
  leadId: string;
  staffIds: string[];
  status: WorkStatus;
  steps: WorkStep[];
  autoReminderMinutes: number;
  lastAutoReminderAt?: string;
  startedAt?: string;
  completedAt?: string;
  totalDurationSeconds: number;
  isPriority: boolean;
  attachments?: WorkAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkMessage {
  id: string;
  orgId?: string;
  workId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId?: string;
  recipientName?: string;
  body: string;
  isProblem: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  orgId?: string;
  userId: string;
  senderId?: string;
  type: NotificationType;
  title: string;
  body: string;
  workId?: string;
  taskTitle?: string;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationCategoryPreferences {
  taskAssignment: boolean;
  taskUpdates: boolean;
  taskCompletion: boolean;
  deadlineReminders: boolean;
  adminMessages: boolean;
  pushNotifications: boolean;
  inAppNotifications: boolean;
}

export interface ActivityLog {
  id: string;
  orgId?: string;
  actorId: string;
  actorName: string;
  action: string;
  summary: string;
  workId?: string;
  createdAt: string;
}

export interface NotificationSettings {
  autoRemindersEnabled: boolean;
  strongVibrationEnabled: boolean;
  endTimeAlarmEnabled: boolean;
  browserPushEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  enabledTypes: Record<NotificationType, boolean>;
}

export interface DomainConfig {
  key: DomainPresetKey;
  label: string;
  labelTa: string;
  leadLabel: string;
  leadLabelTa: string;
  staffLabel: string;
  staffLabelTa: string;
  workCategories: string[];
  defaultSteps: string[];
}
