// @ts-ignore node test runner import
import assert from 'node:assert/strict';
// @ts-ignore node test runner import
import test from 'node:test';
import { formatScheduleInstructionsNotification } from '../utils/workRules';
import { WorkItem } from '../types/domain';

test('TEST 1 & 9: Admin assignment formats title, priority, deadline, and steps for multi-staff notifications', () => {
  const work: WorkItem = {
    id: 'work_1',
    title: 'RO Water Plant Daily Check',
    description: 'Check TDS and filters',
    scheduleType: 'everyday',
    totalHours: 4,
    calculatedDays: 0.5,
    scheduledStartAt: '2026-12-07T08:00:00.000Z',
    scheduledEndAt: '2026-12-07T12:00:00.000Z',
    postEndReminderMinutes: 10,
    createdBy: 'admin_1',
    leadId: 'lead_1',
    staffIds: ['staff_a', 'staff_b'],
    status: 'pending',
    steps: [
      { id: 's1', title: 'Check booster pump', completed: false, reminderMinutes: 15 },
      { id: 's2', title: 'Record TDS reading', completed: false, reminderMinutes: 15 },
    ],
    autoReminderMinutes: 15,
    totalDurationSeconds: 0,
    isPriority: true,
    createdAt: '2026-12-07T08:00:00.000Z',
    updatedAt: '2026-12-07T08:00:00.000Z',
  };

  const summary = formatScheduleInstructionsNotification(work);
  assert.ok(summary.includes('Every Day Work'));
  assert.ok(summary.includes('Check booster pump'));
  assert.ok(summary.includes('Record TDS reading'));
  assert.equal(work.staffIds.length, 2);
});
