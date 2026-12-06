import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { UserProfile, WorkItem } from '../types/domain';
import {
  formatDurationSeconds,
  formatScheduleTypeLabel,
  getLiveElapsedSeconds,
  getWorkStepProgress,
} from '../utils/workRules';

function csvEscape(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportWorksToCsv(
  works: WorkItem[],
  users: UserProfile[],
): Promise<void> {
  const userMap = new Map(users.map((u) => [u.uid, u]));
  const headers = [
    'Work ID',
    'Title',
    'Schedule Type',
    'Status',
    'Priority',
    'Hours',
    'Days',
    'Lead',
    'Assigned Staff',
    'Step Progress',
    'Tracked Duration',
    'Started At',
    'Completed At',
  ];

  const rows = works.map((w) => {
    const lead = userMap.get(w.leadId)?.name || w.leadId;
    const staffNames = w.staffIds
      .map((id) => userMap.get(id)?.name || id)
      .join('; ');
    const progress = getWorkStepProgress(w);
    const elapsed = formatDurationSeconds(getLiveElapsedSeconds(w));
    return [
      w.id,
      w.title,
      formatScheduleTypeLabel(w.scheduleType),
      w.status,
      w.isPriority ? 'Yes' : 'No',
      w.totalHours,
      w.calculatedDays,
      lead,
      staffNames,
      `${progress.completedSteps}/${progress.totalSteps} (${progress.pct}%)`,
      elapsed,
      w.startedAt || '',
      w.completedAt || '',
    ]
      .map(csvEscape)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const file = new ExpoFile(Paths.cache, `tasktrack_report_${Date.now()}.csv`);
  file.write(csvContent);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export TaskTrack Report',
    });
  }
}
