import {
  StaffCategory,
  UserProfile,
  WorkItem,
  WorkScheduleType,
} from '../types/domain';

export interface StepProgressSummary {
  completedSteps: number;
  totalSteps: number;
  pct: number;
}

export interface StaffPerformanceSummary {
  uid: string;
  name: string;
  role: UserProfile['role'];
  staffStatus: UserProfile['staffStatus'];
  assignedCount: number;
  ongoingCount: number;
  completedCount: number;
  totalTrackedSeconds: number;
  avgCompletedDurationSeconds: number;
}

export interface HoursDaysSummary {
  totalHours: number;
  workDays: number;
  fullCalendarDays: number;
  remainingHours: number;
  displayLabel: string;
}

export function formatScheduleTypeLabel(scheduleType: WorkScheduleType): string {
  if (scheduleType === 'instant') return 'Instant Work';
  if (scheduleType === 'everyday') return 'Every Day Work';
  return 'Up-Coming Work';
}

/**
 * Auto-calculates working days (8h/day) and 24h calendar days from totalHours.
 */
export function calculateDaysFromHours(
  totalHours: number,
  hoursPerDay: number = 8,
): HoursDaysSummary {
  const safeHours = Math.max(0.25, Number(totalHours) || 0);
  const workDays = Number((safeHours / Math.max(1, hoursPerDay)).toFixed(2));
  const fullCalendarDays = Math.floor(safeHours / 24);
  const remainingHours = Number((safeHours % 24).toFixed(1));
  const dayUnit = workDays === 1 ? 'day' : 'days';
  const calendarNote =
    fullCalendarDays >= 1
      ? ` · ${fullCalendarDays}×24h${remainingHours > 0 ? ` + ${remainingHours}h` : ''}`
      : '';
  return {
    totalHours: safeHours,
    workDays,
    fullCalendarDays,
    remainingHours,
    displayLabel: `${workDays} working ${dayUnit} (${hoursPerDay}h/day)${calendarNote}`,
  };
}

/**
 * Computes fixed working end time ISO string given a start ISO timestamp and totalHours.
 */
export function computeWorkingEndTime(
  startIso: string,
  totalHours: number,
): string {
  const startMs = new Date(startIso).getTime();
  const safeStartMs = Number.isNaN(startMs) ? Date.now() : startMs;
  const durationMs = Math.max(0.25, Number(totalHours) || 1) * 3600 * 1000;
  return new Date(safeStartMs + durationMs).toISOString();
}

/**
 * Builds rich schedule notification body including working end time and every numbered instruction.
 */
export function formatScheduleInstructionsNotification(work: WorkItem): string {
  const endLabel = work.scheduledEndAt
    ? new Date(work.scheduledEndAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Flexible';
  const stepLines = work.steps
    .map(
      (s, i) =>
        `${i + 1}. ${s.title}${s.inchargeName ? ` [${s.inchargeName}]` : ''}`,
    )
    .join(' | ');
  return `${formatScheduleTypeLabel(work.scheduleType)} · ${work.totalHours}h (${work.calculatedDays}d) · End: ${endLabel} · Instructions: ${stepLines}`;
}

/**
 * Formats duration in seconds into crisp readable text (e.g., "1h 24m 05s" or "12m 30s").
 */
export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}h ${pad(mins)}m ${pad(secs)}s`;
  }
  if (mins > 0) {
    return `${mins}m ${pad(secs)}s`;
  }
  return `${secs}s`;
}

/**
 * Computes live elapsed duration in seconds for a work item.
 */
export function getLiveElapsedSeconds(
  work: WorkItem,
  nowMs: number = Date.now(),
): number {
  const base = Math.max(0, work.totalDurationSeconds || 0);
  if (work.status === 'ongoing' && work.startedAt) {
    const startMs = new Date(work.startedAt).getTime();
    if (!Number.isNaN(startMs) && nowMs > startMs) {
      return base + Math.floor((nowMs - startMs) / 1000);
    }
  }
  return base;
}

/**
 * Computes step completion counts and percentage.
 */
export function getWorkStepProgress(work: WorkItem): StepProgressSummary {
  const totalSteps = work.steps.length;
  if (totalSteps === 0) {
    return {
      completedSteps: work.status === 'completed' ? 1 : 0,
      totalSteps: 1,
      pct: work.status === 'completed' ? 100 : 0,
    };
  }
  const completedSteps = work.steps.filter((s) => s.completed).length;
  return {
    completedSteps,
    totalSteps,
    pct: Math.round((completedSteps / totalSteps) * 100),
  };
}

/**
 * Scopes works cleanly by role.
 */
export function scopeWorksForUser(
  works: WorkItem[],
  user: UserProfile,
): WorkItem[] {
  if (user.role === 'admin' || user.role === 'superadmin') return works;
  if (user.role === 'lead') {
    return works.filter(
      (w) => w.leadId === user.uid || w.createdBy === user.uid || w.staffIds.includes(user.uid),
    );
  }
  return works.filter((w) => w.staffIds.includes(user.uid));
}

/**
 * Categorizes works into Pending, On-Going, and Completed.
 */
export function categorizeWorks(works: WorkItem[]): {
  pending: WorkItem[];
  ongoing: WorkItem[];
  completed: WorkItem[];
} {
  const pending: WorkItem[] = [];
  const ongoing: WorkItem[] = [];
  const completed: WorkItem[] = [];

  for (const w of works) {
    if (w.status === 'ongoing') ongoing.push(w);
    else if (w.status === 'completed') completed.push(w);
    else pending.push(w);
  }
  return { pending, ongoing, completed };
}

/**
 * Finds active ongoing works whose next incomplete step reminder interval has elapsed.
 */
export function findAutoReminderTriggers(
  works: WorkItem[],
  nowMs: number = Date.now(),
): { work: WorkItem; nextStepTitle: string; targetStaffIds: string[] }[] {
  const triggers: { work: WorkItem; nextStepTitle: string; targetStaffIds: string[] }[] = [];

  for (const work of works) {
    if (work.status !== 'ongoing') continue;
    const nextStep = work.steps.find((s) => !s.completed);
    if (!nextStep) continue;

    const intervalMinutes = Math.max(
      1,
      nextStep.reminderMinutes || work.autoReminderMinutes || 30,
    );
    const anchorIso = work.lastAutoReminderAt || work.startedAt || work.createdAt;
    const anchorMs = new Date(anchorIso).getTime();
    if (Number.isNaN(anchorMs)) continue;

    if (nowMs - anchorMs >= intervalMinutes * 60 * 1000) {
      triggers.push({
        work,
        nextStepTitle: nextStep.title,
        targetStaffIds: work.staffIds,
      });
    }
  }
  return triggers;
}

/**
 * Finds works that just reached their Fixed Working End Time without completing,
 * so the system fires ONE end-time alarm once per work.
 */
export function findEndTimeAlarmWorks(
  works: WorkItem[],
  nowMs: number = Date.now(),
): WorkItem[] {
  const matches: WorkItem[] = [];
  for (const work of works) {
    if (work.status === 'completed' || !work.scheduledEndAt || work.endAlarmTriggeredAt) {
      continue;
    }
    const endMs = new Date(work.scheduledEndAt).getTime();
    if (!Number.isNaN(endMs) && nowMs >= endMs) {
      matches.push(work);
    }
  }
  return matches;
}

/**
 * After working end time passes and work is not completed, triggers gentle automatic
 * reminders with strong vibrations at the Admin-configured `postEndReminderMinutes` interval.
 */
export function findPostEndGentleReminders(
  works: WorkItem[],
  nowMs: number = Date.now(),
): WorkItem[] {
  const matches: WorkItem[] = [];
  for (const work of works) {
    if (work.status === 'completed' || !work.scheduledEndAt) continue;
    const endMs = new Date(work.scheduledEndAt).getTime();
    if (Number.isNaN(endMs) || nowMs < endMs) continue;

    const intervalMins = Math.max(1, work.postEndReminderMinutes || 10);
    const anchorIso =
      work.lastPostEndReminderAt || work.endAlarmTriggeredAt || work.scheduledEndAt;
    const anchorMs = new Date(anchorIso).getTime();
    if (Number.isNaN(anchorMs)) continue;

    if (nowMs - anchorMs >= intervalMins * 60 * 1000) {
      matches.push(work);
    }
  }
  return matches;
}

/**
 * Aggregates team productivity and duration stats without financial metrics.
 */
export function buildStaffPerformanceStats(
  users: UserProfile[],
  works: WorkItem[],
  nowMs: number = Date.now(),
): StaffPerformanceSummary[] {
  return users
    .filter((u) => u.role !== 'admin')
    .map((member) => {
      const memberWorks = works.filter(
        (w) => w.staffIds.includes(member.uid) || w.leadId === member.uid,
      );
      const ongoingCount = memberWorks.filter((w) => w.status === 'ongoing').length;
      const completed = memberWorks.filter((w) => w.status === 'completed');
      const totalTrackedSeconds = memberWorks.reduce(
        (sum, w) => sum + getLiveElapsedSeconds(w, nowMs),
        0,
      );
      const completedSeconds = completed.reduce(
        (sum, w) => sum + Math.max(0, w.totalDurationSeconds),
        0,
      );
      const avgCompletedDurationSeconds =
        completed.length > 0 ? Math.round(completedSeconds / completed.length) : 0;

      return {
        uid: member.uid,
        name: member.name,
        role: member.role,
        staffStatus: member.staffStatus,
        assignedCount: memberWorks.length,
        ongoingCount,
        completedCount: completed.length,
        totalTrackedSeconds,
        avgCompletedDurationSeconds,
      };
    })
    .sort((a, b) => b.completedCount - a.completedCount || b.ongoingCount - a.ongoingCount);
}

export function hasDuplicateMemberEmail(
  users: UserProfile[],
  email: string,
  excludeUid?: string,
): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return users.some(
    (u) => u.uid !== excludeUid && u.email.trim().toLowerCase() === clean,
  );
}

export function applyWorkScheduleStaffStatus(
  users: UserProfile[],
  assignedStaffIds: string[],
  nowIso: string = new Date().toISOString(),
): UserProfile[] {
  const assignedSet = new Set(assignedStaffIds);
  return users.map((u) => {
    if (!assignedSet.has(u.uid) || u.role === 'admin' || u.role === 'superadmin') return u;
    return {
      ...u,
      staffStatus: 'on_duty',
      updatedAt: nowIso,
    };
  });
}

export function reconcileStaffStatusAfterWorkChange(
  users: UserProfile[],
  works: WorkItem[],
  affectedStaffIds: string[],
  nowIso: string = new Date().toISOString(),
): UserProfile[] {
  const affectedSet = new Set(affectedStaffIds);
  return users.map((u) => {
    if (!affectedSet.has(u.uid) || u.role === 'admin' || u.role === 'superadmin') return u;
    const stillScheduled = works.some(
      (w) => w.status !== 'completed' && w.staffIds.includes(u.uid),
    );
    if (stillScheduled) return u;
    return {
      ...u,
      staffStatus: 'active',
      updatedAt: nowIso,
    };
  });
}

export function detachDeletedUserFromWorks(
  works: WorkItem[],
  deletedUid: string,
  fallbackLeadId: string,
): WorkItem[] {
  return works.map((w) => ({
    ...w,
    leadId: w.leadId === deletedUid ? fallbackLeadId : w.leadId,
    staffIds: w.staffIds.filter((id) => id !== deletedUid),
    steps: w.steps.map((s) =>
      s.inchargeId === deletedUid
        ? { ...s, inchargeId: undefined, inchargeName: undefined }
        : s,
    ),
  }));
}

export function filterUsersByStaffCategory(
  users: UserProfile[],
  filter: 'all' | StaffCategory,
): UserProfile[] {
  if (filter === 'all') return users;
  return users.filter((u) => {
    const resolved: StaffCategory = u.staffCategory || 'non_teaching';
    return resolved === filter;
  });
}

/**
 * Generates CSV report of scheduled works, schedule mode, hours/days, end times, step incharges, and duration.
 */
export function generateWorksCsv(
  works: WorkItem[],
  users: UserProfile[],
  nowMs: number = Date.now(),
): string {
  const escape = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };

  const userMap = new Map(users.map((u) => [u.uid, u.name]));
  const headers = [
    'Work ID',
    'Title',
    'Schedule Type',
    'Total Hours',
    'Calculated Days',
    'Working End Time',
    'Status',
    'Lead',
    'Working Staffs',
    'Steps Completed',
    'Step Incharges',
    'Post-End Reminder (min)',
    'Total Duration',
    'Started At',
    'Completed At',
  ];

  const rows = works.map((w) => {
    const stepProg = getWorkStepProgress(w);
    const staffNames = w.staffIds.map((id) => userMap.get(id) || id).join('; ');
    const stepIncharges = w.steps
      .map((s, idx) => `${idx + 1}:${s.inchargeName || userMap.get(s.inchargeId || '') || 'Team'}`)
      .join('; ');
    const elapsed = getLiveElapsedSeconds(w, nowMs);
    return [
      w.id,
      w.title,
      formatScheduleTypeLabel(w.scheduleType),
      w.totalHours,
      w.calculatedDays,
      w.scheduledEndAt || '',
      w.status,
      userMap.get(w.leadId) || w.leadId,
      staffNames,
      `${stepProg.completedSteps}/${stepProg.totalSteps}`,
      stepIncharges,
      w.postEndReminderMinutes,
      formatDurationSeconds(elapsed),
      w.startedAt || '',
      w.completedAt || '',
    ]
      .map(escape)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
