export type ActivityCategory = 'work' | 'title' | 'team' | 'staff' | 'auth';

export interface ActivityLogEntry {
  id: string;
  category: ActivityCategory;
  action: string;
  summary: string;
  entityType: string;
  entityId: string | null;
  entityName: string | null;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  targetEmail: string | null;
  createdAt: string;
}

export interface ActivityStats {
  totalEvents: number;
  workEvents: number;
  teamEvents: number;
  staffEvents: number;
  autoCompletedEvents: number;
}

/** Computes aggregate counts for rendered database activity logs. */
export function computeActivityStats(logs: ReadonlyArray<ActivityLogEntry>): ActivityStats {
  let workEvents = 0;
  let teamEvents = 0;
  let staffEvents = 0;
  let autoCompletedEvents = 0;

  for (const log of logs) {
    if (log.category === 'work' || log.category === 'title') {
      workEvents += 1;
    } else if (log.category === 'team') {
      teamEvents += 1;
    } else if (log.category === 'staff') {
      staffEvents += 1;
    }
    if (log.action === 'work_auto_completed') {
      autoCompletedEvents += 1;
    }
  }

  return {
    totalEvents: logs.length,
    workEvents,
    teamEvents,
    staffEvents,
    autoCompletedEvents,
  };
}
