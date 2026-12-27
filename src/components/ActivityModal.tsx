import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  FolderKanban,
  RefreshCw,
  Shield,
  UsersRound,
  X,
} from 'lucide-react';
import { type ActivityLogEntry, computeActivityStats } from '../core/activityTypes';
import { USER_ROLE_LABELS, normalizeUserRole } from '../core/authEngine';
import type { WorkSummary } from '../core/workTypes';

interface ActivityModalProps {
  isOpen: boolean;
  logs: ActivityLogEntry[];
  workSummary: WorkSummary;
  loading: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void> | void;
}

type ActivityFilter = 'all' | 'work' | 'team' | 'staff' | 'auth';

const CATEGORY_META: Record<
  ActivityLogEntry['category'],
  { label: string; badge: string; Icon: typeof Activity }
> = {
  work: {
    label: 'Work',
    badge: 'border-cyan-400/30 bg-cyan-400/10 text-[#22D3EE]',
    Icon: Clock,
  },
  title: {
    label: 'Title',
    badge: 'border-indigo-400/30 bg-indigo-400/10 text-[#A5B4FC]',
    Icon: FolderKanban,
  },
  team: {
    label: 'Team',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    Icon: UsersRound,
  },
  staff: {
    label: 'Staff',
    badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    Icon: Shield,
  },
  auth: {
    label: 'Auth',
    badge: 'border-[#2E3446] bg-[#141722] text-[#D1D5DF]',
    Icon: CheckCircle2,
  },
};

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ActivityModal({
  isOpen,
  logs,
  workSummary,
  loading,
  onClose,
  onRefresh,
}: ActivityModalProps) {
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const stats = useMemo(() => computeActivityStats(logs), [logs]);

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    if (filter === 'work') return logs.filter((l) => l.category === 'work' || l.category === 'title');
    return logs.filter((l) => l.category === filter);
  }, [logs, filter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-heading"
    >
      <div className="animate-sheet-up flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#22D3EE]" />
              <h2 id="activity-modal-heading" className="text-base font-semibold text-white sm:text-lg">
                Database Activity &amp; Timing
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Synced from PostgreSQL across timed completions, teams, staffs, and sign-ins.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              aria-label="Refresh activity logs"
              title="Refresh activity"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#07080B] text-[#9CA3B2] transition hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close activity log"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#07080B] text-[#9CA3B2] transition hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Timing & DB Metrics */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#1B1E27] bg-[#07080C] px-3 py-2">
            <div className="text-[10px] text-[#8E95A5]">Timed Works</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">
              {workSummary.timedCount}
            </div>
          </div>
          <div className="rounded-xl border border-[#1B1E27] bg-[#07080C] px-3 py-2">
            <div className="text-[10px] text-[#8E95A5]">On-Time Done</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-300">
              {workSummary.onTimeCompletedCount}
            </div>
          </div>
          <div className="rounded-xl border border-[#1B1E27] bg-[#07080C] px-3 py-2">
            <div className="text-[10px] text-[#8E95A5]">Auto-Completed</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#22D3EE]">
              {stats.autoCompletedEvents}
            </div>
          </div>
          <div className="rounded-xl border border-[#1B1E27] bg-[#07080C] px-3 py-2">
            <div className="text-[10px] text-[#8E95A5]">Overdue Active</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-rose-300">
              {workSummary.overdueCount}
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="mt-3 flex flex-wrap gap-1 rounded-xl border border-[#1A1F2B] bg-[#06070B] p-1">
          {([
            ['all', 'All'],
            ['work', 'Work & Timing'],
            ['team', 'Teams'],
            ['staff', 'Staffs'],
            ['auth', 'Auth'],
          ] as Array<[ActivityFilter, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`h-7 flex-1 rounded-lg px-2 text-[11px] font-medium whitespace-nowrap transition sm:text-xs ${
                filter === key
                  ? 'border border-[#2A3142] bg-[#151A26] text-white'
                  : 'text-[#7D8596] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Activity Feed */}
        <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {loading && filteredLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8E95A5]">Loading database logs...</div>
          ) : filteredLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#242A38] py-8 text-center text-xs text-[#6F7687]">
              No database events recorded for this filter yet.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const meta = CATEGORY_META[log.category] ?? CATEGORY_META.work;
              const CatIcon = meta.Icon;
              const normalizedRole = normalizeUserRole(log.actorRole);
              const actorRoleLabel = normalizedRole ? USER_ROLE_LABELS[normalizedRole] : log.actorRole;

              return (
                <div
                  key={log.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#1A1E29] bg-[#07090E] px-3 py-2.5"
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.badge}`}
                  >
                    <CatIcon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-white">
                        {log.actorName || log.actorEmail}{' '}
                        <span className="text-[#6F7687]">· {actorRoleLabel}</span>
                      </span>
                      <span className="text-[10px] text-[#6F7687] tabular-nums">
                        {formatEventTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#D1D5DF]">{log.summary}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
