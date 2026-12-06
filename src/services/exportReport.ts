import { Platform, Share } from 'react-native';
import { UserProfile, WorkItem } from '../types/domain';
import { generateWorksCsv } from '../utils/workRules';

export function downloadWorksCsv(works: WorkItem[], users: UserProfile[]): void {
  const csv = generateWorksCsv(works, users);
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    void Share.share({
      title: 'TaskTrack Work Duration Export',
      message: csv,
    }).catch(() => undefined);
    return;
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `tasktrack-works-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerPdfPrintReport(): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}
