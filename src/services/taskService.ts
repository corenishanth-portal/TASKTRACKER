import {
  ActivityLog,
  NotificationItem,
  WorkItem,
  WorkMessage,
} from '../types/domain';
import { clampStr, executeResilientSupabase } from './supabase';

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
};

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
          type: notif.type,
          title: clampStr(notif.title, 140),
          body: clampStr(notif.body, 800),
          work_id: clampStr(notif.workId, 128),
          read: Boolean(notif.read),
        },
        { onConflict: 'id' },
      );
      if (error) throw error;
    },
    `notifications/${notifId}`,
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
