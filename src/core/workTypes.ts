export type TitleAccent = 'cyan' | 'indigo' | 'emerald' | 'amber';
export type WorkStatus = 'pending' | 'in_progress' | 'completed';
export type WorkPriority = 'low' | 'medium' | 'high';

export interface WorkTitle {
  id: string;
  name: string;
  description: string;
  accent: TitleAccent;
  createdByEmail: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  titleId: string;
  workName: string;
  details: string;
  status: WorkStatus;
  priority: WorkPriority;
  assignedToEmail: string | null;
  dueDate: string | null;
  startAt: string | null;
  dueAt: string | null;
  completedAt: string | null;
  autoComplete: boolean;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface HomeWorkspaceState {
  titles: WorkTitle[];
  items: WorkItem[];
}

export interface WorkSummary {
  totalTitles: number;
  totalWorks: number;
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
  timedCount: number;
  overdueCount: number;
  onTimeCompletedCount: number;
}

export type TimingStateKind =
  | 'none'
  | 'scheduled'
  | 'overdue'
  | 'completed_on_time'
  | 'completed_late'
  | 'completed';

export interface EvaluatedTiming {
  kind: TimingStateKind;
  label: string;
  targetMs: number | null;
}

export function formatShortDuration(diffMs: number): string {
  const absMins = Math.max(1, Math.round(Math.abs(diffMs) / 60000));
  if (absMins < 60) {
    return `${absMins}m`;
  }
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getEffectiveDueTimestamp(item: Pick<WorkItem, 'dueAt' | 'dueDate'>): number | null {
  if (item.dueAt) {
    const ms = new Date(item.dueAt).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  if (item.dueDate) {
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)
      ? `${item.dueDate}T23:59:59`
      : item.dueDate;
    const ms = new Date(normalized).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

/** Evaluates deadline countdown, overdue state, or on-time/late completion status. */
export function evaluateWorkTiming(
  item: Pick<WorkItem, 'status' | 'dueAt' | 'dueDate' | 'completedAt' | 'autoComplete'>,
  nowMs = Date.now(),
): EvaluatedTiming {
  const targetMs = getEffectiveDueTimestamp(item);
  if (item.status === 'completed') {
    if (targetMs === null) {
      return { kind: 'completed', label: 'Done', targetMs: null };
    }
    const completedMs = item.completedAt ? new Date(item.completedAt).getTime() : NaN;
    if (Number.isFinite(completedMs)) {
      if (completedMs <= targetMs + 60000) {
        return { kind: 'completed_on_time', label: 'On time', targetMs };
      }
      return {
        kind: 'completed_late',
        label: `Late ${formatShortDuration(completedMs - targetMs)}`,
        targetMs,
      };
    }
    return { kind: 'completed', label: 'Done', targetMs };
  }

  if (targetMs === null) {
    return { kind: 'none', label: '', targetMs: null };
  }

  const remainingMs = targetMs - nowMs;
  if (remainingMs >= 0) {
    const prefix = item.autoComplete ? 'Auto ' : '';
    return {
      kind: 'scheduled',
      label: `${prefix}${formatShortDuration(remainingMs)} left`,
      targetMs,
    };
  }

  return {
    kind: 'overdue',
    label: `Late ${formatShortDuration(-remainingMs)}`,
    targetMs,
  };
}

export function nextWorkStatus(status: WorkStatus): WorkStatus {
  if (status === 'pending') return 'in_progress';
  if (status === 'in_progress') return 'completed';
  return 'pending';
}

export function computeWorkSummary(
  workspace: HomeWorkspaceState,
  nowMs = Date.now(),
): WorkSummary {
  let pendingCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let timedCount = 0;
  let overdueCount = 0;
  let onTimeCompletedCount = 0;

  for (const item of workspace.items) {
    if (item.status === 'pending') pendingCount += 1;
    else if (item.status === 'in_progress') inProgressCount += 1;
    else completedCount += 1;

    const timing = evaluateWorkTiming(item, nowMs);
    if (timing.targetMs !== null) {
      timedCount += 1;
    }
    if (timing.kind === 'overdue') {
      overdueCount += 1;
    } else if (timing.kind === 'completed_on_time') {
      onTimeCompletedCount += 1;
    }
  }

  return {
    totalTitles: workspace.titles.length,
    totalWorks: workspace.items.length,
    pendingCount,
    inProgressCount,
    completedCount,
    timedCount,
    overdueCount,
    onTimeCompletedCount,
  };
}

export function getRecentWorkItems(workspace: HomeWorkspaceState, limit = 8): WorkItem[] {
  return [...workspace.items]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit);
}
