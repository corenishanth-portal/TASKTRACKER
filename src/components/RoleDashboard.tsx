import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Database,
  Home,
  LogOut,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import { ActivityModal } from './ActivityModal';
import { BrandMark } from './BrandMark';
import { HomeWorkspace } from './HomeWorkspace';
import { LiquidNotchNav, type LiquidNavItem } from './LiquidNotchNav';
import { TeamWorkspace } from './TeamWorkspace';
import type { ActivityLogEntry } from '../core/activityTypes';
import {
  StaffAllowlistEntry,
  TaskTrackerAuthState,
  USER_ROLE_LABELS,
  UserAccount,
  UserRole,
  isSuperAdmin,
  isTopAdminRole,
} from '../core/authEngine';
import type { WorkTeam } from '../core/teamTypes';
import { type HomeWorkspaceState, computeWorkSummary } from '../core/workTypes';
import {
  createTeamApi,
  createWorkItemApi,
  createWorkTitleApi,
  deleteTeamApi,
  deleteWorkItemApi,
  deleteWorkTitleApi,
  fetchActivityLogsApi,
  fetchTeamsApi,
  fetchWorkspaceApi,
  updateTeamApi,
  updateWorkItemApi,
  updateWorkTitleApi,
} from '../services/apiService';

interface RoleDashboardProps {
  currentUser: UserAccount;
  authState: TaskTrackerAuthState;
  onAuthorizeStaff: (input: {
    email: string;
    role: UserRole;
    department: string;
    isImportant: boolean;
  }) => Promise<void> | void;
  onUpdateStaff: (
    targetEmail: string,
    patch: { role?: UserRole; department?: string; isImportant?: boolean },
  ) => Promise<void> | void;
  onRemoveStaff: (targetEmail: string) => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
}

type AppTab = 'home' | 'staffs' | 'team' | 'profile';
type FilterTab = 'all' | UserRole | 'important';

const TAB_TITLES: Record<AppTab, string> = {
  home: 'Task Tracker',
  staffs: 'Staffs',
  team: 'Team',
  profile: 'Profile',
};

export function RoleDashboard({
  currentUser,
  authState,
  onAuthorizeStaff,
  onUpdateStaff,
  onRemoveStaff,
  onSignOut,
}: RoleDashboardProps) {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showInviteForm, setShowInviteForm] = useState(false);

  // Home workspace state (Recent Work View + Dynamic Titles)
  const [workspace, setWorkspace] = useState<HomeWorkspaceState>({ titles: [], items: [] });
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [teams, setTeams] = useState<WorkTeam[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Admin invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('employee');
  const [inviteDept, setInviteDept] = useState('Operations');
  const [inviteImportant, setInviteImportant] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const loadActivityLogs = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const [nextLogs, nextWorkspace] = await Promise.all([
        fetchActivityLogsApi({ limit: 80 }),
        fetchWorkspaceApi(),
      ]);
      setActivityLogs(nextLogs);
      setWorkspace(nextWorkspace);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to load activity log.');
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setLoadingTeams(true);
    setSyncError(null);
    try {
      const [workspaceResult, teamsResult, activityResult] = await Promise.allSettled([
        fetchWorkspaceApi(),
        fetchTeamsApi(),
        fetchActivityLogsApi({ limit: 60 }),
      ]);
      const errors: string[] = [];

      if (workspaceResult.status === 'fulfilled') {
        setWorkspace({
          titles: Array.isArray(workspaceResult.value.titles) ? workspaceResult.value.titles : [],
          items: Array.isArray(workspaceResult.value.items) ? workspaceResult.value.items : [],
        });
      } else {
        errors.push(
          workspaceResult.reason instanceof Error
            ? workspaceResult.reason.message
            : 'Unable to load workspace.',
        );
      }

      if (teamsResult.status === 'fulfilled') {
        setTeams(Array.isArray(teamsResult.value) ? teamsResult.value : []);
      } else {
        errors.push(
          teamsResult.reason instanceof Error ? teamsResult.reason.message : 'Unable to load teams.',
        );
      }

      if (activityResult.status === 'fulfilled') {
        setActivityLogs(Array.isArray(activityResult.value) ? activityResult.value : []);
      }

      if (errors.length > 0) {
        setSyncError(errors.join(' '));
      }
    } finally {
      setLoadingWorkspace(false);
      setLoadingTeams(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Periodically sync due auto-complete works with PostgreSQL
  useEffect(() => {
    const hasAutoCompleteDue = workspace.items.some(
      (item) => item.autoComplete && item.status !== 'completed' && item.dueAt !== null,
    );
    if (!hasAutoCompleteDue) return;

    const timerId = window.setInterval(async () => {
      const now = Date.now();
      const anyReached = workspace.items.some(
        (item) =>
          item.autoComplete &&
          item.status !== 'completed' &&
          item.dueAt !== null &&
          new Date(item.dueAt).getTime() <= now,
      );
      if (anyReached) {
        await loadActivityLogs();
      }
    }, 15000);

    return () => window.clearInterval(timerId);
  }, [workspace.items, loadActivityLogs]);

  const workSummary = useMemo(() => computeWorkSummary(workspace), [workspace]);

  const staffEntries = useMemo(() => Object.values(authState.allowlist), [authState.allowlist]);

  const filteredStaff = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return staffEntries
      .filter((entry) => {
        if (filterTab === 'important' && !entry.isImportant) return false;
        if (filterTab !== 'all' && filterTab !== 'important' && entry.role !== filterTab) return false;
        if (!query) return true;
        const account = authState.accounts[entry.emailNormalized];
        return (
          entry.emailNormalized.includes(query) ||
          entry.department.toLowerCase().includes(query) ||
          (account?.fullName.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
        return a.emailNormalized.localeCompare(b.emailNormalized);
      });
  }, [staffEntries, filterTab, searchQuery, authState.accounts]);

  const navItems: ReadonlyArray<LiquidNavItem<AppTab>> = useMemo(
    () => [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'staffs', label: 'Staffs', icon: Users, badgeCount: staffEntries.length },
      { id: 'team', label: 'Team', icon: UsersRound, badgeCount: teams.length },
      { id: 'profile', label: 'Profile', icon: User },
    ],
    [staffEntries.length, teams.length],
  );

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    try {
      await onAuthorizeStaff({
        email: inviteEmail,
        role: inviteRole,
        department: inviteDept,
        isImportant: inviteImportant,
      });
      setFormSuccess(`Authorized ${inviteEmail.trim()} as ${USER_ROLE_LABELS[inviteRole]}.`);
      setInviteEmail('');
      setInviteImportant(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to authorize staff email.');
    }
  };

  const handleRoleChange = async (entry: StaffAllowlistEntry, nextRole: UserRole) => {
    setFormError(null);
    try {
      await onUpdateStaff(entry.emailNormalized, { role: nextRole });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleImportanceToggle = async (entry: StaffAllowlistEntry) => {
    setFormError(null);
    try {
      await onUpdateStaff(entry.emailNormalized, { isImportant: !entry.isImportant });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update priority.');
    }
  };

  const handleDeleteStaff = async (entry: StaffAllowlistEntry) => {
    setFormError(null);
    try {
      await onRemoveStaff(entry.emailNormalized);
      setTeams(await fetchTeamsApi());
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to remove staff member.');
    }
  };

  const currentUserIsSuperAdmin = isSuperAdmin(authState, currentUser.emailNormalized);
  const currentUserRoleLabel = currentUserIsSuperAdmin
    ? USER_ROLE_LABELS.super_admin
    : USER_ROLE_LABELS[currentUser.role];
  const isAdminActor = isTopAdminRole(currentUser.role);
  const initials = currentUser.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="relative flex h-dvh w-full max-w-full min-w-0 flex-col overflow-hidden bg-black text-white">
      {/* Top App Bar (fits both Mobile and PC) */}
      <header className="w-full min-w-0 shrink-0 border-b border-[#16181F] bg-black/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl min-w-0 items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <BrandMark size={24} animated />
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActivityOpen(true);
                void loadActivityLogs();
              }}
              aria-label="Open database activity and timing log"
              title="Activity & Timing Log"
              className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#222631] bg-[#0B0D11] text-[#22D3EE] transition hover:border-cyan-400/50 hover:bg-[#101622]"
            >
              <Activity className="h-3.5 w-3.5" />
              {activityLogs.length > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#06F2FF]"
                  aria-hidden="true"
                />
              )}
            </button>
            <div className="flex items-center gap-1.5 rounded-full border border-[#222631] bg-[#0B0D11] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#06F2FF]" aria-hidden="true" />
              <span>{currentUserRoleLabel}</span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="hidden h-8 items-center gap-1.5 rounded-full border border-[#222631] bg-[#0B0D11] px-3 text-xs font-medium text-[#D1D5DF] transition hover:border-[#3A4152] hover:text-white sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Workspace Content */}
      <main
        className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-44 sm:px-6 sm:pt-6 sm:pb-36"
      >
        <div key={activeTab} className="mx-auto w-full min-w-0 max-w-6xl">
          {syncError && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              <span className="min-w-0 flex-1 break-words">{syncError}</span>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="shrink-0 rounded-full border border-red-400/40 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-red-500/20"
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'home' && (
            <HomeWorkspace
              currentUser={currentUser}
              authState={authState}
              workspace={workspace}
              loadingWorkspace={loadingWorkspace}
              onOpenActivity={() => {
                setActivityOpen(true);
                void loadActivityLogs();
              }}
              onCreateTitle={async (input) => {
                setWorkspace(await createWorkTitleApi(input));
              }}
              onUpdateTitle={async (id, patch) => {
                setWorkspace(await updateWorkTitleApi(id, patch));
              }}
              onDeleteTitle={async (id) => {
                setWorkspace(await deleteWorkTitleApi(id));
              }}
              onCreateWork={async (input) => {
                setWorkspace(await createWorkItemApi(input));
              }}
              onUpdateWork={async (id, patch) => {
                setWorkspace(await updateWorkItemApi(id, patch));
              }}
              onDeleteWork={async (id) => {
                setWorkspace(await deleteWorkItemApi(id));
              }}
            />
          )}

          {activeTab === 'staffs' && (
            <div className="space-y-4">
              {/* Top Controls: Search + Admin Authorize Staff Toggle */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-[#1E222B] bg-[#0A0C10] px-3.5 focus-within:border-white/50 lg:max-w-sm">
                  <Search className="h-4 w-4 shrink-0 text-[#6F7687]" />
                  <input
                    id="staff-search"
                    name="staffSearch"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, or dept..."
                    aria-label="Search authorized staff"
                    className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                  />
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap gap-1 rounded-xl border border-[#161922] bg-[#06070A] p-1">
                    {(['all', 'super_admin', 'admin', 'lead', 'employee', 'important'] as FilterTab[]).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setFilterTab(tab)}
                        className={`h-8 rounded-lg px-2 text-[11px] font-medium whitespace-nowrap transition sm:px-2.5 sm:text-xs ${
                          filterTab === tab
                            ? 'border border-[#262B37] bg-[#14171F] text-white'
                            : 'text-[#7D8596] hover:text-white'
                        }`}
                      >
                        {tab === 'all'
                          ? 'All'
                          : tab === 'important'
                            ? 'Important'
                            : USER_ROLE_LABELS[tab]}
                      </button>
                    ))}
                  </div>

                  {isAdminActor && (
                    <button
                      type="button"
                      onClick={() => setShowInviteForm((prev) => !prev)}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200 active:scale-[0.985]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{showInviteForm ? 'Close' : 'Authorize Staff'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Admin Authorize Staff Collapsible Form */}
              {isAdminActor && showInviteForm && (
                <section className="animate-tab-enter rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-4 sm:p-5">
                  <div className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-white" />
                    <h2 className="text-sm font-semibold text-white">Authorize Staff Email</h2>
                  </div>
                  <form onSubmit={handleInviteSubmit} className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <label htmlFor="invite-email" className="mb-1 block text-xs font-medium text-[#9CA3B2]">
                        Staff email address
                      </label>
                      <input
                        id="invite-email"
                        name="inviteEmail"
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="colleague@company.com"
                        className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#06070A] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 md:col-span-4">
                      <div>
                        <label htmlFor="invite-role" className="mb-1 block text-xs font-medium text-[#9CA3B2]">
                          Role
                        </label>
                        <select
                          id="invite-role"
                          name="inviteRole"
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value as UserRole)}
                          className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#06070A] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                        >
                          <option value="employee">Employee</option>
                          <option value="lead">Lead</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="invite-dept" className="mb-1 block text-xs font-medium text-[#9CA3B2]">
                          Department
                        </label>
                        <input
                          id="invite-dept"
                          name="inviteDept"
                          type="text"
                          value={inviteDept}
                          onChange={(e) => setInviteDept(e.target.value)}
                          placeholder="Operations"
                          className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#06070A] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex items-end gap-2.5 md:col-span-4">
                      <label
                        htmlFor="invite-important"
                        className="flex h-11 flex-1 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#1E222B] bg-[#06070A] px-3 text-xs text-[#D1D5DF]"
                      >
                        <span className="truncate">Important</span>
                        <input
                          id="invite-important"
                          name="inviteImportant"
                          type="checkbox"
                          checked={inviteImportant}
                          onChange={(e) => setInviteImportant(e.target.checked)}
                          className="h-4 w-4 accent-white"
                        />
                      </label>
                      <button
                        type="submit"
                        className="h-11 shrink-0 rounded-full bg-white px-5 text-xs font-semibold text-black transition hover:bg-neutral-200"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                >
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
                >
                  {formSuccess}
                </div>
              )}

              {filteredStaff.length === 0 ? (
                <div className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] py-10 text-center text-xs text-[#6F7687]">
                  No staff entries match the current filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
                  {filteredStaff.map((entry) => {
                    const account = authState.accounts[entry.emailNormalized];
                    const isSelf = entry.emailNormalized === currentUser.emailNormalized;
                    const entryIsSuperAdmin = isSuperAdmin(authState, entry.emailNormalized);
                    const entryRoleLabel = entryIsSuperAdmin
                      ? USER_ROLE_LABELS.super_admin
                      : USER_ROLE_LABELS[entry.role];

                    return (
                      <div
                        key={entry.emailNormalized}
                        className="flex flex-col justify-between rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-4"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-white">
                              {account?.fullName ?? entry.emailDisplay}
                            </span>
                            {entryIsSuperAdmin && (
                              <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#22D3EE]">
                                Super Admin
                              </span>
                            )}
                            {isSelf && <span className="text-xs text-[#8E95A5]">(You)</span>}
                          </div>
                          <div className="mt-1 break-all text-xs text-[#8E95A5]">{entry.emailDisplay}</div>
                          <div className="mt-1 text-xs text-[#6F7687]">
                            {entryRoleLabel} · {entry.department} ·{' '}
                            <span className={entry.status === 'active' ? 'text-white' : 'text-[#8E95A5]'}>
                              {entry.status === 'active' ? 'Active' : 'Pending sign-up'}
                            </span>
                          </div>
                        </div>

                        {isAdminActor && (
                          <div className="mt-3 flex items-center gap-2 border-t border-[#171A22] pt-3">
                            {entryIsSuperAdmin ? (
                              <div className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[#1E222B] bg-[#06070A] px-3 text-xs font-medium text-white">
                                Super Admin (Locked)
                              </div>
                            ) : (
                              <select
                                id={`role-${entry.emailNormalized}`}
                                name={`role-${entry.emailNormalized}`}
                                aria-label={`Role for ${entry.emailDisplay}`}
                                value={entry.role}
                                onChange={(e) => handleRoleChange(entry, e.target.value as UserRole)}
                                className="h-10 flex-1 rounded-xl border border-[#1E222B] bg-[#06070A] px-2.5 text-base text-white outline-none transition focus:border-white/50 sm:text-xs"
                              >
                                <option value="admin">Admin</option>
                                <option value="lead">Lead</option>
                                <option value="employee">Employee</option>
                              </select>
                            )}

                            <button
                              type="button"
                              onClick={() => handleImportanceToggle(entry)}
                              aria-label={
                                entry.isImportant
                                  ? `Unmark ${entry.emailDisplay} as important`
                                  : `Mark ${entry.emailDisplay} as important`
                              }
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                                entry.isImportant
                                  ? 'border-white/40 bg-white text-black'
                                  : 'border-[#1E222B] bg-[#06070A] text-[#7D8596] hover:text-white'
                              }`}
                            >
                              <Star className={`h-4 w-4 ${entry.isImportant ? 'fill-black' : ''}`} />
                            </button>

                            {!isSelf && !entryIsSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteStaff(entry)}
                                aria-label={`Remove ${entry.emailDisplay}`}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1E222B] bg-[#06070A] text-[#7D8596] transition hover:border-red-500/40 hover:text-red-300"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'team' && (
            <TeamWorkspace
              currentUser={currentUser}
              authState={authState}
              teams={teams}
              workItems={workspace.items}
              loadingTeams={loadingTeams}
              onCreateTeam={async (input) => {
                setTeams(await createTeamApi(input));
              }}
              onUpdateTeam={async (teamId, patch) => {
                setTeams(await updateTeamApi(teamId, patch));
              }}
              onDeleteTeam={async (teamId) => {
                setTeams(await deleteTeamApi(teamId));
              }}
              onFilterStaffByRole={(role) => {
                setFilterTab(role);
                setActiveTab('staffs');
              }}
              onToggleImportantStaff={handleImportanceToggle}
            />
          )}

          {activeTab === 'profile' && (
            <div className="mx-auto max-w-xl space-y-4">
              <section className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-5 text-center sm:p-6">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#2B3040] bg-[#141720] text-lg font-semibold text-white">
                  {initials || 'U'}
                </div>
                <h2 className="mt-3 text-lg font-semibold text-white">{currentUser.fullName}</h2>
                <p className="mt-0.5 break-all text-xs text-[#8E95A5]">{currentUser.emailDisplay}</p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-[#22D3EE]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{currentUserRoleLabel}</span>
                </div>
              </section>

              <section className="divide-y divide-[#171A22] rounded-2xl border border-[#1B1E27] bg-[#0A0C10] px-4">
                <div className="flex items-center justify-between gap-3 py-3.5 text-xs">
                  <span className="text-[#8E95A5]">Department</span>
                  <span className="font-medium text-white">{currentUser.department}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3.5 text-xs">
                  <span className="text-[#8E95A5]">Sign-in method</span>
                  <span className="font-medium text-white">
                    {currentUser.authProvider === 'google' ? 'Google' : 'Email & Password'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3.5 text-xs">
                  <span className="flex items-center gap-1.5 text-[#8E95A5]">
                    <Database className="h-3.5 w-3.5" />
                    Database
                  </span>
                  <span className="font-medium text-emerald-400">PostgreSQL Connected</span>
                </div>
              </section>

              <button
                type="button"
                onClick={onSignOut}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-6 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 active:scale-[0.985]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Liquid Notch Dock (always visible on both PC and Mobile) */}
      <LiquidNotchNav items={navItems} activeId={activeTab} onChange={setActiveTab} />

      <ActivityModal
        isOpen={activityOpen}
        logs={activityLogs}
        workSummary={workSummary}
        loading={loadingActivity}
        onClose={() => setActivityOpen(false)}
        onRefresh={loadActivityLogs}
      />
    </div>
  );
}
