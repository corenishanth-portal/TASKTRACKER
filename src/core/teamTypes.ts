import { isValidEmail, normalizeEmail } from './authEngine.ts';
import type { WorkItem } from './workTypes.ts';

export type TeamStatus = 'active' | 'on_hold';
export type TeamAccent = 'cyan' | 'indigo' | 'emerald' | 'amber';

export interface WorkTeam {
  id: string;
  name: string;
  department: string;
  description: string;
  teamLeadEmail: string;
  memberEmails: string[];
  status: TeamStatus;
  accent: TeamAccent;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamFormInput {
  name: string;
  department: string;
  description?: string;
  teamLeadEmail: string;
  memberEmails: string[];
  status?: TeamStatus;
  accent?: TeamAccent;
}

export interface ValidatedTeamInput {
  name: string;
  department: string;
  description: string;
  teamLeadEmail: string;
  memberEmails: string[];
  status: TeamStatus;
  accent: TeamAccent;
}

export interface TeamSummary {
  totalTeams: number;
  activeTeams: number;
  onHoldTeams: number;
  uniqueStaffCount: number;
}

export function isValidTeamStatus(status: unknown): status is TeamStatus {
  return status === 'active' || status === 'on_hold';
}

export function isValidTeamAccent(accent: unknown): accent is TeamAccent {
  return accent === 'cyan' || accent === 'indigo' || accent === 'emerald' || accent === 'amber';
}

/** Validates and normalizes required and optional fields when creating or updating a team. */
export function validateTeamInput(input: TeamFormInput): ValidatedTeamInput {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error('Team name must be between 2 and 80 characters.');
  }

  const department = input.department.trim();
  if (department.length < 2 || department.length > 80) {
    throw new Error('Department must be between 2 and 80 characters.');
  }

  const teamLeadEmail = normalizeEmail(input.teamLeadEmail ?? '');
  if (!isValidEmail(teamLeadEmail)) {
    throw new Error('Select a valid Team Lead.');
  }

  const seen = new Set<string>();
  const memberEmails: string[] = [];
  for (const rawEmail of input.memberEmails ?? []) {
    const normalized = normalizeEmail(rawEmail);
    if (!normalized) continue;
    if (!isValidEmail(normalized)) {
      throw new Error(`Invalid staff email: ${rawEmail}`);
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      memberEmails.push(normalized);
    }
  }

  if (memberEmails.length === 0) {
    throw new Error('Select at least 1 Staff member for this team.');
  }

  const description = (input.description ?? '').trim().slice(0, 280);
  const status: TeamStatus = isValidTeamStatus(input.status) ? input.status : 'active';
  const accent: TeamAccent = isValidTeamAccent(input.accent) ? input.accent : 'cyan';

  return {
    name,
    department,
    description,
    teamLeadEmail,
    memberEmails,
    status,
    accent,
  };
}

/** Computes aggregate counts across all teams. */
export function computeTeamSummary(teams: ReadonlyArray<WorkTeam>): TeamSummary {
  let activeTeams = 0;
  let onHoldTeams = 0;
  const uniqueStaff = new Set<string>();

  for (const team of teams) {
    if (team.status === 'active') {
      activeTeams += 1;
    } else {
      onHoldTeams += 1;
    }
    if (team.teamLeadEmail) {
      uniqueStaff.add(team.teamLeadEmail);
    }
    for (const email of team.memberEmails) {
      uniqueStaff.add(email);
    }
  }

  return {
    totalTeams: teams.length,
    activeTeams,
    onHoldTeams,
    uniqueStaffCount: uniqueStaff.size,
  };
}

/** Counts pending/in-progress and completed works assigned to the team's lead or staffs. */
export function summarizeTeamWork(
  team: WorkTeam,
  items: ReadonlyArray<WorkItem>,
): { openWorks: number; completedWorks: number } {
  const roster = new Set<string>([team.teamLeadEmail, ...team.memberEmails]);
  let openWorks = 0;
  let completedWorks = 0;

  for (const item of items) {
    if (!item.assignedToEmail || !roster.has(item.assignedToEmail)) {
      continue;
    }
    if (item.status === 'completed') {
      completedWorks += 1;
    } else {
      openWorks += 1;
    }
  }

  return { openWorks, completedWorks };
}
