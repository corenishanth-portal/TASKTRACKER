import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkSummary,
  getRecentWorkItems,
  nextWorkStatus,
  type HomeWorkspaceState,
} from './workTypes';

test('nextWorkStatus cycles pending -> in_progress -> completed -> pending', () => {
  assert.equal(nextWorkStatus('pending'), 'in_progress');
  assert.equal(nextWorkStatus('in_progress'), 'completed');
  assert.equal(nextWorkStatus('completed'), 'pending');
});

test('computeWorkSummary and getRecentWorkItems aggregate titles, counts, and recency', () => {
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
        name: 'Finance',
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
        workName: 'Old task',
        details: '',
        status: 'completed',
        priority: 'low',
        assignedToEmail: null,
        dueDate: null,
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:00:00.000Z',
        updatedAt: '2026-12-25T10:10:00.000Z',
      },
      {
        id: 'w2',
        titleId: 't2',
        workName: 'Newest task',
        details: '',
        status: 'in_progress',
        priority: 'high',
        assignedToEmail: 'admin@corp.com',
        dueDate: '2026-12-30',
        createdByEmail: 'admin@corp.com',
        createdAt: '2026-12-25T10:15:00.000Z',
        updatedAt: '2026-12-25T11:00:00.000Z',
      },
    ],
  };

  const summary = computeWorkSummary(workspace);
  assert.equal(summary.totalTitles, 2);
  assert.equal(summary.totalWorks, 2);
  assert.equal(summary.pendingCount, 0);
  assert.equal(summary.inProgressCount, 1);
  assert.equal(summary.completedCount, 1);

  const recent = getRecentWorkItems(workspace, 1);
  assert.equal(recent.length, 1);
  assert.equal(recent[0].id, 'w2');
});
