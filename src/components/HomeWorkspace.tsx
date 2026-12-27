import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  FolderPlus,
  Pencil,
  Plus,
  Timer,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  type TaskTrackerAuthState,
  USER_ROLE_LABELS,
  type UserAccount,
  canManageWorkspaceRole,
  isSuperAdmin,
} from '../core/authEngine';
import {
  type HomeWorkspaceState,
  type TimingStateKind,
  type TitleAccent,
  type WorkItem,
  type WorkPriority,
  type WorkStatus,
  type WorkTitle,
  computeWorkSummary,
  evaluateWorkTiming,
  getRecentWorkItems,
  nextWorkStatus,
} from '../core/workTypes';

interface HomeWorkspaceProps {
  currentUser: UserAccount;
  authState: TaskTrackerAuthState;
  workspace: HomeWorkspaceState;
  loadingWorkspace: boolean;
  onOpenActivity?: () => void;
  onCreateTitle: (input: { name: string; description?: string; accent?: TitleAccent }) => Promise<void>;
  onUpdateTitle: (
    titleId: string,
    patch: { name?: string; description?: string; accent?: TitleAccent },
  ) => Promise<void>;
  onDeleteTitle: (titleId: string) => Promise<void>;
  onCreateWork: (input: {
    titleId: string;
    workName: string;
    details?: string;
    status?: WorkStatus;
    priority?: WorkPriority;
    assignedToEmail?: string | null;
    dueDate?: string | null;
    startAt?: string | null;
    dueAt?: string | null;
    autoComplete?: boolean;
  }) => Promise<void>;
  onUpdateWork: (
    workId: string,
    patch: {
      workName?: string;
      details?: string;
      status?: WorkStatus;
      priority?: WorkPriority;
      assignedToEmail?: string | null;
      dueDate?: string | null;
      startAt?: string | null;
      dueAt?: string | null;
      autoComplete?: boolean;
    },
  ) => Promise<void>;
  onDeleteWork: (workId: string) => Promise<void>;
}

type RecentFilter = 'all' | 'active' | 'completed';

const ACCENT_STYLES: Record<
  TitleAccent,
  { dot: string; badge: string; border: string; label: string }
> = {
  cyan: {
    dot: 'bg-[#06F2FF]',
    badge: 'border-cyan-400/30 bg-cyan-400/10 text-[#22D3EE]',
    border: 'hover:border-cyan-400/40',
    label: 'Cyan',
  },
  indigo: {
    dot: 'bg-[#818CF8]',
    badge: 'border-indigo-400/30 bg-indigo-400/10 text-[#A5B4FC]',
    border: 'hover:border-indigo-400/40',
    label: 'Indigo',
  },
  emerald: {
    dot: 'bg-emerald-400',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    border: 'hover:border-emerald-400/40',
    label: 'Emerald',
  },
  amber: {
    dot: 'bg-amber-400',
    badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    border: 'hover:border-amber-400/40',
    label: 'Amber',
  },
};

const STATUS_META: Record<
  WorkStatus,
  { label: string; pill: string; Icon: typeof Circle }
> = {
  pending: {
    label: 'Pending',
    pill: 'border-[#2A3040] bg-[#12151E] text-[#9CA3B2]',
    Icon: Circle,
  },
  in_progress: {
    label: 'Active',
    pill: 'border-cyan-400/35 bg-cyan-400/10 text-[#22D3EE]',
    Icon: Clock,
  },
  completed: {
    label: 'Done',
    pill: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
    Icon: CheckCircle2,
  },
};

const PRIORITY_META: Record<WorkPriority, { label: string; dot: string; text: string }> = {
  low: { label: 'Low', dot: 'bg-[#6F7687]', text: 'text-[#8E95A5]' },
  medium: { label: 'Medium', dot: 'bg-amber-400', text: 'text-amber-300' },
  high: { label: 'High', dot: 'bg-rose-400', text: 'text-rose-300' },
};

const TIMING_TEXT_TONE: Record<TimingStateKind, string> = {
  none: 'text-[#6F7687]',
  scheduled: 'text-[#22D3EE]',
  overdue: 'text-rose-300',
  completed_on_time: 'text-emerald-300',
  completed_late: 'text-amber-300',
  completed: 'text-[#8E95A5]',
};

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocalValue(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function formatReadableTimestamp(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HomeWorkspace({
  currentUser,
  authState,
  workspace,
  loadingWorkspace,
  onOpenActivity,
  onCreateTitle,
  onUpdateTitle,
  onDeleteTitle,
  onCreateWork,
  onUpdateWork,
  onDeleteWork,
}: HomeWorkspaceProps) {
  const [recentFilter, setRecentFilter] = useState<RecentFilter>('all');
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Title modal state
  const [titleModalMode, setTitleModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingTitle, setEditingTitle] = useState<WorkTitle | null>(null);
  const [titleName, setTitleName] = useState('');
  const [titleDesc, setTitleDesc] = useState('');
  const [titleAccent, setTitleAccent] = useState<TitleAccent>('cyan');
  const [savingTitle, setSavingTitle] = useState(false);

  // Work modal state
  const [workModalMode, setWorkModalMode] = useState<'create' | 'edit' | null>(null);
  const [targetTitleId, setTargetTitleId] = useState<string>('');
  const [editingWork, setEditingWork] = useState<WorkItem | null>(null);
  const [workName, setWorkName] = useState('');
  const [workDetails, setWorkDetails] = useState('');
  const [workStatus, setWorkStatus] = useState<WorkStatus>('pending');
  const [workPriority, setWorkPriority] = useState<WorkPriority>('medium');
  const [workAssignee, setWorkAssignee] = useState<string>('');
  const [workDueLocal, setWorkDueLocal] = useState<string>('');
  const [workAutoComplete, setWorkAutoComplete] = useState(false);
  const [savingWork, setSavingWork] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const summary = useMemo(() => computeWorkSummary(workspace, nowMs), [workspace, nowMs]);

  const titleById = useMemo(() => {
    const map: Record<string, WorkTitle> = {};
    for (const t of workspace.titles) {
      map[t.id] = t;
    }
    return map;
  }, [workspace.titles]);

  const staffOptions = useMemo(
    () =>
      Object.values(authState.allowlist).map((entry) => {
        const fullName = authState.accounts[entry.emailNormalized]?.fullName;
        const roleLabel = isSuperAdmin(authState, entry.emailNormalized)
          ? USER_ROLE_LABELS.super_admin
          : USER_ROLE_LABELS[entry.role];
        return {
          email: entry.emailNormalized,
          label: fullName
            ? `${fullName} · ${roleLabel}`
            : `${entry.emailDisplay} · ${roleLabel}`,
        };
      }),
    [authState],
  );

  const recentItems = useMemo(() => {
    const allRecent = getRecentWorkItems(workspace, 12);
    if (recentFilter === 'active') {
      return allRecent.filter((w) => w.status !== 'completed');
    }
    if (recentFilter === 'completed') {
      return allRecent.filter((w) => w.status === 'completed');
    }
    return allRecent;
  }, [workspace, recentFilter]);

  const completionPct =
    summary.totalWorks > 0 ? Math.round((summary.completedCount / summary.totalWorks) * 100) : 0;

  const openCreateTitle = () => {
    setActionError(null);
    setEditingTitle(null);
    setTitleName('');
    setTitleDesc('');
    setTitleAccent('cyan');
    setTitleModalMode('create');
  };

  const openEditTitle = (title: WorkTitle) => {
    setActionError(null);
    setEditingTitle(title);
    setTitleName(title.name);
    setTitleDesc(title.description);
    setTitleAccent(title.accent);
    setTitleModalMode('edit');
  };

  const openCreateWork = (titleId: string) => {
    setActionError(null);
    setEditingWork(null);
    setTargetTitleId(titleId);
    setWorkName('');
    setWorkDetails('');
    setWorkStatus('pending');
    setWorkPriority('medium');
    setWorkAssignee('');
    setWorkDueLocal('');
    setWorkAutoComplete(false);
    setWorkModalMode('create');
  };

  const openEditWork = (item: WorkItem) => {
    setActionError(null);
    setEditingWork(item);
    setTargetTitleId(item.titleId);
    setWorkName(item.workName);
    setWorkDetails(item.details);
    setWorkStatus(item.status);
    setWorkPriority(item.priority);
    setWorkAssignee(item.assignedToEmail ?? '');
    setWorkDueLocal(
      toDateTimeLocalValue(item.dueAt) ||
        (item.dueDate ? `${item.dueDate}T18:00` : ''),
    );
    setWorkAutoComplete(Boolean(item.autoComplete));
    setWorkModalMode('edit');
  };

  const applyTimingMinutes = (minutes: number) => {
    const target = new Date(Date.now() + minutes * 60000);
    setWorkDueLocal(toDateTimeLocalValue(target.toISOString()));
  };

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setSavingTitle(true);
    try {
      if (titleModalMode === 'create') {
        await onCreateTitle({ name: titleName, description: titleDesc, accent: titleAccent });
      } else if (titleModalMode === 'edit' && editingTitle) {
        await onUpdateTitle(editingTitle.id, {
          name: titleName,
          description: titleDesc,
          accent: titleAccent,
        });
      }
      setTitleModalMode(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save title.');
    } finally {
      setSavingTitle(false);
    }
  };

  const handleSaveWork = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setSavingWork(true);
    const dueAtIso = fromDateTimeLocalValue(workDueLocal);
    const dueDate = workDueLocal ? workDueLocal.slice(0, 10) : null;
    try {
      if (workModalMode === 'create') {
        await onCreateWork({
          titleId: targetTitleId,
          workName,
          details: workDetails,
          status: workStatus,
          priority: workPriority,
          assignedToEmail: workAssignee || null,
          dueDate,
          dueAt: dueAtIso,
          autoComplete: Boolean(workAutoComplete && dueAtIso),
        });
      } else if (workModalMode === 'edit' && editingWork) {
        await onUpdateWork(editingWork.id, {
          workName,
          details: workDetails,
          status: workStatus,
          priority: workPriority,
          assignedToEmail: workAssignee || null,
          dueDate,
          dueAt: dueAtIso,
          autoComplete: Boolean(workAutoComplete && dueAtIso),
        });
      }
      setWorkModalMode(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save work.');
    } finally {
      setSavingWork(false);
    }
  };

  const handleCycleStatus = async (item: WorkItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setActionError(null);
    try {
      await onUpdateWork(item.id, { status: nextWorkStatus(item.status) });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update work status.');
    }
  };

  const handleRemoveTitle = async (title: WorkTitle) => {
    setActionError(null);
    try {
      await onDeleteTitle(title.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete title.');
    }
  };

  const handleRemoveWork = async (workId: string) => {
    setActionError(null);
    try {
      await onDeleteWork(workId);
      setWorkModalMode(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete work item.');
    }
  };

  const canDeleteTitle = (title: WorkTitle) =>
    canManageWorkspaceRole(currentUser.role) || title.createdByEmail === currentUser.emailNormalized;

  const canDeleteWork = (item: WorkItem) =>
    canManageWorkspaceRole(currentUser.role) || item.createdByEmail === currentUser.emailNormalized;

  const renderTimingBadge = (item: WorkItem) => {
    const timing = evaluateWorkTiming(item, nowMs);
    if (!timing.label || timing.kind === 'none') return null;
    if (item.status === 'completed' && timing.kind === 'completed') return null;
    const Icon =
      timing.kind === 'overdue'
        ? AlertTriangle
        : timing.kind === 'completed_on_time'
          ? CheckCircle2
          : Timer;
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-medium tabular-nums ${TIMING_TEXT_TONE[timing.kind]}`}
      >
        <Icon className="h-3 w-3 shrink-0" />
        <span>{timing.label}</span>
      </span>
    );
  };

  return (
    <>
      <div className="animate-tab-enter w-full min-w-0 space-y-5">
        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
          >
            {actionError}
          </div>
        )}

        {/* 1. RECENT WORK VIEW */}
        <section
          aria-label="Recent Work View"
          className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#1E2330] bg-gradient-to-b from-[#111522] via-[#0B0D14] to-[#08090D] p-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:p-5"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
              <h1 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                Recent Work View
              </h1>
              <span className="rounded-full border border-[#222631] bg-[#0B0D11] px-2 py-0.5 text-[10px] font-medium text-[#9CA3B2] tabular-nums">
                {completionPct}%
              </span>
              {onOpenActivity && (
                <button
                  type="button"
                  onClick={onOpenActivity}
                  aria-label="View activity log"
                  title="Activity & Timing"
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#222631] bg-[#0B0D11] text-[#22D3EE] transition hover:border-cyan-400/50"
                >
                  <Activity className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1A1F2B] bg-[#06070B] p-0.5 sm:inline-flex">
              {([
                ['all', 'All'],
                ['active', 'Active'],
                ['completed', 'Done'],
              ] as Array<[RecentFilter, string]>).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRecentFilter(tab)}
                  className={`h-7 rounded-lg px-2.5 text-[11px] font-medium transition sm:text-xs ${
                    recentFilter === tab
                      ? 'border border-[#2A3142] bg-[#151A26] text-white'
                      : 'text-[#7D8596] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Slim Progress + Status Counters */}
          <div className="mt-3 space-y-2">
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#161B26]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5B5BFF] via-[#2563EB] to-[#06F2FF] transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-[#8E95A5]">
              <span>
                Pending <strong className="text-white tabular-nums">{summary.pendingCount}</strong>
              </span>
              <span>
                Active <strong className="text-[#22D3EE] tabular-nums">{summary.inProgressCount}</strong>
              </span>
              <span>
                Done <strong className="text-emerald-300 tabular-nums">{summary.completedCount}</strong>
              </span>
              {summary.overdueCount > 0 && (
                <span>
                  Late <strong className="text-rose-300 tabular-nums">{summary.overdueCount}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Recent Work Cards */}
          <div className="mt-3.5">
            {loadingWorkspace ? (
              <div className="rounded-xl border border-[#1B202C] bg-black/40 py-6 text-center text-xs text-[#8E95A5]">
                Loading works...
              </div>
            ) : recentItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#242A38] bg-black/35 px-4 py-5 text-center">
                <p className="text-xs text-[#8E95A5]">
                  {workspace.titles.length === 0
                    ? 'Tap + below to create your first Title.'
                    : 'No works match this filter.'}
                </p>
                {workspace.titles.length === 0 && (
                  <button
                    type="button"
                    onClick={openCreateTitle}
                    className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-black transition hover:bg-neutral-200"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Create Title</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="no-scrollbar flex w-full min-w-0 gap-2.5 overflow-x-auto pb-1 snap-x sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:overflow-visible sm:pb-0">
                {recentItems.map((item) => {
                  const parentTitle = titleById[item.titleId];
                  const accent = ACCENT_STYLES[parentTitle?.accent ?? 'cyan'];
                  const statusMeta = STATUS_META[item.status];
                  const StatusIcon = statusMeta.Icon;
                  const priorityMeta = PRIORITY_META[item.priority];

                  return (
                    <div
                      key={item.id}
                      onClick={() => openEditWork(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditWork(item);
                        }
                      }}
                      className={`flex min-w-[228px] max-w-full snap-start flex-col justify-between rounded-xl border border-[#1E2330] bg-[#0A0C12] p-3 text-left transition cursor-pointer ${accent.border} hover:bg-[#10141F] sm:min-w-0`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex max-w-[130px] items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-[10px] font-medium ${accent.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`} />
                            <span className="truncate">{parentTitle?.name ?? 'Title'}</span>
                          </span>

                          <button
                            type="button"
                            onClick={(e) => void handleCycleStatus(item, e)}
                            title="Tap to change status"
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition hover:opacity-90 ${statusMeta.pill}`}
                          >
                            <StatusIcon className="h-3 w-3" />
                            <span>{statusMeta.label}</span>
                          </button>
                        </div>

                        <h3 className="mt-2 truncate text-[13px] font-semibold text-white">
                          {item.workName}
                        </h3>
                        {item.details && (
                          <p className="mt-0.5 truncate text-[11px] text-[#7D8596]">{item.details}</p>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#161A24] pt-2 text-[10px]">
                        <div className="flex items-center gap-2.5">
                          <span className={`inline-flex items-center gap-1 font-medium ${priorityMeta.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dot}`} />
                            {priorityMeta.label}
                          </span>
                          {item.assignedToEmail && (
                            <span className="inline-flex max-w-[110px] items-center gap-1 truncate text-[#8E95A5]">
                              <UserIcon className="h-3 w-3 shrink-0 text-[#6F7687]" />
                              <span className="truncate">
                                {authState.accounts[item.assignedToEmail]?.fullName ??
                                  item.assignedToEmail}
                              </span>
                            </span>
                          )}
                        </div>
                        {renderTimingBadge(item)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 2. DYNAMIC TITLE SECTIONS */}
        <div className="w-full min-w-0 space-y-4">
          {workspace.titles.map((title) => {
            const accent = ACCENT_STYLES[title.accent];
            const works = workspace.items.filter((w) => w.titleId === title.id);

            return (
              <section key={title.id} aria-label={title.name} className="w-full min-w-0 space-y-2.5">
                {/* Compact Title Header */}
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${accent.dot}`} />
                    <h2 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                      {title.name}
                    </h2>
                    <span className="shrink-0 rounded-full border border-[#222631] bg-[#0B0D11] px-2 py-0.5 text-[10px] font-medium text-[#8E95A5] tabular-nums">
                      {works.length}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditTitle(title)}
                      aria-label={`Edit title ${title.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {canDeleteTitle(title) && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveTitle(title)}
                        aria-label={`Delete title ${title.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-red-500/40 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact Small-Icon + Tile + Work Cards */}
                <div className="no-scrollbar flex w-full min-w-0 gap-2.5 overflow-x-auto pb-1 snap-x sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:overflow-visible sm:pb-0">
                  <button
                    type="button"
                    onClick={() => openCreateWork(title.id)}
                    aria-label={`Create work in ${title.name}`}
                    className="group flex min-h-[92px] min-w-[74px] max-w-full snap-start flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#2C3344] bg-[#080A0F] p-2.5 text-center transition hover:border-[#22D3EE]/60 hover:bg-[#0D121D] active:scale-[0.985] sm:min-w-0"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#262C3B] bg-[#111520] text-white transition group-hover:border-[#22D3EE]/50 group-hover:text-[#22D3EE]">
                      <Plus className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-[11px] font-medium text-[#9CA3B2] group-hover:text-white">
                      Add
                    </span>
                  </button>

                  {works.map((item) => {
                    const statusMeta = STATUS_META[item.status];
                    const StatusIcon = statusMeta.Icon;
                    const priorityMeta = PRIORITY_META[item.priority];

                    return (
                      <div
                        key={item.id}
                        onClick={() => openEditWork(item)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditWork(item);
                          }
                        }}
                        className={`flex min-h-[92px] min-w-[188px] max-w-full snap-start flex-col justify-between rounded-xl border border-[#1B1E27] bg-[#0A0C10] p-3 text-left transition cursor-pointer ${accent.border} hover:bg-[#10141E] sm:min-w-0`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1 text-[10px] font-medium ${priorityMeta.text}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dot}`} />
                              {priorityMeta.label}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => void handleCycleStatus(item, e)}
                              title="Tap to cycle status"
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusMeta.pill}`}
                            >
                              <StatusIcon className="h-3 w-3" />
                              <span>{statusMeta.label}</span>
                            </button>
                          </div>

                          <h3 className="mt-1.5 truncate text-[13px] font-medium text-white">
                            {item.workName}
                          </h3>
                          {item.details && (
                            <p className="mt-0.5 truncate text-[11px] text-[#7D8596]">
                              {item.details}
                            </p>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[#8E95A5]">
                          {item.assignedToEmail ? (
                            <span className="inline-flex min-w-0 items-center gap-1 truncate">
                              <UserIcon className="h-3 w-3 shrink-0 text-[#6F7687]" />
                              <span className="truncate">
                                {authState.accounts[item.assignedToEmail]?.fullName ??
                                  item.assignedToEmail}
                              </span>
                            </span>
                          ) : (
                            <span />
                          )}
                          {renderTimingBadge(item)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* 3. COMPACT CIRCULAR FLOATING + TITLE BUTTON */}
      <button
        type="button"
        onClick={openCreateTitle}
        aria-label="Create new Title"
        title="Create Title"
        className="fixed bottom-24 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-tr from-[#1B2A4A] via-[#131C33] to-[#0E172E] text-white shadow-[0_10px_28px_rgba(0,0,0,0.85),0_0_24px_rgba(6,242,255,0.28)] transition hover:scale-105 active:scale-95 lg:right-8"
      >
        <Plus className="h-4.5 w-4.5 text-[#22D3EE]" strokeWidth={2.5} />
      </button>

      {/* TITLE CREATE / EDIT MODAL */}
      {titleModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="title-modal-heading"
        >
          <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="title-modal-heading" className="text-lg font-semibold text-white">
                  {titleModalMode === 'create' ? 'Create Title' : 'Edit Title'}
                </h2>
                <p className="mt-1 text-xs text-[#8E95A5]">
                  Group related works under a clean Title section.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTitleModalMode(null)}
                aria-label="Close title dialog"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTitle} className="mt-5 space-y-4">
              <div>
                <label htmlFor="work-title-name" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Title name
                </label>
                <input
                  id="work-title-name"
                  name="titleName"
                  type="text"
                  value={titleName}
                  onChange={(e) => setTitleName(e.target.value)}
                  placeholder="e.g. Site Operations"
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="work-title-desc" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Description (optional)
                </label>
                <input
                  id="work-title-desc"
                  name="titleDescription"
                  type="text"
                  value={titleDesc}
                  onChange={(e) => setTitleDesc(e.target.value)}
                  placeholder="Short scope note"
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-[#9CA3B2]">Accent color</span>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(ACCENT_STYLES) as TitleAccent[]).map((key) => {
                    const st = ACCENT_STYLES[key];
                    const selected = titleAccent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTitleAccent(key)}
                        className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition ${
                          selected
                            ? 'border-white/60 bg-[#161A25] text-white'
                            : 'border-[#1E222B] bg-[#07080B] text-[#8E95A5] hover:text-white'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setTitleModalMode(null)}
                  className="h-11 flex-1 rounded-full border border-[#222631] text-sm font-medium text-white transition hover:bg-[#13161E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTitle}
                  className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  {savingTitle ? 'Saving...' : titleModalMode === 'create' ? 'Create Title' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WORK CREATE / EDIT MODAL WITH TIMING SET */}
      {workModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-modal-heading"
        >
          <div className="animate-sheet-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="work-modal-heading" className="text-lg font-semibold text-white">
                  {workModalMode === 'create' ? 'Add Work' : 'Work & Timing'}
                </h2>
                <p className="mt-1 text-xs text-[#8E95A5]">
                  Title: <strong className="text-white">{titleById[targetTitleId]?.name ?? ''}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkModalMode(null)}
                aria-label="Close work dialog"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWork} className="mt-5 space-y-3.5">
              <div>
                <label htmlFor="work-item-name" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Work title
                </label>
                <input
                  id="work-item-name"
                  name="workName"
                  type="text"
                  value={workName}
                  onChange={(e) => setWorkName(e.target.value)}
                  placeholder="e.g. Inspect north generator"
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="work-item-details" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Notes (optional)
                </label>
                <textarea
                  id="work-item-details"
                  name="workDetails"
                  rows={2}
                  value={workDetails}
                  onChange={(e) => setWorkDetails(e.target.value)}
                  placeholder="Short deliverable or checklist..."
                  className="w-full rounded-xl border border-[#1E222B] bg-[#07080B] p-3 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="work-item-status" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                    Status
                  </label>
                  <select
                    id="work-item-status"
                    name="workStatus"
                    value={workStatus}
                    onChange={(e) => setWorkStatus(e.target.value as WorkStatus)}
                    className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">Active</option>
                    <option value="completed">Done</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="work-item-priority" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                    Priority
                  </label>
                  <select
                    id="work-item-priority"
                    name="workPriority"
                    value={workPriority}
                    onChange={(e) => setWorkPriority(e.target.value as WorkPriority)}
                    className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="work-item-assignee" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Assign staff (optional)
                </label>
                <select
                  id="work-item-assignee"
                  name="workAssignee"
                  value={workAssignee}
                  onChange={(e) => setWorkAssignee(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                >
                  <option value="">None</option>
                  {staffOptions.map((opt) => (
                    <option key={opt.email} value={opt.email}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Timing Set + Auto-Completion */}
              <div className="space-y-2.5 rounded-xl border border-[#1C212E] bg-[#07090E] p-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="work-item-timing"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white"
                  >
                    <Timer className="h-3.5 w-3.5 text-[#22D3EE]" />
                    <span>Timing Set</span>
                  </label>
                  {workDueLocal && (
                    <button
                      type="button"
                      onClick={() => {
                        setWorkDueLocal('');
                        setWorkAutoComplete(false);
                      }}
                      className="text-[11px] text-[#8E95A5] hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <input
                  id="work-item-timing"
                  name="workTiming"
                  type="datetime-local"
                  value={workDueLocal}
                  onChange={(e) => setWorkDueLocal(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#1E222B] bg-[#0B0D12] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-xs"
                />

                <div className="flex flex-wrap gap-1.5">
                  {[
                    ['+30m', 30],
                    ['+1h', 60],
                    ['+3h', 180],
                    ['+1d', 1440],
                  ].map(([label, mins]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyTimingMinutes(Number(mins))}
                      className="h-7 rounded-lg border border-[#222631] bg-[#0D1018] px-2.5 text-[11px] font-medium text-[#D1D5DF] transition hover:border-cyan-400/50 hover:text-[#22D3EE]"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label
                  htmlFor="work-auto-complete"
                  className="flex cursor-pointer items-center gap-2.5 pt-0.5 text-xs text-[#D1D5DF]"
                >
                  <input
                    id="work-auto-complete"
                    name="workAutoComplete"
                    type="checkbox"
                    checked={workAutoComplete && Boolean(workDueLocal)}
                    disabled={!workDueLocal}
                    onChange={(e) => setWorkAutoComplete(e.target.checked)}
                    className="h-4 w-4 accent-[#22D3EE] disabled:opacity-40"
                  />
                  <span className={!workDueLocal ? 'text-[#6F7687]' : 'text-[#D1D5DF]'}>
                    Auto-complete when timing ends
                  </span>
                </label>

                {workModalMode === 'edit' && editingWork && (editingWork.startAt || editingWork.completedAt) && (
                  <div className="border-t border-[#171A24] pt-2 text-[10px] text-[#8E95A5]">
                    {editingWork.startAt && (
                      <span>Started {formatReadableTimestamp(editingWork.startAt)}</span>
                    )}
                    {editingWork.startAt && editingWork.completedAt && <span> · </span>}
                    {editingWork.completedAt && (
                      <span className="text-emerald-300">
                        Completed {formatReadableTimestamp(editingWork.completedAt)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                {workModalMode === 'edit' && editingWork && canDeleteWork(editingWork) && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveWork(editingWork.id)}
                    aria-label="Delete work item"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-200 transition hover:bg-red-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWorkModalMode(null)}
                  className="h-11 flex-1 rounded-full border border-[#222631] text-sm font-medium text-white transition hover:bg-[#13161E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWork}
                  className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  {savingWork ? 'Saving...' : workModalMode === 'create' ? 'Add Work' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
