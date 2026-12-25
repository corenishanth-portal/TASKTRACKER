import { useMemo, useState } from 'react';
import {
  Database,
  Home,
  LogOut,
  Mail,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  User,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { LiquidNotchNav, type LiquidNavItem } from './LiquidNotchNav';
import {
  StaffAllowlistEntry,
  TaskTrackerAuthState,
  UserAccount,
  UserRole,
  computeRoleSummary,
  isSuperAdmin,
} from '../core/authEngine';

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

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  incharge: 'Incharge',
  employee: 'Employee',
};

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

  // Admin invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('employee');
  const [inviteDept, setInviteDept] = useState('Operations');
  const [inviteImportant, setInviteImportant] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const summary = useMemo(() => computeRoleSummary(authState), [authState]);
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

  const importantPeople = useMemo(
    () => staffEntries.filter((entry) => entry.isImportant),
    [staffEntries],
  );

  const navItems: ReadonlyArray<LiquidNavItem<AppTab>> = useMemo(
    () => [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'staffs', label: 'Staffs', icon: Users, badgeCount: summary.totalStaff },
      { id: 'team', label: 'Team', icon: UsersRound, badgeCount: importantPeople.length },
      { id: 'profile', label: 'Profile', icon: User },
    ],
    [summary.totalStaff, importantPeople.length],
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
      setFormSuccess(`Authorized ${inviteEmail.trim()} as ${ROLE_LABELS[inviteRole]}.`);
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
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to remove staff member.');
    }
  };

  const currentUserIsSuperAdmin = isSuperAdmin(authState, currentUser.emailNormalized);
  const currentUserRoleLabel = currentUserIsSuperAdmin ? 'Super Admin' : ROLE_LABELS[currentUser.role];
  const initials = currentUser.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-black text-white">
      {/* Top App Bar (fits both Mobile and PC) */}
      <header className="shrink-0 border-b border-[#16181F] bg-black/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={28} animated />
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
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

      {/* Scrollable Workspace Content (never clips header or bottom nav) */}
      <main
        key={activeTab}
        className="animate-tab-enter min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-28 sm:px-6 sm:pt-6"
      >
        <div className="mx-auto w-full max-w-6xl">
          {activeTab === 'home' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {/* Identity Greeting Card */}
                <section className="rounded-2xl border border-[#1B1E27] bg-gradient-to-b from-[#12141B] to-[#0A0C10] p-4 sm:p-6">
                  <p className="break-words text-xs font-medium text-[#8E95A5]">
                    {currentUserRoleLabel} Workspace · {currentUser.department}
                  </p>
                  <h1 className="mt-1 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                    {currentUser.fullName}
                  </h1>
                  <p className="mt-0.5 break-all text-xs text-[#6F7687]">{currentUser.emailDisplay}</p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] text-[#8E95A5]">
                    <span className="rounded-full border border-[#222631] bg-black/50 px-2.5 py-0.5 text-white">
                      Allowlist enforced
                    </span>
                    <span className="rounded-full border border-[#222631] bg-black/50 px-2.5 py-0.5 text-white">
                      Super Admin locked
                    </span>
                  </div>
                </section>

                {/* Metrics Strip: 2x2 on Mobile, 4-across on PC */}
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterTab('all');
                      setActiveTab('staffs');
                    }}
                    className="min-w-0 rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] active:scale-[0.985] sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#8E95A5] sm:text-xs">
                      <span className="truncate">Staffs</span>
                      <Users className="h-4 w-4 shrink-0 text-[#6F7687]" />
                    </div>
                    <div className="mt-2 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                      {summary.totalStaff}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFilterTab('all');
                      setActiveTab('staffs');
                    }}
                    className="min-w-0 rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] active:scale-[0.985] sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#8E95A5] sm:text-xs">
                      <span className="truncate">Active</span>
                      <UserCheck className="h-4 w-4 shrink-0 text-[#6F7687]" />
                    </div>
                    <div className="mt-2 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                      {summary.activeAccounts}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFilterTab('all');
                      setActiveTab('staffs');
                    }}
                    className="min-w-0 rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] active:scale-[0.985] sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#8E95A5] sm:text-xs">
                      <span className="truncate">Pending</span>
                      <Mail className="h-4 w-4 shrink-0 text-[#6F7687]" />
                    </div>
                    <div className="mt-2 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                      {summary.pendingInvites}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('team')}
                    className="min-w-0 rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] active:scale-[0.985] sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#8E95A5] sm:text-xs">
                      <span className="truncate">Important</span>
                      <Star className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                    </div>
                    <div className="mt-2 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                      {summary.importantCount}
                    </div>
                  </button>
                </section>
              </div>

              {/* Primary Role Action Card */}
              <div className="lg:col-span-5">
                {currentUser.role === 'admin' ? (
                  <section className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-4 sm:p-6">
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-white" />
                      <h2 className="text-base font-semibold text-white">Authorize Staff Email</h2>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#8E95A5]">
                      Only emails added here can create an account via email/password or Google.
                    </p>

                    <form onSubmit={handleInviteSubmit} className="mt-4 space-y-3.5">
                      <div>
                        <label htmlFor="invite-email" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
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

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="invite-role" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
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
                            <option value="incharge">Incharge</option>
                            <option value="admin">Admin</option>
                          </select>
                        </div>

                        <div>
                          <label htmlFor="invite-dept" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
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

                      <label
                        htmlFor="invite-important"
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-[#1E222B] bg-[#06070A] px-3.5 py-3 text-xs text-[#D1D5DF]"
                      >
                        <span>Mark as Important Person</span>
                        <input
                          id="invite-important"
                          name="inviteImportant"
                          type="checkbox"
                          checked={inviteImportant}
                          onChange={(e) => setInviteImportant(e.target.checked)}
                          className="h-4 w-4 accent-white"
                        />
                      </label>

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

                      <button
                        type="submit"
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition hover:bg-neutral-200 active:scale-[0.985]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Authorize Email</span>
                      </button>
                    </form>
                  </section>
                ) : (
                  <section className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-4 sm:p-6">
                    <h2 className="text-base font-semibold text-white">
                      {currentUser.role === 'incharge' ? 'Incharge Access Active' : 'Employee Access Active'}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#8E95A5]">
                      {currentUser.role === 'incharge'
                        ? 'Your Incharge account is verified. Task assignment, progress & expense review, and approvals appear here next.'
                        : 'Your Employee account is verified. Assigned tasks, budget allocations, proof uploads, and delay updates appear here next.'}
                    </p>
                  </section>
                )}
              </div>
            </div>
          )}

          {activeTab === 'staffs' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex h-11 flex-1 items-center gap-2.5 rounded-xl border border-[#1E222B] bg-[#0A0C10] px-3.5 focus-within:border-white/50 md:max-w-sm">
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

                <div className="grid grid-cols-5 gap-1 rounded-xl border border-[#161922] bg-[#06070A] p-1 md:flex md:gap-1.5">
                  {(['all', 'admin', 'incharge', 'employee', 'important'] as FilterTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterTab(tab)}
                      className={`h-8 rounded-lg px-1.5 text-[11px] font-medium whitespace-nowrap transition sm:px-3 sm:text-xs ${
                        filterTab === tab
                          ? 'border border-[#262B37] bg-[#14171F] text-white'
                          : 'text-[#7D8596] hover:text-white'
                      }`}
                    >
                      {tab === 'all' ? 'All' : tab === 'important' ? 'Important' : ROLE_LABELS[tab]}
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                >
                  {formError}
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
                    const entryRoleLabel = entryIsSuperAdmin ? 'Super Admin' : ROLE_LABELS[entry.role];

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

                        {currentUser.role === 'admin' && (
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
                                <option value="incharge">Incharge</option>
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
            <div className="space-y-5">
              {/* Team Role Breakdown */}
              <section className="grid grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setFilterTab('admin');
                    setActiveTab('staffs');
                  }}
                  className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
                >
                  <div className="text-[11px] text-[#8E95A5] sm:text-xs">Admins</div>
                  <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                    {summary.byRole.admin}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterTab('incharge');
                    setActiveTab('staffs');
                  }}
                  className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
                >
                  <div className="text-[11px] text-[#8E95A5] sm:text-xs">Incharges</div>
                  <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                    {summary.byRole.incharge}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterTab('employee');
                    setActiveTab('staffs');
                  }}
                  className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
                >
                  <div className="text-[11px] text-[#8E95A5] sm:text-xs">Employees</div>
                  <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
                    {summary.byRole.employee}
                  </div>
                </button>
              </section>

              {/* Important People */}
              <section className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-4 sm:p-6">
                <h2 className="text-base font-semibold text-white">Key Team &amp; Important People</h2>
                <p className="mt-1 text-xs text-[#8E95A5]">
                  Priority decision-makers highlighted by Admin for fast coordination.
                </p>

                {importantPeople.length === 0 ? (
                  <p className="mt-6 py-6 text-center text-xs text-[#6F7687]">
                    No important contacts marked yet.
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {importantPeople.map((person) => {
                      const account = authState.accounts[person.emailNormalized];
                      const personRoleLabel = isSuperAdmin(authState, person.emailNormalized)
                        ? 'Super Admin'
                        : ROLE_LABELS[person.role];
                      return (
                        <div
                          key={person.emailNormalized}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#181B24] bg-[#06070A] p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-white">
                              {account?.fullName ?? person.emailDisplay}
                            </div>
                            <div className="mt-0.5 truncate text-xs text-[#8E95A5]">
                              {personRoleLabel} · {person.department}
                            </div>
                            <div className="mt-0.5 truncate text-xs text-[#6F7687]">
                              {person.emailDisplay}
                            </div>
                          </div>
                          {currentUser.role === 'admin' ? (
                            <button
                              type="button"
                              onClick={() => handleImportanceToggle(person)}
                              aria-label={`Unmark ${person.emailDisplay} as important`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 text-[#22D3EE]"
                            >
                              <Star className="h-4 w-4 fill-[#22D3EE]" />
                            </button>
                          ) : (
                            <Star
                              className="h-4 w-4 shrink-0 fill-[#22D3EE] text-[#22D3EE]"
                              aria-label="Important person"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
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
    </div>
  );
}
