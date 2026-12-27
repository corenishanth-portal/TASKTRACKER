import { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  Crown,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import {
  type StaffAllowlistEntry,
  type TaskTrackerAuthState,
  USER_ROLE_LABELS,
  type UserAccount,
  type UserRole,
  canManageWorkspaceRole,
  computeRoleSummary,
  isSuperAdmin,
  isTopAdminRole,
} from '../core/authEngine';
import {
  type TeamAccent,
  type TeamFormInput,
  type TeamStatus,
  type WorkTeam,
  computeTeamSummary,
  summarizeTeamWork,
  validateTeamInput,
} from '../core/teamTypes';
import type { WorkItem } from '../core/workTypes';

interface TeamWorkspaceProps {
  currentUser: UserAccount;
  authState: TaskTrackerAuthState;
  teams: WorkTeam[];
  workItems: WorkItem[];
  loadingTeams: boolean;
  onCreateTeam: (input: TeamFormInput) => Promise<void>;
  onUpdateTeam: (teamId: string, patch: Partial<TeamFormInput>) => Promise<void>;
  onDeleteTeam: (teamId: string) => Promise<void>;
  onFilterStaffByRole: (role: UserRole) => void;
  onToggleImportantStaff: (entry: StaffAllowlistEntry) => Promise<void>;
}

type TeamFilter = 'all' | TeamStatus;

const ACCENT_STYLES: Record<
  TeamAccent,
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

const STATUS_STYLES: Record<TeamStatus, { label: string; pill: string }> = {
  active: {
    label: 'Active',
    pill: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
  },
  on_hold: {
    label: 'On Hold',
    pill: 'border-amber-400/35 bg-amber-400/10 text-amber-300',
  },
};

export function TeamWorkspace({
  currentUser,
  authState,
  teams,
  workItems,
  loadingTeams,
  onCreateTeam,
  onUpdateTeam,
  onDeleteTeam,
  onFilterStaffByRole,
  onToggleImportantStaff,
}: TeamWorkspaceProps) {
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Team create/edit modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingTeam, setEditingTeam] = useState<WorkTeam | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamDepartment, setTeamDepartment] = useState('Operations');
  const [departmentEdited, setDepartmentEdited] = useState(false);
  const [teamLeadEmail, setTeamLeadEmail] = useState('');
  const [selectedStaffEmails, setSelectedStaffEmails] = useState<string[]>([]);
  const [teamDescription, setTeamDescription] = useState('');
  const [teamStatus, setTeamStatus] = useState<TeamStatus>('active');
  const [teamAccent, setTeamAccent] = useState<TeamAccent>('cyan');
  const [staffPickerQuery, setStaffPickerQuery] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);

  const canManageTeams = canManageWorkspaceRole(currentUser.role);
  const roleSummary = useMemo(() => computeRoleSummary(authState), [authState]);
  const teamSummary = useMemo(() => computeTeamSummary(teams), [teams]);

  const staffEntries = useMemo(() => {
    const roleRank: Record<UserRole, number> = {
      super_admin: 0,
      admin: 1,
      lead: 2,
      employee: 3,
    };
    return Object.values(authState.allowlist).sort((a, b) => {
      if (roleRank[a.role] !== roleRank[b.role]) {
        return roleRank[a.role] - roleRank[b.role];
      }
      const nameA = authState.accounts[a.emailNormalized]?.fullName ?? a.emailDisplay;
      const nameB = authState.accounts[b.emailNormalized]?.fullName ?? b.emailDisplay;
      return nameA.localeCompare(nameB);
    });
  }, [authState]);

  const importantPeople = useMemo(
    () => staffEntries.filter((entry) => entry.isImportant),
    [staffEntries],
  );

  const getPersonName = (emailNormalized: string): string =>
    authState.accounts[emailNormalized]?.fullName ??
    authState.allowlist[emailNormalized]?.emailDisplay ??
    emailNormalized;

  const getPersonRoleLabel = (emailNormalized: string): string => {
    if (isSuperAdmin(authState, emailNormalized)) return USER_ROLE_LABELS.super_admin;
    const role = authState.allowlist[emailNormalized]?.role;
    return role ? USER_ROLE_LABELS[role] : 'Staff';
  };

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((team) => {
      if (teamFilter !== 'all' && team.status !== teamFilter) return false;
      if (!q) return true;
      const leadName = getPersonName(team.teamLeadEmail).toLowerCase();
      const memberMatch = team.memberEmails.some(
        (email) => email.includes(q) || getPersonName(email).toLowerCase().includes(q),
      );
      return (
        team.name.toLowerCase().includes(q) ||
        team.department.toLowerCase().includes(q) ||
        team.description.toLowerCase().includes(q) ||
        team.teamLeadEmail.includes(q) ||
        leadName.includes(q) ||
        memberMatch
      );
    });
  }, [teams, teamFilter, searchQuery, authState]);

  const filteredPickerStaff = useMemo(() => {
    const q = staffPickerQuery.trim().toLowerCase();
    if (!q) return staffEntries;
    return staffEntries.filter((entry) => {
      const fullName = authState.accounts[entry.emailNormalized]?.fullName ?? '';
      return (
        entry.emailNormalized.includes(q) ||
        entry.department.toLowerCase().includes(q) ||
        entry.role.toLowerCase().includes(q) ||
        fullName.toLowerCase().includes(q)
      );
    });
  }, [staffEntries, staffPickerQuery, authState.accounts]);

  const openCreateTeam = () => {
    setActionError(null);
    setModalError(null);
    setEditingTeam(null);
    const preferredLead =
      staffEntries.find(
        (s) => s.role === 'lead' || s.role === 'admin' || s.role === 'super_admin',
      )?.emailNormalized ?? '';
    const leadDept =
      (preferredLead && authState.allowlist[preferredLead]?.department) || 'Operations';
    setTeamName('');
    setTeamLeadEmail(preferredLead);
    setTeamDepartment(leadDept);
    setDepartmentEdited(false);
    setSelectedStaffEmails([]);
    setTeamDescription('');
    setTeamStatus('active');
    setTeamAccent('cyan');
    setStaffPickerQuery('');
    setModalMode('create');
  };

  const openEditTeam = (team: WorkTeam) => {
    setActionError(null);
    setModalError(null);
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamDepartment(team.department);
    setDepartmentEdited(true);
    setTeamLeadEmail(team.teamLeadEmail);
    setSelectedStaffEmails(team.memberEmails);
    setTeamDescription(team.description);
    setTeamStatus(team.status);
    setTeamAccent(team.accent);
    setStaffPickerQuery('');
    setModalMode('edit');
  };

  const handleLeadSelectChange = (nextLeadEmail: string) => {
    setTeamLeadEmail(nextLeadEmail);
    if (modalMode === 'create' && !departmentEdited && nextLeadEmail) {
      const leadEntry = authState.allowlist[nextLeadEmail];
      if (leadEntry?.department) {
        setTeamDepartment(leadEntry.department);
      }
    }
  };

  const toggleStaffMember = (emailNormalized: string) => {
    setSelectedStaffEmails((prev) =>
      prev.includes(emailNormalized)
        ? prev.filter((item) => item !== emailNormalized)
        : [...prev, emailNormalized],
    );
  };

  const selectAllFilteredStaff = () => {
    setSelectedStaffEmails((prev) => {
      const next = new Set(prev);
      for (const entry of filteredPickerStaff) {
        next.add(entry.emailNormalized);
      }
      return Array.from(next);
    });
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    let validated;
    try {
      validated = validateTeamInput({
        name: teamName,
        department: teamDepartment,
        description: teamDescription,
        teamLeadEmail,
        memberEmails: selectedStaffEmails,
        status: teamStatus,
        accent: teamAccent,
      });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Check required team fields.');
      return;
    }

    setSavingTeam(true);
    try {
      if (modalMode === 'create') {
        await onCreateTeam(validated);
      } else if (modalMode === 'edit' && editingTeam) {
        await onUpdateTeam(editingTeam.id, validated);
      }
      setModalMode(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save team.');
    } finally {
      setSavingTeam(false);
    }
  };

  const handleRemoveTeam = async (teamId: string) => {
    setActionError(null);
    setModalError(null);
    try {
      await onDeleteTeam(teamId);
      setModalMode(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete team.';
      if (modalMode) {
        setModalError(msg);
      } else {
        setActionError(msg);
      }
    }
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

        {/* Teams Directory & Creation Header Card */}
        <section
          aria-label="Teams Overview"
          className="w-full min-w-0 overflow-hidden rounded-3xl border border-[#1E2330] bg-gradient-to-b from-[#111522] via-[#0B0D14] to-[#08090D] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:p-6"
        >
          <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <UsersRound className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Teams &amp; Assignments
                </h1>
              </div>
              <p className="mt-1 text-xs text-[#8E95A5]">
                {teamSummary.totalTeams} teams · {teamSummary.activeTeams} active ·{' '}
                {teamSummary.uniqueStaffCount} staff assigned
              </p>
            </div>

            {canManageTeams && (
              <button
                type="button"
                onClick={openCreateTeam}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200 active:scale-[0.985]"
              >
                <Plus className="h-4 w-4" />
                <span>Create Team</span>
              </button>
            )}
          </div>

          {/* Search & Status Filter */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#1E222B] bg-[#06070A] px-3 focus-within:border-white/50 sm:max-w-xs">
              <Search className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="team-search"
                name="teamSearch"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team, lead, or staff..."
                aria-label="Search teams"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1A1F2B] bg-[#06070B] p-1 sm:inline-flex">
              {(['all', 'active', 'on_hold'] as TeamFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTeamFilter(tab)}
                  className={`h-8 rounded-lg px-2.5 text-[11px] font-medium transition sm:px-3 sm:text-xs ${
                    teamFilter === tab
                      ? 'border border-[#2A3142] bg-[#151A26] text-white'
                      : 'text-[#7D8596] hover:text-white'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'active' ? 'Active' : 'On Hold'}
                </button>
              ))}
            </div>
          </div>

          {/* Teams Grid */}
          <div className="mt-4">
            {loadingTeams ? (
              <div className="rounded-2xl border border-[#1B202C] bg-black/40 py-8 text-center text-xs text-[#8E95A5]">
                Loading teams...
              </div>
            ) : filteredTeams.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#242A38] bg-black/35 px-4 py-7 text-center">
                <p className="text-xs text-[#8E95A5]">
                  {teams.length === 0
                    ? 'No teams created yet. Organize a Team Name, Team Lead, Department, and Staffs.'
                    : 'No teams match your current search or filter.'}
                </p>
                {canManageTeams && teams.length === 0 && (
                  <button
                    type="button"
                    onClick={openCreateTeam}
                    className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create First Team</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredTeams.map((team) => {
                  const accent = ACCENT_STYLES[team.accent] ?? ACCENT_STYLES.cyan;
                  const statusStyle = STATUS_STYLES[team.status] ?? STATUS_STYLES.active;
                  const leadName = getPersonName(team.teamLeadEmail);
                  const leadRole = getPersonRoleLabel(team.teamLeadEmail);
                  const workStats = summarizeTeamWork(team, workItems);

                  return (
                    <article
                      key={team.id}
                      className={`flex min-w-0 max-w-full flex-col justify-between rounded-2xl border border-[#1E2330] bg-[#0A0C12] p-4 transition ${accent.border}`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent.dot}`} />
                              <h2 className="truncate text-sm font-semibold text-white sm:text-base">
                                {team.name}
                              </h2>
                              <span
                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.pill}`}
                              >
                                {statusStyle.label}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 pl-4.5 text-xs text-[#8E95A5]">
                              <Briefcase className="h-3 w-3 shrink-0 text-[#6F7687]" />
                              <span className="truncate">{team.department}</span>
                            </div>
                          </div>

                          {canManageTeams && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditTeam(team)}
                                aria-label={`Edit team ${team.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveTeam(team.id)}
                                aria-label={`Delete team ${team.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1E222B] bg-[#0B0D11] text-[#8E95A5] transition hover:border-red-500/40 hover:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {team.description && (
                          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#8E95A5]">
                            {team.description}
                          </p>
                        )}

                        {/* Team Lead */}
                        <div className="mt-3 rounded-xl border border-[#171B26] bg-[#06070B] px-3 py-2.5">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#6F7687]">
                            <span className="inline-flex items-center gap-1 text-[#22D3EE]">
                              <Crown className="h-3 w-3" />
                              <span>Team Lead</span>
                            </span>
                            <span>{leadRole}</span>
                          </div>
                          <div className="mt-1 truncate text-xs font-medium text-white">{leadName}</div>
                          <div className="truncate text-[11px] text-[#7D8596]">
                            {team.teamLeadEmail}
                          </div>
                        </div>

                        {/* Staffs Roster */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11px] text-[#8E95A5]">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#D1D5DF]">
                              <Users className="h-3.5 w-3.5 text-[#6F7687]" />
                              <span>Staffs</span>
                            </span>
                            <span className="rounded-full border border-[#222631] bg-[#0B0D11] px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                              {team.memberEmails.length}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {team.memberEmails.map((email) => {
                              const isLeadToo = email === team.teamLeadEmail;
                              return (
                                <span
                                  key={email}
                                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#1E222B] bg-[#07080D] px-2.5 py-1 text-[11px] text-[#D1D5DF]"
                                >
                                  <span className="truncate">{getPersonName(email)}</span>
                                  {isLeadToo && (
                                    <span className="shrink-0 text-[10px] font-medium text-[#22D3EE]">
                                      (Lead)
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#161A24] pt-2.5 text-[11px] text-[#8E95A5]">
                        <span className="inline-flex items-center gap-1.5">
                          <FolderKanban className="h-3.5 w-3.5 text-[#6F7687]" />
                          <span>
                            <strong className="text-white tabular-nums">{workStats.openWorks}</strong>{' '}
                            active ·{' '}
                            <strong className="text-emerald-300 tabular-nums">
                              {workStats.completedWorks}
                            </strong>{' '}
                            done
                          </span>
                        </span>
                        <span className="truncate text-[10px] text-[#6F7687]">
                          {team.department}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Team Role Breakdown (4 tiers) */}
        <section aria-label="Role counts" className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <button
            type="button"
            onClick={() => onFilterStaffByRole('super_admin')}
            className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
          >
            <div className="text-[11px] text-[#8E95A5] sm:text-xs">Super Admin</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-[#22D3EE] sm:text-2xl">
              {roleSummary.byRole.super_admin}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onFilterStaffByRole('admin')}
            className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
          >
            <div className="text-[11px] text-[#8E95A5] sm:text-xs">Admins</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
              {roleSummary.byRole.admin}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onFilterStaffByRole('lead')}
            className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
          >
            <div className="text-[11px] text-[#8E95A5] sm:text-xs">Leads</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
              {roleSummary.byRole.lead}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onFilterStaffByRole('employee')}
            className="rounded-2xl border border-[#1B1E27] bg-[#0A0C10] p-3.5 text-left transition hover:border-[#2C3140] sm:p-4"
          >
            <div className="text-[11px] text-[#8E95A5] sm:text-xs">Employees</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-white sm:text-2xl">
              {roleSummary.byRole.employee}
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
                  ? USER_ROLE_LABELS.super_admin
                  : USER_ROLE_LABELS[person.role];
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
                    {isTopAdminRole(currentUser.role) ? (
                      <button
                        type="button"
                        onClick={() => void onToggleImportantStaff(person)}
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

      {/* TEAM CREATE / EDIT MODAL */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-modal-heading"
        >
          <div className="animate-sheet-up max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="team-modal-heading" className="text-lg font-semibold text-white">
                  {modalMode === 'create' ? 'Create Team' : 'Edit Team'}
                </h2>
                <p className="mt-1 text-xs text-[#8E95A5]">
                  Required fields (<span className="text-[#22D3EE]">*</span>): Team Name, Department, Team Lead, and Staffs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close team dialog"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTeam} noValidate className="mt-5 space-y-4">
              {modalError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                >
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="team-name-input" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                    Team Name <span className="text-[#22D3EE]">*</span>
                  </label>
                  <input
                    id="team-name-input"
                    name="teamName"
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Site Delivery Alpha"
                    className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="team-department-input" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                    Department <span className="text-[#22D3EE]">*</span>
                  </label>
                  <input
                    id="team-department-input"
                    name="teamDepartment"
                    type="text"
                    value={teamDepartment}
                    onChange={(e) => {
                      setDepartmentEdited(true);
                      setTeamDepartment(e.target.value);
                    }}
                    placeholder="e.g. Operations"
                    className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="team-lead-select" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Team Lead <span className="text-[#22D3EE]">*</span>
                </label>
                <select
                  id="team-lead-select"
                  name="teamLeadEmail"
                  value={teamLeadEmail}
                  onChange={(e) => handleLeadSelectChange(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-sm"
                  required
                >
                  <option value="">Select Team Lead...</option>
                  {staffEntries.map((entry) => {
                    const name = getPersonName(entry.emailNormalized);
                    const role = getPersonRoleLabel(entry.emailNormalized);
                    return (
                      <option key={entry.emailNormalized} value={entry.emailNormalized}>
                        {name} · {role} ({entry.emailDisplay})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Multi-select Staffs Checklist (Required >= 1) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#9CA3B2]">
                    Staffs <span className="text-[#22D3EE]">*</span>{' '}
                    <span className="ml-1 rounded-full border border-[#222631] bg-[#07080B] px-2 py-0.5 text-[10px] text-white tabular-nums">
                      {selectedStaffEmails.length} selected
                    </span>
                  </span>
                  {staffEntries.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={selectAllFilteredStaff}
                        className="font-medium text-[#22D3EE] transition hover:underline"
                      >
                        Select all
                      </button>
                      {selectedStaffEmails.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedStaffEmails([])}
                          className="font-medium text-[#8E95A5] transition hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {staffEntries.length > 4 && (
                  <div className="mb-2 flex h-9 items-center gap-2 rounded-xl border border-[#1E222B] bg-[#07080B] px-3 focus-within:border-white/40">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#6F7687]" />
                    <input
                      id="team-staff-filter"
                      type="search"
                      value={staffPickerQuery}
                      onChange={(e) => setStaffPickerQuery(e.target.value)}
                      placeholder="Filter staffs by name, role, or email..."
                      aria-label="Filter staffs"
                      className="min-w-0 w-full bg-transparent text-sm text-white placeholder-[#5A6070] outline-none sm:text-xs"
                    />
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Select team staffs"
                  className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[#1E222B] bg-[#07080B] p-2"
                >
                  {filteredPickerStaff.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#6F7687]">
                      No authorized staff match this filter.
                    </p>
                  ) : (
                    filteredPickerStaff.map((entry) => {
                      const checked = selectedStaffEmails.includes(entry.emailNormalized);
                      const personName = getPersonName(entry.emailNormalized);
                      const roleLabel = getPersonRoleLabel(entry.emailNormalized);
                      const isSelectedLead = entry.emailNormalized === teamLeadEmail;

                      return (
                        <button
                          key={entry.emailNormalized}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggleStaffMember(entry.emailNormalized)}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                            checked
                              ? 'border-cyan-400/40 bg-cyan-400/10 text-white'
                              : 'border-transparent bg-transparent text-[#D1D5DF] hover:bg-[#111520]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                checked
                                  ? 'border-[#22D3EE] bg-[#22D3EE] text-black'
                                  : 'border-[#3A4152] bg-[#0B0D11]'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 truncate text-xs font-medium text-white">
                                <span className="truncate">{personName}</span>
                                {isSelectedLead && (
                                  <span className="shrink-0 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#22D3EE]">
                                    Lead
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10px] text-[#7D8596]">
                                {roleLabel} · {entry.department}
                                {entry.status === 'invited' ? ' · Pending sign-up' : ''}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="team-description-input" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                  Work Focus / Notes (optional)
                </label>
                <textarea
                  id="team-description-input"
                  name="teamDescription"
                  rows={2}
                  value={teamDescription}
                  onChange={(e) => setTeamDescription(e.target.value)}
                  placeholder="Key objectives, shift coverage, or responsibilities..."
                  className="w-full rounded-xl border border-[#1E222B] bg-[#07080B] p-3 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="team-status-select" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
                    Team Status
                  </label>
                  <select
                    id="team-status-select"
                    name="teamStatus"
                    value={teamStatus}
                    onChange={(e) => setTeamStatus(e.target.value as TeamStatus)}
                    className="h-10 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3 text-base text-white outline-none transition focus:border-white/50 sm:text-xs"
                  >
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">Team Accent</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(Object.keys(ACCENT_STYLES) as TeamAccent[]).map((key) => {
                      const st = ACCENT_STYLES[key];
                      const selected = teamAccent === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setTeamAccent(key)}
                          title={st.label}
                          aria-label={`${st.label} team color`}
                          className={`flex h-10 items-center justify-center rounded-xl border transition ${
                            selected
                              ? 'border-white/60 bg-[#161A25]'
                              : 'border-[#1E222B] bg-[#07080B] hover:border-[#343A4A]'
                          }`}
                        >
                          <span className={`h-3 w-3 rounded-full ${st.dot}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                {modalMode === 'edit' && editingTeam && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveTeam(editingTeam.id)}
                    aria-label="Delete team"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-200 transition hover:bg-red-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="h-11 flex-1 rounded-full border border-[#222631] text-sm font-medium text-white transition hover:bg-[#13161E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTeam}
                  className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  {savingTeam ? 'Saving...' : modalMode === 'create' ? 'Create Team' : 'Save Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
