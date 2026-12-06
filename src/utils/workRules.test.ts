import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWorkScheduleStaffStatus,
  buildStaffPerformanceStats,
  calculateDaysFromHours,
  categorizeWorks,
  computeWorkingEndTime,
  detachDeletedUserFromWorks,
  filterUsersByStaffCategory,
  findAutoReminderTriggers,
  findEndTimeAlarmWorks,
  findPostEndGentleReminders,
  formatDurationSeconds,
  formatScheduleInstructionsNotification,
  formatScheduleTypeLabel,
  generateWorksCsv,
  getLiveElapsedSeconds,
  getWorkStepProgress,
  hasDuplicateMemberEmail,
  reconcileStaffStatusAfterWorkChange,
  scopeWorksForUser,
} from './workRules';
import { UserProfile, WorkItem } from '../types/domain';

const NOW = new Date('2026-12-05T12:00:00Z').getTime();

const admin: UserProfile = {
  uid: 'admin_1',
  name: 'Nishanth',
  email: 'nishanth@tasktrack.app',
  phone: '+91 9876543210',
  role: 'admin',
  staffStatus: 'active',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const lead1: UserProfile = {
  uid: 'lead_1',
  name: 'Priya',
  email: 'priya@tasktrack.app',
  phone: '+91 9876500001',
  role: 'lead',
  staffStatus: 'on_duty',
  isNextImportantLead: true,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const staff1: UserProfile = {
  uid: 'staff_1',
  name: 'Karthik',
  email: 'karthik@tasktrack.app',
  phone: '+91 9876500002',
  role: 'staff',
  staffStatus: 'active',
  leadId: 'lead_1',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const staff2: UserProfile = {
  uid: 'staff_2',
  name: 'Divya',
  email: 'divya@tasktrack.app',
  phone: '+91 9876500003',
  role: 'staff',
  staffStatus: 'active',
  leadId: 'lead_1',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const works: WorkItem[] = [
  {
    id: 'w1',
    title: 'Server Rack Setup',
    description: 'Patch & test rack',
    scheduleType: 'instant',
    totalHours: 16,
    calculatedDays: 2,
    scheduledStartAt: new Date(NOW - 45 * 60 * 1000).toISOString(),
    scheduledEndAt: new Date(NOW + 5 * 60 * 60 * 1000).toISOString(),
    postEndReminderMinutes: 10,
    createdBy: 'admin_1',
    leadId: 'lead_1',
    staffIds: ['staff_1'],
    status: 'ongoing',
    steps: [
      { id: 's1', title: 'Mount switches', inchargeId: 'staff_1', inchargeName: 'Karthik', completed: true, reminderMinutes: 15 },
      { id: 's2', title: 'Terminate fiber', inchargeId: 'staff_2', inchargeName: 'Divya', completed: false, reminderMinutes: 30 },
    ],
    autoReminderMinutes: 30,
    startedAt: new Date(NOW - 45 * 60 * 1000).toISOString(), // 45m ago
    totalDurationSeconds: 120,
    isPriority: true,
    createdAt: '2026-12-05T10:00:00Z',
    updatedAt: '2026-12-05T11:15:00Z',
  },
  {
    id: 'w2',
    title: 'Safety Check',
    description: 'Exit signs check',
    scheduleType: 'everyday',
    totalHours: 4,
    calculatedDays: 0.5,
    postEndReminderMinutes: 15,
    createdBy: 'lead_1',
    leadId: 'lead_1',
    staffIds: ['staff_2'],
    status: 'completed',
    steps: [{ id: 's3', title: 'Tag doors', completed: true, reminderMinutes: 20 }],
    autoReminderMinutes: 20,
    completedAt: '2026-12-05T09:00:00Z',
    totalDurationSeconds: 3665,
    isPriority: false,
    createdAt: '2026-12-04T10:00:00Z',
    updatedAt: '2026-12-05T09:00:00Z',
  },
  {
    id: 'w3',
    title: 'UPS Calibration',
    description: 'Load check',
    scheduleType: 'upcoming',
    totalHours: 8,
    calculatedDays: 1,
    scheduledEndAt: new Date(NOW - 25 * 60 * 1000).toISOString(), // ended 25m ago!
    postEndReminderMinutes: 10,
    createdBy: 'admin_1',
    leadId: 'lead_2',
    staffIds: ['staff_1'],
    status: 'pending',
    steps: [{ id: 's4', title: 'Connect meter', completed: false, reminderMinutes: 20 }],
    autoReminderMinutes: 20,
    totalDurationSeconds: 0,
    isPriority: false,
    createdAt: '2026-12-05T11:00:00Z',
    updatedAt: '2026-12-05T11:00:00Z',
  },
];

test('formatDurationSeconds and getLiveElapsedSeconds compute exact durations', () => {
  assert.equal(formatDurationSeconds(3665), '1h 01m 05s');
  assert.equal(getLiveElapsedSeconds(works[0], NOW), 120 + 45 * 60);
  assert.equal(getLiveElapsedSeconds(works[1], NOW), 3665);
});

test('calculateDaysFromHours and computeWorkingEndTime convert hours to days and fixed end timestamp', () => {
  const sum16 = calculateDaysFromHours(16);
  assert.equal(sum16.workDays, 2);
  assert.match(sum16.displayLabel, /2 working days/);

  const sum30 = calculateDaysFromHours(30);
  assert.equal(sum30.workDays, 3.75);
  assert.equal(sum30.fullCalendarDays, 1);
  assert.equal(sum30.remainingHours, 6);

  const endIso = computeWorkingEndTime('2026-12-05T10:00:00.000Z', 4);
  assert.equal(endIso, '2026-12-05T14:00:00.000Z');
  assert.equal(formatScheduleTypeLabel('instant'), 'Instant Work');
  assert.equal(formatScheduleTypeLabel('everyday'), 'Every Day Work');
  assert.equal(formatScheduleTypeLabel('upcoming'), 'Up-Coming Work');
});

test('formatScheduleInstructionsNotification includes schedule mode, hours, days, and all numbered instructions', () => {
  const msg = formatScheduleInstructionsNotification(works[0]);
  assert.match(msg, /Instant Work/);
  assert.match(msg, /16h \(2d\)/);
  assert.match(msg, /1\. Mount switches \[Karthik\]/);
  assert.match(msg, /2\. Terminate fiber \[Divya\]/);
});

test('getWorkStepProgress calculates step completion percentage', () => {
  const prog = getWorkStepProgress(works[0]);
  assert.equal(prog.completedSteps, 1);
  assert.equal(prog.totalSteps, 2);
  assert.equal(prog.pct, 50);
});

test('scopeWorksForUser and categorizeWorks split pending, ongoing, completed', () => {
  assert.equal(scopeWorksForUser(works, admin).length, 3);
  assert.equal(scopeWorksForUser(works, lead1).length, 2);
  assert.equal(scopeWorksForUser(works, staff1).length, 2);

  const cats = categorizeWorks(works);
  assert.equal(cats.pending.length, 1);
  assert.equal(cats.ongoing.length, 1);
  assert.equal(cats.completed.length, 1);
});

test('findAutoReminderTriggers detects ongoing work due for step reminder', () => {
  const triggers = findAutoReminderTriggers(works, NOW);
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].nextStepTitle, 'Terminate fiber');
  assert.deepEqual(triggers[0].targetStaffIds, ['staff_1']);
});

test('findEndTimeAlarmWorks fires once per uncompleted work past end time, and findPostEndGentleReminders repeats per postEndReminderMinutes', () => {
  const alarmWorks = findEndTimeAlarmWorks(works, NOW);
  assert.equal(alarmWorks.length, 1);
  assert.equal(alarmWorks[0].id, 'w3');

  // Once endAlarmTriggeredAt is marked at NOW-15m, single alarm does not re-fire,
  // while post-end gentle reminder triggers every 10m!
  const markedWork: WorkItem = {
    ...works[2],
    endAlarmTriggeredAt: new Date(NOW - 15 * 60 * 1000).toISOString(),
  };
  assert.equal(findEndTimeAlarmWorks([markedWork], NOW).length, 0);
  const gentle = findPostEndGentleReminders([markedWork], NOW);
  assert.equal(gentle.length, 1);
  assert.equal(gentle[0].id, 'w3');

  // If gentle reminder fired 3m ago, do not re-fire before 10m interval
  const recentlyReminded: WorkItem = {
    ...markedWork,
    lastPostEndReminderAt: new Date(NOW - 3 * 60 * 1000).toISOString(),
  };
  assert.equal(findPostEndGentleReminders([recentlyReminded], NOW).length, 0);
});

test('buildStaffPerformanceStats and generateWorksCsv omit money and format durations & schedule info', () => {
  const stats = buildStaffPerformanceStats([admin, lead1, staff1], works, NOW);
  assert.equal(stats.length, 2);
  const csv = generateWorksCsv(works, [admin, lead1, staff1, staff2], NOW);
  assert.match(csv, /Server Rack Setup/);
  assert.match(csv, /Instant Work/);
  assert.match(csv, /1h 01m 05s/);
  assert.match(csv, /Divya/);
  assert.equal(csv.includes('Budget'), false);
  assert.equal(csv.includes('Category'), false);
});

test('hasDuplicateMemberEmail, selective schedule status change, and deletion cleanup', () => {
  const roster = [admin, lead1, staff1, staff2];
  assert.equal(hasDuplicateMemberEmail(roster, 'KARTHIK@TASKTRACK.APP'), true);
  assert.equal(hasDuplicateMemberEmail(roster, 'karthik@tasktrack.app', 'staff_1'), false);

  const scheduled = applyWorkScheduleStaffStatus(roster, ['staff_1']);
  assert.equal(scheduled.find((u) => u.uid === 'admin_1')?.staffStatus, 'active');
  assert.equal(scheduled.find((u) => u.uid === 'staff_1')?.staffStatus, 'on_duty');
  assert.equal(scheduled.find((u) => u.uid === 'staff_2')?.staffStatus, 'active');

  const completedOnly = works.map((w) => ({ ...w, status: 'completed' as const }));
  const reconciled = reconcileStaffStatusAfterWorkChange(scheduled, completedOnly, ['staff_1']);
  assert.equal(reconciled.find((u) => u.uid === 'staff_1')?.staffStatus, 'active');

  const detached = detachDeletedUserFromWorks(works, 'staff_2', 'admin_1');
  assert.equal(detached[0].steps[1].inchargeId, undefined);
  assert.equal(detached[1].staffIds.includes('staff_2'), false);
});

test('filterUsersByStaffCategory separates teaching vs non-teaching staff and respects school hoursPerDay', () => {
  const teaching: UserProfile = { ...staff1, staffCategory: 'teaching' };
  const nonTeaching: UserProfile = { ...staff2, staffCategory: 'non_teaching' };
  const roster = [admin, teaching, nonTeaching];

  assert.equal(filterUsersByStaffCategory(roster, 'all').length, 3);
  assert.deepEqual(
    filterUsersByStaffCategory(roster, 'teaching').map((u) => u.uid),
    ['staff_1'],
  );
  assert.deepEqual(
    filterUsersByStaffCategory(roster, 'non_teaching').map((u) => u.uid),
    ['admin_1', 'staff_2'],
  );

  const sixHourShift = calculateDaysFromHours(12, 6);
  assert.equal(sixHourShift.workDays, 2);
  assert.match(sixHourShift.displayLabel, /6h\/day/);

  const sevenHourShift = calculateDaysFromHours(14, 7);
  assert.equal(sevenHourShift.workDays, 2);
  assert.match(sevenHourShift.displayLabel, /7h\/day/);
});
