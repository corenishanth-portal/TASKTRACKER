import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkSummary,
  evaluateWorkTiming,
  getRecentWorkItems,
  nextWorkStatus,
  type HomeWorkspaceState,
} from './workTypes';

test('nextWorkStatus cycles pending -> in_progress -> completed -> pending', () => {
  assert.equal(nextWorkStatus('pending'), 'in_progress');
  assert.equal(nextWorkStatus('in_progress'), 'completed');
  assert.equal(nextWorkStatus('completed'), 'pending');
});

test('computeWorkSummary, evaluateWorkTiming, and getRecentWorkItems track timing and recency', () => {
  const nowMs = new Date('2026-12-27T12:00:00.000Z').getTime();
  const workspace: HomeWorkspaceState = {
    titles: [
      {
        id: 't1',
        name: 'Site Prep',
        description: '',
        accent: 'cyan',
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:00:00.000Z',
      },
      {
        id: 't2',
        name: 'Delivery',
        description: '',
        accent: 'indigo',
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:05:00.000Z',
      },
    ],
    items: [
      {
        id: 'w1',
        titleId: 't1',
        workName: 'Completed on time task',
        details: '',
        status: 'completed',
        priority: 'low',
        assignedToEmail: null,
        dueDate: null,
        startAt: '2026-12-27T09:00:00.000Z',
        dueAt: '2026-12-27T11:00:00.000Z',
        completedAt: '2026-12-27T10:45:00.000Z',
        autoComplete: false,
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:00:00.000Z',
        updatedAt: '2026-12-27T10:45:00.000Z',
      },
      {
        id: 'w2',
        titleId: 't2',
        workName: 'Active overdue task',
        details: '',
        status: 'in_progress',
        priority: 'high',
        assignedToEmail: 'admin@corp.com',
        dueDate: '2026-12-27',
        startAt: '2026-12-27T08:00:00.000Z',
        dueAt: '2026-12-27T11:30:00.000Z',
        completedAt: null,
        autoComplete: false,
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:15:00.000Z',
        updatedAt: '2026-12-27T11:00:00.000Z',
      },
    ],
  };

  const summary = computeWorkSummary(workspace, nowMs);
  assert.equal(summary.totalTitles, 2);
  assert.equal(summary.totalWorks, 2);
  assert.equal(summary.pendingCount, 0);
  assert.equal(summary.inProgressCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.timedCount, 2);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.onTimeCompletedCount, 1);

  assert.equal(evaluateWorkTiming(workspace.items[0], nowMs).kind, 'completed_on_time');
  assert.equal(evaluateWorkTiming(workspace.items[1], nowMs).kind, 'overdue');

  const recent = getRecentWorkItems(workspace, 1);
  assert.equal(recent.length, 1);
  assert.equal(recent[0].id, 'w2');
});
