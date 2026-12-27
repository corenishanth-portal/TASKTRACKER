export type TitleAccent = 'cyan' | 'indigo' | 'emerald' | 'amber';
export type WorkStatus = 'pending' | 'in_progress' | 'completed';
export type WorkPriority = 'low' | 'medium' | 'high';

export interface WorkTitle {
  id: string;
  name: string;
  description: string;
  accent: TitleAccent;
  createdByEmail: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  titleId: string;
  workName: string;
  details: string;
  status: WorkStatus;
  priority: WorkPriority;
  assignedToEmail: string | null;
  dueDate: string | null;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface HomeWorkspaceState {
  titles: WorkTitle[];
  items: WorkItem[];
}

export interface WorkSummary {
  totalTitles: number;
  totalWorks: number;
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
}

export function nextWorkStatus(status: WorkStatus): WorkStatus {
  if (status === 'pending') return 'in_progress';
  if (status === 'in_progress') return 'completed';
  return 'pending';
}

export function computeWorkSummary(workspace: HomeWorkspaceState): WorkSummary {
  let pendingCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;

  for (const item of workspace.items) {
    if (item.status === 'pending') pendingCount += 1;
    else if (item.status === 'in_progress') inProgressCount += 1;
    else completedCount += 1;
  }

  return {
    totalTitles: workspace.titles.length,
    totalWorks: workspace.items.length,
    pendingCount,
    inProgressCount,
    completedCount,
  };
}

export function getRecentWorkItems(workspace: HomeWorkspaceState, limit = 8): WorkItem[] {
  return [...workspace.items]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit);
}
