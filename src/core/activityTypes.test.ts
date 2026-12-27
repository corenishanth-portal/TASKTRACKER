import test from 'node:test';
import assert from 'node:assert/strict';
import { computeActivityStats, type ActivityLogEntry } from './activityTypes';

test('computeActivityStats counts work, team, staff, and timed auto-completion events', () => {
  const logs: ActivityLogEntry[] = [
    {
      id: 'act_1',
      category: 'work',
      action: 'work_auto_completed',
      summary: 'Auto-completed timed task',
      entityType: 'work_item',
      entityId: 'w1',
      entityName: 'Task 1',
      actorEmail: 'system',
      actorName: 'Timing Engine',
      actorRole: 'super_admin',
      targetEmail: null,
      createdAt: '2026-12-27T10:00:00.000Z',
    },
    {
      id: 'act_2',
      category: 'team',
      action: 'team_created',
      summary: 'Created team Alpha',
      entityType: 'team',
      entityId: 't1',
      entityName: 'Alpha',
      actorEmail: 'admin@corp.com',
      actorName: 'Admin',
      actorRole: 'admin',
      targetEmail: null,
      createdAt: '2026-12-27T10:01:00.000Z',
    },
    {
      id: 'act_3',
      category: 'staff',
      action: 'staff_authorized',
      summary: 'Authorized lead@corp.com as Lead',
      entityType: 'staff',
      entityId: 'lead@corp.com',
      entityName: 'lead@corp.com',
      actorEmail: 'admin@corp.com',
      actorName: 'Admin',
      actorRole: 'admin',
      targetEmail: 'lead@corp.com',
      createdAt: '2026-12-27T10:02:00.000Z',
    },
  ];

  const stats = computeActivityStats(logs);
  assert.equal(stats.totalEvents, 3);
  assert.equal(stats.workEvents, 1);
  assert.equal(stats.teamEvents, 1);
  assert.equal(stats.staffEvents, 1);
  assert.equal(stats.autoCompletedEvents, 1);
});
