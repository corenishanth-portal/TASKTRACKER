import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTeamSummary,
  summarizeTeamWork,
  validateTeamInput,
  type WorkTeam,
} from './teamTypes';
import type { WorkItem } from './workTypes';

test('validateTeamInput enforces required team name, department, lead, and non-empty staffs list', () => {
  assert.throws(
    () =>
      validateTeamInput({
        name: 'A',
        department: 'Operations',
        teamLeadEmail: 'lead@corp.com',
        memberEmails: ['emp@corp.com'],
      }),
    /Team name/i,
  );

  assert.throws(
    () =>
      validateTeamInput({
        name: 'North Squad',
        department: ' ',
        teamLeadEmail: 'lead@corp.com',
        memberEmails: ['emp@corp.com'],
      }),
    /Department/i,
  );

  assert.throws(
    () =>
      validateTeamInput({
        name: 'North Squad',
        department: 'Operations',
        teamLeadEmail: 'not-an-email',
        memberEmails: ['emp@corp.com'],
      }),
    /Team Lead/i,
  );

  assert.throws(
    () =>
      validateTeamInput({
        name: 'North Squad',
        department: 'Operations',
        teamLeadEmail: 'lead@corp.com',
        memberEmails: [],
      }),
    /at least 1 Staff/i,
  );

  const valid = validateTeamInput({
    name: '  North Squad  ',
    department: ' Site Ops ',
    description: '  Daily equipment checks  ',
    teamLeadEmail: 'LEAD@Corp.com ',
    memberEmails: ['EMP1@corp.com', 'emp1@corp.com', 'emp2@corp.com'],
    status: 'active',
    accent: 'emerald',
  });

  assert.equal(valid.name, 'North Squad');
  assert.equal(valid.department, 'Site Ops');
  assert.equal(valid.description, 'Daily equipment checks');
  assert.equal(valid.teamLeadEmail, 'lead@corp.com');
  assert.deepEqual(valid.memberEmails, ['emp1@corp.com', 'emp2@corp.com']);
  assert.equal(valid.status, 'active');
  assert.equal(valid.accent, 'emerald');
});

test('computeTeamSummary and summarizeTeamWork count status, unique staff, and assigned works', () => {
  const teams: WorkTeam[] = [
    {
      id: 'team_1',
      name: 'Alpha Crew',
      department: 'Operations',
      description: 'Core delivery',
      teamLeadEmail: 'lead@corp.com',
      memberEmails: ['emp1@corp.com', 'emp2@corp.com'],
      status: 'active',
      accent: 'cyan',
      createdByEmail: 'admin@corp.com',
      createdAt: '2026-12-27T08:00:00.000Z',
      updatedAt: '2026-12-27T08:00:00.000Z',
    },
    {
      id: 'team_2',
      name: 'Standby Crew',
      department: 'Maintenance',
      description: '',
      teamLeadEmail: 'lead@corp.com',
      memberEmails: ['emp2@corp.com'],
      status: 'on_hold',
      accent: 'amber',
      createdByEmail: 'admin@corp.com',
      createdAt: '2026-12-27T08:05:00.000Z',
      updatedAt: '2026-12-27T08:05:00.000Z',
    },
  ];

  const summary = computeTeamSummary(teams);
  assert.equal(summary.totalTeams, 2);
  assert.equal(summary.activeTeams, 1);
  assert.equal(summary.onHoldTeams, 1);
  assert.equal(summary.uniqueStaffCount, 3);

  const items: WorkItem[] = [
    {
      id: 'w1',
      titleId: 't1',
      workName: 'Task A',
      details: '',
      status: 'in_progress',
      priority: 'high',
      assignedToEmail: 'emp1@corp.com',
      dueDate: null,
      startAt: null,
      dueAt: null,
      completedAt: null,
      autoComplete: false,
      createdByEmail: 'admin@corp.com',
      createdAt: '2026-12-27T08:00:00.000Z',
      updatedAt: '2026-12-27T08:00:00.000Z',
    },
    {
      id: 'w2',
      titleId: 't1',
      workName: 'Task B',
      details: '',
      status: 'completed',
      priority: 'low',
      assignedToEmail: 'lead@corp.com',
      dueDate: null,
      startAt: null,
      dueAt: null,
      completedAt: null,
      autoComplete: false,
      createdByEmail: 'admin@corp.com',
      createdAt: '2026-12-27T08:00:00.000Z',
      updatedAt: '2026-12-27T08:00:00.000Z',
    },
    {
      id: 'w3',
      titleId: 't1',
      workName: 'Other Team Task',
      details: '',
      status: 'pending',
      priority: 'medium',
      assignedToEmail: 'outsider@corp.com',
      dueDate: null,
      startAt: null,
      dueAt: null,
      completedAt: null,
      autoComplete: false,
      createdByEmail: 'admin@corp.com',
      createdAt: '2026-12-27T08:00:00.000Z',
      updatedAt: '2026-12-27T08:00:00.000Z',
    },
  ];

  const workStats = summarizeTeamWork(teams[0], items);
  assert.equal(workStats.openWorks, 1);
  assert.equal(workStats.completedWorks, 1);
});
