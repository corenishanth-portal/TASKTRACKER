import {
  ActivityLog,
  NotificationCategoryPreferences,
  NotificationItem,
  WorkAttachment,
  WorkItem,
  WorkMessage,
  WorkStep,
} from '../types/domain';
import { clampStr, executeResilientSupabase, supabase } from './supabase';

interface WorkRow {
  id: string;
  org_id?: string;
  title: string;
  description?: string;
  schedule_type: WorkItem['scheduleType'];
  total_hours: number;
  calculated_days: number;
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  end_alarm_triggered_at?: string | null;
  post_end_reminder_minutes: number;
  last_post_end_reminder_at?: string | null;
  created_by: string;
  lead_id: string;
  staff_ids: string[];
  steps: WorkStep[];
  status: WorkItem['status'];
  auto_reminder_minutes: number;
  last_auto_reminder_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  total_duration_seconds: number;
  is_priority: boolean;
  attachments?: WorkAttachment[];
  created_at: string;
  updated_at: string;
}

interface WorkMessageRow {
  id: string;
  org_id?: string;
  work_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: WorkMessage['senderRole'];
  recipient_id?: string | null;
  recipient_name?: string | null;
  body: string;
  is_problem: boolean;
  created_at: string;
}

interface NotificationRow {
  id: string;
  org_id?: string;
  user_id: string;
  recipient_user_id?: string | null;
  sender_user_id?: string | null;
  type: NotificationItem['type'];
  notification_type?: NotificationItem['type'] | null;
  title: string;
  body: string;
  message?: string | null;
  work_id?: string | null;
  task_id?: string | null;
  task_title?: string | null;
  read: boolean;
  is_read?: boolean | null;
  read_at?: string | null;
  created_at: string;
}

interface ActivityRow {
  id: string;
  org_id?: string;
  actor_id: string;
  actor_name: string;
  action: string;
  summary: string;
  work_id?: string | null;
  created_at: string;
}

export function rowToWork(row: WorkRow): WorkItem {
  return {
    id: row.id,
    orgId: row.org_id || 'default_org',
    title: row.title,
    description: row.description || '',
    scheduleType: row.schedule_type,
    totalHours: Number(row.total_hours) || 8,
    calculatedDays: Number(row.calculated_days) || 1,
    scheduledStartAt: row.scheduled_start_at || undefined,
    scheduledEndAt: row.scheduled_end_at || undefined,
    endAlarmTriggeredAt: row.end_alarm_triggered_at || undefined,
    postEndReminderMinutes: Number(row.post_end_reminder_minutes) || 10,
    lastPostEndReminderAt: row.last_post_end_reminder_at || undefined,
    createdBy: row.created_by,
    leadId: row.lead_id,
    staffIds: Array.isArray(row.staff_ids) ? row.staff_ids : [],
    steps: Array.isArray(row.steps) ? row.steps : [],
    status: row.status,
    autoReminderMinutes: Number(row.auto_reminder_minutes) || 30,
    lastAutoReminderAt: row.last_auto_reminder_at || undefined,
    startedAt: row.started_at || undefined,
    completedAt: row.completed_at || undefined,
    totalDurationSeconds: Number(row.total_duration_seconds) || 0,
    isPriority: Boolean(row.is_priority),
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function rowToMessage(row: WorkMessageRow): WorkMessage {
  return {
    id: row.id,
    orgId: row.org_id || 'default_org',
    workId: row.work_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderRole: row.sender_role,
    recipientId: row.recipient_id || undefined,
    recipientName: row.recipient_name || undefined,
    body: row.body,
    isProblem: Boolean(row.is_problem),
    createdAt: row.created_at,
  };
}

export function rowToNotification(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    orgId: row.org_id || 'default_org',
    userId: row.recipient_user_id || row.user_id,
    senderId: row.sender_user_id || undefined,
    type: row.notification_type || row.type,
    title: row.title,
    body: row.message || row.body,
    workId: row.task_id || row.work_id || undefined,
    taskTitle: row.task_title || undefined,
    read: Boolean(row.is_read ?? row.read),
    readAt: row.read_at || undefined,
    createdAt: row.created_at,
  };
}

export function rowToActivity(row: ActivityRow): ActivityLog {
  return {
    id: row.id,
    orgId: row.org_id || 'default_org',
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    summary: row.summary,
    workId: row.work_id || undefined,
    createdAt: row.created_at,
  };
}

const WORK_FIELD_MAP: Record<string, string> = {
  title: 'title',
  description: 'description',
  scheduleType: 'schedule_type',
  totalHours: 'total_hours',
  calculatedDays: 'calculated_days',
  scheduledStartAt: 'scheduled_start_at',
  scheduledEndAt: 'scheduled_end_at',
  endAlarmTriggeredAt: 'end_alarm_triggered_at',
  postEndReminderMinutes: 'post_end_reminder_minutes',
  lastPostEndReminderAt: 'last_post_end_reminder_at',
  leadId: 'lead_id',
  staffIds: 'staff_ids',
  steps: 'steps',
  status: 'status',
  autoReminderMinutes: 'auto_reminder_minutes',
  lastAutoReminderAt: 'last_auto_reminder_at',
  startedAt: 'started_at',
  completedAt: 'completed_at',
  totalDurationSeconds: 'total_duration_seconds',
  isPriority: 'is_priority',
  attachments: 'attachments',
};

export async function fetchAllWorks(): Promise<WorkItem[]> {
  return executeResilientSupabase(
    'works:list',
    async (client) => {
      const { data, error } = await client
        .from('works')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as WorkRow[]).map(rowToWork);
    },
    'works:list',
  );
}

export async function fetchAllMessages(): Promise<WorkMessage[]> {
  return executeResilientSupabase(
    'messages:list',
    async (client) => {
      const { data, error } = await client
        .from('work_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data as WorkMessageRow[]).map(rowToMessage);
    },
    'messages:list',
  );
}

export async function fetchAllNotifications(): Promise<NotificationItem[]> {
  return executeResilientSupabase(
    'notifications:list',
    async (client) => {
      const { data, error } = await client
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(140);
      if (error) throw error;
      return (data as NotificationRow[]).map(rowToNotification);
    },
    'notifications:list',
  );
}

export async function fetchAllActivities(): Promise<ActivityLog[]> {
  return executeResilientSupabase(
    'activities:list',
    async (client) => {
      const { data, error } = await client
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(140);
      if (error) throw error;
      return (data as ActivityRow[]).map(rowToActivity);
    },
    'activities:list',
  );
}

export async function saveWork(work: WorkItem): Promise<void> {
  const workId = clampStr(work.id, 128);
  await executeResilientSupabase(
    `work:write:${workId}`,
    async (client) => {
      const {
        data: { user },
      } = await client.auth.getUser();

      const payload = {
        id: workId,
        org_id: clampStr(work.orgId, 64) || 'default_org',
        created_by: user?.id || clampStr(work.createdBy, 128),
        title: clampStr(work.title, 160),
        description: clampStr(work.description, 1000),
        schedule_type: work.scheduleType,
        total_hours: Math.max(0.25, Number(work.totalHours) || 8),
        calculated_days: Math.max(0, Number(work.calculatedDays) || 1),
        scheduled_start_at: work.scheduledStartAt || null,
        scheduled_end_at: work.scheduledEndAt || null,
        end_alarm_triggered_at: work.endAlarmTriggeredAt || null,
        post_end_reminder_minutes: Math.max(
          1,
          Number(work.postEndReminderMinutes) || 10,
        ),
        last_post_end_reminder_at: work.lastPostEndReminderAt || null,
        lead_id: clampStr(work.leadId, 128),
        staff_ids: work.staffIds.slice(0, 30),
        steps: work.steps.slice(0, 50),
        status: work.status,
        auto_reminder_minutes: Math.max(1, Number(work.autoReminderMinutes) || 30),
        last_auto_reminder_at: work.lastAutoReminderAt || null,
        started_at: work.startedAt || null,
        completed_at: work.completedAt || null,
        total_duration_seconds: Math.max(0, Number(work.totalDurationSeconds) || 0),
        is_priority: Boolean(work.isPriority),
        attachments: work.attachments || [],
      };

      const { error } = await client
        .from('works')
        .upsert(payload, { onConflict: 'id' });
      if (error) throw error;
    },
    `works/${workId}`,
  );
}

export async function updateWorkFields(
  workId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const cleanId = clampStr(workId, 128);
  const mappedFields: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(fields)) {
    const column = WORK_FIELD_MAP[key] || key;
    mappedFields[column] = value === '' ? null : value;
  }

  await executeResilientSupabase(
    `work:update:${cleanId}`,
    async (client) => {
      const { error } = await client
        .from('works')
        .update(mappedFields)
        .eq('id', cleanId);
      if (error) throw error;
    },
    `works/${cleanId}`,
  );
}

export async function deleteWork(workId: string): Promise<void> {
  const cleanId = clampStr(workId, 128);
  await executeResilientSupabase(
    `work:delete:${cleanId}`,
    async (client) => {
      const { error } = await client.from('works').delete().eq('id', cleanId);
      if (error) throw error;
    },
    `works/${cleanId}`,
  );
}

export async function saveWorkMessage(message: WorkMessage): Promise<void> {
  const msgId = clampStr(message.id, 128);
  await executeResilientSupabase(
    `msg:create:${msgId}`,
    async (client) => {
      const {
        data: { user },
      } = await client.auth.getUser();

      const { error } = await client.from('work_messages').insert({
        id: msgId,
        org_id: clampStr(message.orgId, 64) || 'default_org',
        work_id: clampStr(message.workId, 128),
        sender_id: user?.id || clampStr(message.senderId, 128),
        sender_name: clampStr(message.senderName, 100),
        sender_role: message.senderRole,
        recipient_id: clampStr(message.recipientId, 128),
        recipient_name: clampStr(message.recipientName, 100),
        body: clampStr(message.body, 600),
        is_problem: Boolean(message.isProblem),
      });
      if (error) throw error;
    },
    `work_messages/${msgId}`,
  );
}

export async function deleteWorkMessage(
  workId: string,
  messageId: string,
): Promise<void> {
  const cleanMsgId = clampStr(messageId, 128);
  await executeResilientSupabase(
    `msg:delete:${cleanMsgId}`,
    async (client) => {
      const { error } = await client
        .from('work_messages')
        .delete()
        .eq('id', cleanMsgId)
        .eq('work_id', clampStr(workId, 128));
      if (error) throw error;
    },
    `work_messages/${cleanMsgId}`,
  );
}

export async function saveNotification(notif: NotificationItem): Promise<void> {
  const notifId = clampStr(notif.id, 128);
  await executeResilientSupabase(
    `notif:create:${notifId}`,
    async (client) => {
      const { error } = await client.from('notifications').upsert(
        {
          id: notifId,
          org_id: clampStr(notif.orgId, 64) || 'default_org',
          user_id: clampStr(notif.userId, 128),
          recipient_user_id: clampStr(notif.userId, 128),
          sender_user_id: clampStr(notif.senderId, 128),
          type: notif.type,
          notification_type: notif.type,
          title: clampStr(notif.title, 140),
          body: clampStr(notif.body, 800),
          message: clampStr(notif.body, 800),
          work_id: clampStr(notif.workId, 128),
          task_id: notif.workId ? clampStr(notif.workId, 128) : null,
          task_title: clampStr(notif.taskTitle, 160),
          read: Boolean(notif.read),
          is_read: Boolean(notif.read),
          read_at: notif.readAt || null,
        },
        { onConflict: 'id' },
      );
      if (error) throw error;
    },
    `notifications/${notifId}`,
  );
}

export async function markNotificationReadInDb(
  notificationId: string,
  readAt: string,
): Promise<void> {
  const cleanId = clampStr(notificationId, 128);
  await executeResilientSupabase(
    `notif:read:${cleanId}`,
    async (client) => {
      const { error } = await client
        .from('notifications')
        .update({ read: true, is_read: true, read_at: readAt })
        .eq('id', cleanId);
      if (error) throw error;
    },
    `notifications/${cleanId}`,
  );
}

export async function markAllNotificationsReadInDb(
  ids: string[],
  readAt: string,
): Promise<void> {
  if (ids.length === 0) return;
  await executeResilientSupabase(
    null,
    async (client) => {
      const { error } = await client
        .from('notifications')
        .update({ read: true, is_read: true, read_at: readAt })
        .in('id', ids);
      if (error) throw error;
    },
    'notifications/markAllRead',
  );
}

export async function fetchNotificationPreferences(
  userId: string,
): Promise<NotificationCategoryPreferences | null> {
  const cleanId = clampStr(userId, 128);
  return executeResilientSupabase(
    `notifPrefs:get:${cleanId}`,
    async (client) => {
      const { data, error } = await client
        .from('notification_preferences')
        .select('*')
        .eq('user_id', cleanId)
        .maybeSingle();
      if (error || !data) return null;
      return {
        taskAssignment: Boolean(data.task_assignment),
        taskUpdates: Boolean(data.task_updates),
        taskCompletion: Boolean(data.task_completion),
        deadlineReminders: Boolean(data.deadline_reminders),
        adminMessages: Boolean(data.admin_messages),
        pushNotifications: Boolean(data.push_notifications),
        inAppNotifications: Boolean(data.in_app_notifications),
      };
    },
    `notification_preferences/${cleanId}`,
  );
}

export async function saveNotificationPreferences(
  userId: string,
  prefs: NotificationCategoryPreferences,
): Promise<void> {
  const cleanId = clampStr(userId, 128);
  await executeResilientSupabase(
    `notifPrefs:save:${cleanId}`,
    async (client) => {
      const { error } = await client.from('notification_preferences').upsert(
        {
          user_id: cleanId,
          task_assignment: prefs.taskAssignment,
          task_updates: prefs.taskUpdates,
          task_completion: prefs.taskCompletion,
          deadline_reminders: prefs.deadlineReminders,
          admin_messages: prefs.adminMessages,
          push_notifications: prefs.pushNotifications,
          in_app_notifications: prefs.inAppNotifications,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
      if (error) throw error;
    },
    `notification_preferences/${cleanId}`,
  );
}

export async function deleteNotification(notificationId: string): Promise<void> {
  const cleanId = clampStr(notificationId, 128);
  await executeResilientSupabase(
    `notif:delete:${cleanId}`,
    async (client) => {
      const { error } = await client
        .from('notifications')
        .delete()
        .eq('id', cleanId);
      if (error) throw error;
    },
    `notifications/${cleanId}`,
  );
}

export async function saveActivity(activity: ActivityLog): Promise<void> {
  const actId = clampStr(activity.id, 128);
  await executeResilientSupabase(
    `act:create:${actId}`,
    async (client) => {
      const {
        data: { user },
      } = await client.auth.getUser();

      const { error } = await client.from('activities').insert({
        id: actId,
        org_id: clampStr(activity.orgId, 64) || 'default_org',
        actor_id: user?.id || clampStr(activity.actorId, 128),
        actor_name: clampStr(activity.actorName, 100),
        action: clampStr(activity.action, 80),
        summary: clampStr(activity.summary, 300),
        work_id: clampStr(activity.workId, 128),
      });
      if (error) throw error;
    },
    `activities/${actId}`,
  );
}

export async function deleteActivity(activityId: string): Promise<void> {
  const cleanId = clampStr(activityId, 128);
  await executeResilientSupabase(
    `act:delete:${cleanId}`,
    async (client) => {
      const { error } = await client
        .from('activities')
        .delete()
        .eq('id', cleanId);
      if (error) throw error;
    },
    `activities/${cleanId}`,
  );
}

export function subscribeToRealtimeUpdates(onSyncNeeded: () => void): () => void {
  const client = supabase;
  if (!client) return () => undefined;

  const channel = client
    .channel('tasktrack-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'works' },
      () => onSyncNeeded(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'work_messages' },
      () => onSyncNeeded(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications' },
      () => onSyncNeeded(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user' },
      () => onSyncNeeded(),
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
