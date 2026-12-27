import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FolderPlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { TaskTrackerAuthState, UserAccount } from '../core/authEngine';
import {
  type HomeWorkspaceState,
  type TitleAccent,
  type WorkItem,
  type WorkPriority,
  type WorkStatus,
  type WorkTitle,
  computeWorkSummary,
  getRecentWorkItems,
  nextWorkStatus,
} from '../core/workTypes';

interface HomeWorkspaceProps {
  currentUser: UserAccount;
  authState: TaskTrackerAuthState;
  workspace: HomeWorkspaceState;
  loadingWorkspace: boolean;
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
    label: 'In Progress',
    pill: 'border-cyan-400/35 bg-cyan-400/10 text-[#22D3EE]',
    Icon: Clock,
  },
  completed: {
    label: 'Completed',
    pill: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
    Icon: CheckCircle2,
  },
};

const PRIORITY_META: Record<WorkPriority, { label: string; dot: string; text: string }> = {
  low: { label: 'Low', dot: 'bg-[#6F7687]', text: 'text-[#8E95A5]' },
  medium: { label: 'Medium', dot: 'bg-amber-400', text: 'text-amber-300' },
  high: { label: 'High', dot: 'bg-rose-400', text: 'text-rose-300' },
};

export function HomeWorkspace({
  currentUser,
  authState,
  workspace,
  loadingWorkspace,
  onCreateTitle,
  onUpdateTitle,
  onDeleteTitle,
  onCreateWork,
  onUpdateWork,
  onDeleteWork,
}: HomeWorkspaceProps) {
  const [recentFilter, setRecentFilter] = useState<RecentFilter>('all');
  const [actionError, setActionError] = useState<string | null>(null);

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
  const [workDueDate, setWorkDueDate] = useState<string>('');
  const [savingWork, setSavingWork] = useState(false);

  const summary = useMemo(() => computeWorkSummary(workspace), [workspace]);

  const titleById = useMemo(() => {
    const map: Record<string, WorkTitle> = {};
    for (const t of workspace.titles) {
      map[t.id] = t;
    }
    return map;
  }, [workspace.titles]);

  const staffOptions = useMemo(
    () =>
      Object.values(authState.allowlist).map((entry) => ({
        email: entry.emailNormalized,
        label: authState.accounts[entry.emailNormalized]?.fullName
          ? `${authState.accounts[entry.emailNormalized].fullName} (${entry.emailDisplay})`
          : entry.emailDisplay,
      })),
    [authState.allowlist, authState.accounts],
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
    setWorkDueDate('');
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
    setWorkDueDate(item.dueDate ?? '');
    setWorkModalMode('edit');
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
    try {
      if (workModalMode === 'create') {
        await onCreateWork({
          titleId: targetTitleId,
          workName,
          details: workDetails,
          status: workStatus,
          priority: workPriority,
          assignedToEmail: workAssignee || null,
          dueDate: workDueDate || null,
        });
      } else if (workModalMode === 'edit' && editingWork) {
        await onUpdateWork(editingWork.id, {
          workName,
          details: workDetails,
          status: workStatus,
          priority: workPriority,
          assignedToEmail: workAssignee || null,
          dueDate: workDueDate || null,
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
    currentUser.role !== 'employee' || title.createdByEmail === currentUser.emailNormalized;

  const canDeleteWork = (item: WorkItem) =>
    currentUser.role !== 'employee' || item.createdByEmail === currentUser.emailNormalized;

  return (
    <>
      <div className="animate-tab-enter w-full min-w-0 space-y-6">
        {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
        >
          {actionError}
        </div>
      )}

      {/* 1. RECENT WORK VIEW (Top Showcase Card from Sketch) */}
      <section
        aria-label="Recent Work View"
        className="w-full min-w-0 overflow-hidden rounded-3xl border border-[#1E2330] bg-gradient-to-b from-[#111522] via-[#0B0D14] to-[#08090D] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:p-6"
      >
        <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#22D3EE]" />
              <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Recent Work View
              </h1>
            </div>
            <p className="mt-1 text-xs text-[#8E95A5]">
              {summary.totalWorks} works across {summary.totalTitles} titles · {completionPct}% completed
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1A1F2B] bg-[#06070B] p-1 sm:flex">
            {(['all', 'active', 'completed'] as RecentFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRecentFilter(tab)}
                className={`h-8 rounded-lg px-2.5 text-[11px] font-medium capitalize transition sm:px-3 sm:text-xs ${
                  recentFilter === tab
                    ? 'border border-[#2A3142] bg-[#151A26] text-white'
                    : 'text-[#7D8596] hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Progress Bar + Mini Stats */}
        <div className="mt-4 space-y-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161B26]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#5B5BFF] via-[#2563EB] to-[#06F2FF] transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8E95A5]">
            <span>
              Pending: <strong className="text-white tabular-nums">{summary.pendingCount}</strong>
            </span>
            <span>
              In Progress:{' '}
              <strong className="text-[#22D3EE] tabular-nums">{summary.inProgressCount}</strong>
            </span>
            <span>
              Completed:{' '}
              <strong className="text-emerald-300 tabular-nums">{summary.completedCount}</strong>
            </span>
          </div>
        </div>

        {/* Recent Works Carousel (Mobile) / Grid (PC) */}
        <div className="mt-4">
          {loadingWorkspace ? (
            <div className="rounded-2xl border border-[#1B202C] bg-black/40 py-8 text-center text-xs text-[#8E95A5]">
              Loading recent works...
            </div>
          ) : recentItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#242A38] bg-black/35 px-4 py-7 text-center">
              <p className="text-xs text-[#8E95A5]">
                {workspace.titles.length === 0
                  ? 'No titles created yet. Tap the + button below to add your first Title.'
                  : 'No recent works match this filter. Tap + inside any Title below to create work.'}
              </p>
              {workspace.titles.length > 0 ? (
                <button
                  type="button"
                  onClick={() => openCreateWork(workspace.titles[0].id)}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Work</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateTitle}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Create First Title</span>
                </button>
              )}
            </div>
          ) : (
            <div className="no-scrollbar flex w-full min-w-0 gap-3 overflow-x-auto pb-1 snap-x sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:overflow-visible sm:pb-0">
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
                    className={`min-w-[248px] max-w-full snap-start rounded-2xl border border-[#1E2330] bg-[#0A0C12] p-3.5 text-left transition cursor-pointer ${accent.border} hover:bg-[#10141F] sm:min-w-0`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex max-w-[140px] items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-[10px] font-medium ${accent.badge}`}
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

                    <h3 className="mt-2.5 truncate text-sm font-semibold text-white">
                      {item.workName}
                    </h3>
                    {item.details ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#8E95A5]">
                        {item.details}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-[#5A6070]">Tap to add details or assign staff</p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#161A24] pt-2.5 text-[11px]">
                      <span className={`inline-flex items-center gap-1 font-medium ${priorityMeta.text}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dot}`} />
                        {priorityMeta.label}
                      </span>
                      {item.dueDate && (
                        <span className="inline-flex items-center gap-1 text-[#8E95A5]">
                          <Calendar className="h-3 w-3" />
                          {item.dueDate}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 2. DYNAMIC TITLE SECTIONS (Title 1, Title 2, Title 3... each with + Work Create Option) */}
      <div className="w-full min-w-0 space-y-5">
        {workspace.titles.map((title) => {
          const accent = ACCENT_STYLES[title.accent];
          const works = workspace.items.filter((w) => w.titleId === title.id);

          return (
            <section key={title.id} aria-label={title.name} className="w-full min-w-0 space-y-3">
              {/* Title Header */}
              <div className="flex min-w-0 items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent.dot}`} />
                    <h2 className="truncate text-base font-semibold tracking-tight text-white">
                      {title.name}
                    </h2>
                    <span className="shrink-0 rounded-full border border-[#222631] bg-[#0B0D11] px-2 py-0.5 text-[11px] font-medium text-[#8E95A5] tabular-nums">
                      {works.length}
                    </span>
                  </div>
                  {title.description && (
                    <p className="mt-0.5 truncate pl-4.5 text-xs text-[#6F7687]">
                      {title.description}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditTitle(title)}
                    aria-label={`Edit title ${title.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {canDeleteTitle(title) && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveTitle(title)}
                      aria-label={`Delete title ${title.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* + Work Create Option + Works under this Title */}
              <div className="no-scrollbar flex w-full min-w-0 gap-3 overflow-x-auto pb-1 snap-x sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:overflow-visible sm:pb-0">
                {/* First tile: + Title work create option (directly from user's sketch) */}
                <button
                  type="button"
                  onClick={() => openCreateWork(title.id)}
                  aria-label={`Create work in ${title.name}`}
                  className="group flex min-h-[122px] min-w-[138px] max-w-full snap-start flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#2C3344] bg-[#080A0F] p-4 text-center transition hover:border-[#22D3EE]/60 hover:bg-[#0D121D] active:scale-[0.985] sm:min-w-0"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#262C3B] bg-[#111520] text-white transition group-hover:border-[#22D3EE]/50 group-hover:text-[#22D3EE]">
                    <Plus className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-[#9CA3B2] group-hover:text-white">
                    Add work
                  </span>
                </button>

                {/* Work Cards inside this Title */}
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
                      className={`flex min-h-[122px] min-w-[200px] max-w-full snap-start flex-col justify-between rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition cursor-pointer ${accent.border} hover:bg-[#10141E] sm:min-w-0`}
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

                        <h3 className="mt-2 truncate text-sm font-medium text-white">
                          {item.workName}
                        </h3>
                        {item.details && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#7D8596]">
                            {item.details}
                          </p>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#8E95A5]">
                        <span className="inline-flex min-w-0 items-center gap-1 truncate">
                          <UserIcon className="h-3 w-3 shrink-0 text-[#6F7687]" />
                          <span className="truncate">
                            {item.assignedToEmail
                              ? authState.accounts[item.assignedToEmail]?.fullName ??
                                item.assignedToEmail
                              : 'Unassigned'}
                          </span>
                        </span>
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

      {/* 3. FLOATING + TITLE CREATE OPTION (Bottom-right circular + button above Liquid Notch dock) */}
      <button
        type="button"
        onClick={openCreateTitle}
        aria-label="Create new Title"
        title="Create Title"
        className="fixed bottom-24 right-4 z-30 flex h-12 w-12 items-center justify-center gap-2 rounded-full border border-cyan-300/40 bg-gradient-to-tr from-[#1B2A4A] via-[#131C33] to-[#0E172E] text-white shadow-[0_10px_28px_rgba(0,0,0,0.85),0_0_24px_rgba(6,242,255,0.28)] transition hover:scale-105 active:scale-95 lg:right-8 lg:w-auto lg:px-4"
      >
        <Plus className="h-5 w-5 text-[#22D3EE]" strokeWidth={2.4} />
        <span className="hidden text-xs font-semibold text-white lg:inline">New Title</span>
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
                  Group related works and tasks under a dedicated Title section.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTitleModalMode(null)}
                aria-label="Close title dialog"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:text-white"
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
                  placeholder="What belongs in this Title?"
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
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition ${
                          selected
                            ? 'border-white/60 bg-[#161A25] text-white'
                            : 'border-[#1E222B] bg-[#07080B] text-[#8E95A5] hover:text-white'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${st.dot}`} />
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
                  {savingTitle ? 'Saving...' : titleModalMode === 'create' ? 'Create Title' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WORK CREATE / EDIT MODAL */}
      {workModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-modal-heading"
        >
          <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="work-modal-heading" className="text-lg font-semibold text-white">
                  {workModalMode === 'create' ? 'Add Work' : 'Work Details'}
                </h2>
                <p className="mt-1 text-xs text-[#8E95A5]">
                  Title: <strong className="text-white">{titleById[targetTitleId]?.name ?? ''}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkModalMode(null)}
                aria-label="Close work dialog"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:text-white"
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
                  Notes / scope
                </label>
                <textarea
                  id="work-item-details"
                  name="workDetails"
                  rows={2}
                  value={workDetails}
                  onChange={(e) => setWorkDetails(e.target.value)}
                  placeholder="Key deliverable, materials, or checklist..."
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
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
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
                  <option value="">Unassigned</option>
                  {staffOptions.map((opt) => (
                    <option key={opt.email} value={opt.email}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="work-item-due" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Due date (optional)
                </label>
                <input
                  id="work-item-due"
                  name="workDueDate"
                  type="date"
                  value={workDueDate}
                  onChange={(e) => setWorkDueDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2">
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
