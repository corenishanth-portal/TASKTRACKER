import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthUser,
  onAuthStateChanged,
  signInWithEmail,
  signInWithGoogle,
  signOutSupabase,
} from '../services/authService';
import {
  ActivityLog,
  AppLanguage,
  DomainPresetKey,
  NotificationItem,
  NotificationSettings,
  NotificationType,
  StaffCategory,
  StaffStatus,
  UserProfile,
  UserRole,
  WorkItem,
  WorkMessage,
  WorkScheduleType,
  WorkStatus,
} from '../types/domain';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  SEED_ACTIVITIES,
  SEED_MESSAGES,
  SEED_NOTIFICATIONS,
  SEED_USERS,
  SEED_WORKS,
} from '../data/seedData';
import { isSupabaseConfigured, supabase, testConnection } from '../services/supabase';
import {
  deleteUserProfile,
  fetchTeamProfiles,
  syncUserProfile,
} from '../services/staffService';
import {
  deleteActivity as deleteActivityInDb,
  deleteNotification as deleteNotificationInDb,
  deleteWork as deleteWorkInDb,
  deleteWorkMessage as deleteWorkMessageInDb,
  saveActivity as saveActivityInDb,
  saveNotification as saveNotificationInDb,
  saveWork as saveWorkInDb,
  saveWorkMessage as saveWorkMessageInDb,
  updateWorkFields as updateWorkFieldsInDb,
} from '../services/taskService';
import {
  dispatchEndTimeAlarm,
  dispatchGentleNotification,
  dispatchStrongVibrationReminder,
  registerMessagingServiceWorker,
} from '../services/notifications';
import {
  applyWorkScheduleStaffStatus,
  calculateDaysFromHours,
  computeWorkingEndTime,
  detachDeletedUserFromWorks,
  findAutoReminderTriggers,
  findEndTimeAlarmWorks,
  findPostEndGentleReminders,
  formatDurationSeconds,
  formatScheduleInstructionsNotification,
  getLiveElapsedSeconds,
  hasDuplicateMemberEmail,
  reconcileStaffStatusAfterWorkChange,
  scopeWorksForUser,
} from '../utils/workRules';
import { formatUserFriendlyError, isRateLimitError } from '../utils/apiResilience';

const STORAGE_KEY = 'tasktrack_work_tracker_v4';

interface PersistedState {
  users: UserProfile[];
  works: WorkItem[];
  messages: WorkMessage[];
  notifications: NotificationItem[];
  activities: ActivityLog[];
  activeDemoUid: string;
  domainPreset: DomainPresetKey;
  hoursPerDay: number;
  language: AppLanguage;
  theme: 'light' | 'dark';
  notificationSettings: NotificationSettings;
}

function loadInitialState(): PersistedState {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('tasktrack_work_tracker_v2');
      localStorage.removeItem('tasktrack_work_tracker_v3');
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (Array.isArray(parsed.users) && parsed.users.length > 0) {
          const mergedSettings: NotificationSettings = {
            ...DEFAULT_NOTIFICATION_SETTINGS,
            ...(parsed.notificationSettings || {}),
            enabledTypes: {
              ...DEFAULT_NOTIFICATION_SETTINGS.enabledTypes,
              ...(parsed.notificationSettings?.enabledTypes || {}),
            },
          };
          const hpd = parsed.hoursPerDay || 8;
          return {
            users: parsed.users.map((u) => ({
              ...u,
              staffCategory: u.staffCategory || 'non_teaching',
            })),
            works: (Array.isArray(parsed.works) ? parsed.works : []).map((w) => ({
              ...w,
              scheduleType: w.scheduleType || 'upcoming',
              totalHours: Number(w.totalHours) || 8,
              calculatedDays:
                w.calculatedDays ?? calculateDaysFromHours(w.totalHours || 8, hpd).workDays,
              postEndReminderMinutes: Number(w.postEndReminderMinutes) || 10,
              staffIds: Array.isArray(w.staffIds) ? w.staffIds : [],
              steps: Array.isArray(w.steps) ? w.steps : [],
              totalDurationSeconds: Number(w.totalDurationSeconds) || 0,
            })),
            messages: Array.isArray(parsed.messages) ? parsed.messages : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            activities: Array.isArray(parsed.activities) ? parsed.activities : [],
            activeDemoUid: parsed.activeDemoUid || 'admin_1',
            domainPreset: parsed.domainPreset || 'school',
            hoursPerDay: hpd,
            language: parsed.language || 'en',
            theme: parsed.theme || 'dark',
            notificationSettings: mergedSettings,
          };
        }
      }
    } catch {
      // Fallback to clean Superadmin-only state
    }
  }
  return {
    users: SEED_USERS,
    works: SEED_WORKS,
    messages: SEED_MESSAGES,
    notifications: SEED_NOTIFICATIONS,
    activities: SEED_ACTIVITIES,
    activeDemoUid: 'admin_1',
    domainPreset: 'school',
    hoursPerDay: 8,
    language: 'en',
    theme: 'dark',
    notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
  };
}

const uidGen = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function useTaskTrackStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [bellRingTrigger, setBellRingTrigger] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);
  const testedConnectionRef = useRef(false);
  const isRunningRemindersRef = useRef(false);

  const dismissApiError = useCallback(() => {
    setApiError(null);
  }, []);

  const reportSyncError = useCallback((error: unknown) => {
    const friendly = formatUserFriendlyError(error);
    setApiError((prev) => (prev === friendly ? prev : friendly));
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (state.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    void registerMessagingServiceWorker();
    const unsub = onAuthStateChanged((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user && !testedConnectionRef.current) {
        testedConnectionRef.current = true;
        void (async () => {
          const ok = await testConnection();
          if (!ok || !isSupabaseConfigured) return;
          try {
            const remoteUsers = await fetchTeamProfiles();
            const cleanEmail = (user.email || '').toLowerCase();
            const isSoleSuperadmin = cleanEmail === 'corenishanth@gmail.com';
            const matched = remoteUsers.find(
              (u) => u.email.toLowerCase() === cleanEmail,
            );
            if (!isSoleSuperadmin && !matched) {
              await signOutSupabase();
              setApiError(
                'Access denied: This account is not authorized. Please contact your Admin or Superadmin for workspace access.',
              );
              return;
            }
            if (remoteUsers.length > 0) {
              setState((prev) => ({
                ...prev,
                users: remoteUsers,
                activeDemoUid: matched?.uid || prev.activeDemoUid,
              }));
            }
          } catch {
            // Keep session if transient network error
          }
        })();
      }
    });
    return unsub;
  }, []);

  const currentUser: UserProfile = useMemo(() => {
    return (
      state.users.find((u) => u.uid === state.activeDemoUid) ||
      state.users[0] ||
      SEED_USERS[0]
    );
  }, [state.users, state.activeDemoUid]);

  const scopedWorks = useMemo(
    () => scopeWorksForUser(state.works, currentUser),
    [state.works, currentUser],
  );

  const scopedNotifications = useMemo(() => {
    if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
      return state.notifications;
    }
    return state.notifications.filter((n) => n.userId === currentUser.uid);
  }, [state.notifications, currentUser]);

  const unreadNotificationCount = useMemo(
    () => scopedNotifications.filter((n) => !n.read).length,
    [scopedNotifications],
  );

  const emitNotification = useCallback(
    (
      userId: string,
      type: NotificationType,
      title: string,
      body: string,
      workId?: string,
      options?: { vibrate?: boolean; alarm?: boolean },
    ) => {
      const notif: NotificationItem = {
        id: uidGen('notif'),
        userId,
        type,
        title,
        body,
        workId,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        if (!prev.notificationSettings.enabledTypes[type]) return prev;
        if (options?.alarm) {
          dispatchEndTimeAlarm(prev.notificationSettings, title, body);
        } else if (options?.vibrate) {
          dispatchStrongVibrationReminder(prev.notificationSettings, title, body);
        } else {
          dispatchGentleNotification(prev.notificationSettings, title, body);
        }
        return {
          ...prev,
          notifications: [notif, ...prev.notifications].slice(0, 140),
        };
      });
      setBellRingTrigger((c) => c + 1);
      if (authUser) {
        void saveNotificationInDb(notif).catch(reportSyncError);
      }
    },
    [authUser, reportSyncError],
  );

  const appendActivity = useCallback(
    (action: string, summary: string, workId?: string) => {
      const entry: ActivityLog = {
        id: uidGen('act'),
        actorId: currentUser.uid,
        actorName: currentUser.name,
        action,
        summary,
        workId,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        activities: [entry, ...prev.activities].slice(0, 140),
      }));
      if (authUser) {
        void saveActivityInDb(entry).catch(reportSyncError);
      }
    },
    [currentUser.uid, currentUser.name, authUser, reportSyncError],
  );

  // Automatic Step Reminders + Single End-Time Alarm + Post-End Gentle Vibration Reminders
  const runAutoStepReminders = useCallback(() => {
    if (isRunningRemindersRef.current) return 0;
    isRunningRemindersRef.current = true;
    try {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      let totalSent = 0;

      // 1. Regular in-progress step reminders
      const stepTriggers = state.notificationSettings.autoRemindersEnabled
        ? findAutoReminderTriggers(state.works, nowMs)
        : [];
      for (const trig of stepTriggers) {
        const nextStep = trig.work.steps.find((s) => !s.completed);
        const targets = new Set<string>(trig.targetStaffIds);
        if (nextStep?.inchargeId) targets.add(nextStep.inchargeId);

        for (const targetUid of targets) {
          emitNotification(
            targetUid,
            'step_reminder',
            `Auto Step Reminder: ${trig.work.title}`,
            `Next step pending: "${trig.nextStepTitle}".`,
            trig.work.id,
          );
        }
        totalSent += 1;
      }

      // 2. ONE End-Time Alarm when Fixed Working End Time expires & work is not completed
      const endAlarmWorks = findEndTimeAlarmWorks(state.works, nowMs);
      const adminUids = state.users.filter((u) => u.role === 'admin').map((u) => u.uid);
      for (const w of endAlarmWorks) {
        const targets = new Set<string>([...w.staffIds, w.leadId, ...adminUids]);
        for (const uid of targets) {
          emitNotification(
            uid,
            'end_alarm',
            `Working End Time Reached: ${w.title}`,
            `Scheduled ${w.totalHours}h (${w.calculatedDays}d) working window ended. Complete work or expect gentle vibration reminders every ${w.postEndReminderMinutes}m.`,
            w.id,
            { alarm: true },
          );
        }
        appendActivity(
          'end_alarm_triggered',
          `Fixed working end-time alarm triggered once for "${w.title}"`,
          w.id,
        );
        if (authUser) {
          void updateWorkFieldsInDb(w.id, { endAlarmTriggeredAt: nowIso }).catch(
            reportSyncError,
          );
        }
        totalSent += 1;
      }

      // 3. Post-End Automatic Gentle Reminders with Strong Vibrations at Admin interval
      const postEndWorks = state.notificationSettings.autoRemindersEnabled
        ? findPostEndGentleReminders(state.works, nowMs)
        : [];
      for (const w of postEndWorks) {
        const nextStep = w.steps.find((s) => !s.completed);
        const targets = new Set<string>([...w.staffIds, w.leadId]);
        if (nextStep?.inchargeId) targets.add(nextStep.inchargeId);

        for (const uid of targets) {
          emitNotification(
            uid,
            'step_reminder',
            `Gentle Reminder (Vibration): ${w.title}`,
            nextStep
              ? `Work past end time — remaining step: "${nextStep.title}". Please update once done.`
              : `Work past fixed end time — please mark Completed.`,
            w.id,
            { vibrate: true },
          );
        }
        if (authUser) {
          void updateWorkFieldsInDb(w.id, { lastPostEndReminderAt: nowIso }).catch(
            reportSyncError,
          );
        }
        totalSent += 1;
      }

      if (stepTriggers.length > 0 || endAlarmWorks.length > 0 || postEndWorks.length > 0) {
        const stepIds = new Set(stepTriggers.map((t) => t.work.id));
        const alarmIds = new Set(endAlarmWorks.map((w) => w.id));
        const postIds = new Set(postEndWorks.map((w) => w.id));

        setState((prev) => ({
          ...prev,
          works: prev.works.map((w) => ({
            ...w,
            lastAutoReminderAt: stepIds.has(w.id) ? nowIso : w.lastAutoReminderAt,
            endAlarmTriggeredAt: alarmIds.has(w.id) ? nowIso : w.endAlarmTriggeredAt,
            lastPostEndReminderAt: postIds.has(w.id) ? nowIso : w.lastPostEndReminderAt,
          })),
        }));
      }

      return totalSent;
    } finally {
      isRunningRemindersRef.current = false;
    }
  }, [
    state.notificationSettings.autoRemindersEnabled,
    state.works,
    state.users,
    emitNotification,
    appendActivity,
    authUser,
    reportSyncError,
  ]);

  const runAutoRemindersRef = useRef(runAutoStepReminders);
  runAutoRemindersRef.current = runAutoStepReminders;

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      runAutoRemindersRef.current();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const switchDemoUser = useCallback((uid: string) => {
    setState((prev) => ({ ...prev, activeDemoUid: uid }));
  }, []);

  const reconcileSignedInUser = useCallback(
    async (user: AuthUser): Promise<UserProfile> => {
      const cleanEmail = (user.email || '').toLowerCase();
      let remoteUsers = state.users;
      if (isSupabaseConfigured) {
        remoteUsers = await fetchTeamProfiles();
      }

      const matched = remoteUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail,
      );
      const isSoleSuperadmin = cleanEmail === 'corenishanth@gmail.com';

      if (!isSoleSuperadmin && !matched) {
        await signOutSupabase().catch(() => undefined);
        throw new Error(
          'Access denied: This account is not authorized. Please contact your Admin or Superadmin for workspace access.',
        );
      }

      const now = new Date().toISOString();
      const profile: UserProfile = matched
        ? {
            ...matched,
            uid: matched.uid,
            name: matched.name || user.displayName || 'Team Member',
            email: cleanEmail || matched.email,
            avatarUrl: matched.avatarUrl || user.photoUrl || undefined,
            role: isSoleSuperadmin ? 'superadmin' : matched.role,
            updatedAt: now,
          }
        : {
            uid: user.uid,
            name: user.displayName || 'Nishanth V',
            email: cleanEmail,
            phone: '+91 98400 11001',
            role: 'superadmin',
            staffStatus: 'active',
            staffCategory: 'non_teaching',
            department: 'School Campus HQ',
            avatarUrl: user.photoUrl || undefined,
            createdAt: now,
            updatedAt: now,
          };

      if (!matched) {
        setState((prev) => ({
          ...prev,
          users: [...prev.users, profile],
          activeDemoUid: profile.uid,
        }));
      } else if (matched.uid !== user.uid) {
        const oldUid = matched.uid;
        const remapUid = (id?: string) => (id === oldUid ? user.uid : id);
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.uid === oldUid ? profile : { ...u, leadId: remapUid(u.leadId) },
          ),
          works: prev.works.map((w) => ({
            ...w,
            createdBy: remapUid(w.createdBy) || w.createdBy,
            leadId: remapUid(w.leadId) || w.leadId,
            staffIds: w.staffIds.map((id) => (id === oldUid ? user.uid : id)),
            steps: w.steps.map((s) => ({
              ...s,
              inchargeId: remapUid(s.inchargeId),
            })),
          })),
          messages: prev.messages.map((m) => ({
            ...m,
            senderId: remapUid(m.senderId) || m.senderId,
            recipientId: remapUid(m.recipientId),
          })),
          notifications: prev.notifications.map((n) => ({
            ...n,
            userId: remapUid(n.userId) || n.userId,
          })),
          activities: prev.activities.map((a) => ({
            ...a,
            actorId: remapUid(a.actorId) || a.actorId,
          })),
          activeDemoUid: user.uid,
        }));
      } else {
        setState((prev) => ({ ...prev, activeDemoUid: matched.uid }));
      }

      await syncUserProfile(profile).catch(reportSyncError);
      return profile;
    },
    [state.users, reportSyncError],
  );

  const handleGoogleSignIn = useCallback(async () => {
    const user = await signInWithGoogle();
    return reconcileSignedInUser(user);
  }, [reconcileSignedInUser]);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string) => {
      const user = await signInWithEmail(email, password);
      return reconcileSignedInUser(user);
    },
    [reconcileSignedInUser],
  );

  const handleGoogleSignOut = useCallback(async () => {
    await signOutSupabase();
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const toggleLanguage = useCallback(() => {
    setState((prev) => ({ ...prev, language: prev.language === 'en' ? 'ta' : 'en' }));
  }, []);

  const setDomainPreset = useCallback((domainPreset: DomainPresetKey) => {
    setState((prev) => ({ ...prev, domainPreset }));
  }, []);

  const setHoursPerDay = useCallback((hoursPerDay: number) => {
    const safeHpd = Math.max(1, Math.min(24, Number(hoursPerDay) || 8));
    setState((prev) => ({
      ...prev,
      hoursPerDay: safeHpd,
      works: prev.works.map((w) => ({
        ...w,
        calculatedDays: calculateDaysFromHours(w.totalHours, safeHpd).workDays,
      })),
    }));
  }, []);

  // --- Full Admin Staff & Lead CRUD ---
  const addTeamMember = useCallback(
    (input: {
      name: string;
      email: string;
      phone: string;
      role: UserRole;
      staffStatus?: StaffStatus;
      staffCategory?: StaffCategory;
      department?: string;
      leadId?: string;
      avatarUrl?: string;
      isNextImportantLead?: boolean;
    }): { ok: boolean; member?: UserProfile; error?: string } => {
      const cleanName = input.name.trim();
      const cleanEmail = input.email.trim().toLowerCase();
      const cleanPhone = input.phone.trim();

      if (!cleanName || !cleanEmail.includes('@') || !cleanPhone) {
        return {
          ok: false,
          error: 'Enter a valid Name, Phone Number, and Google Sign-In Mail ID.',
        };
      }
      const isCallerSuperadmin =
        currentUser.email.toLowerCase() === 'corenishanth@gmail.com' ||
        currentUser.role === 'superadmin';
      if (input.role === 'superadmin') {
        return {
          ok: false,
          error: 'Only corenishanth@gmail.com can hold the Superadmin role.',
        };
      }
      if (!isCallerSuperadmin && input.role === 'admin') {
        return {
          ok: false,
          error: 'Only Superadmin (corenishanth@gmail.com) can add Admin accounts.',
        };
      }
      if (hasDuplicateMemberEmail(state.users, cleanEmail)) {
        return {
          ok: false,
          error: `A member with Google Sign-In Mail ID "${cleanEmail}" already exists.`,
        };
      }

      const now = new Date().toISOString();
      const makeLead = input.role === 'lead' && Boolean(input.isNextImportantLead);
      const resolvedCategory: StaffCategory = input.staffCategory || 'teaching';
      const member: UserProfile = {
        uid: uidGen(input.role === 'lead' ? 'lead' : input.role === 'admin' ? 'admin' : 'staff'),
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: input.role,
        staffStatus: input.staffStatus || 'active',
        staffCategory: resolvedCategory,
        isNextImportantLead: makeLead,
        leadId: input.leadId,
        avatarUrl: input.avatarUrl,
        department:
          input.department?.trim() ||
          (resolvedCategory === 'teaching' ? 'Primary & High Faculty' : 'Campus Utility & Maintenance'),
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        users: [
          member,
          ...prev.users.map((u) => (makeLead ? { ...u, isNextImportantLead: false } : u)),
        ],
      }));

      appendActivity(
        'member_added',
        `Added ${member.name} (${resolvedCategory === 'teaching' ? 'Teaching' : 'Non-Teaching'} · ${member.role.toUpperCase()} · ${member.email})`,
      );
      if (authUser) {
        void syncUserProfile(member).catch(reportSyncError);
      }
      return { ok: true, member };
    },
    [state.users, appendActivity, authUser, reportSyncError],
  );

  const updateTeamMember = useCallback(
    (
      uid: string,
      patch: {
        name?: string;
        email?: string;
        phone?: string;
        role?: UserRole;
        staffStatus?: StaffStatus;
        staffCategory?: StaffCategory;
        department?: string;
        leadId?: string;
        avatarUrl?: string;
        isNextImportantLead?: boolean;
      },
    ): { ok: boolean; error?: string } => {
      const target = state.users.find((u) => u.uid === uid);
      if (!target) return { ok: false, error: 'Member not found.' };

      if (patch.email !== undefined) {
        const cleanEmail = patch.email.trim().toLowerCase();
        if (!cleanEmail.includes('@')) {
          return { ok: false, error: 'Enter a valid Google Sign-In Mail ID.' };
        }
        if (hasDuplicateMemberEmail(state.users, cleanEmail, uid)) {
          return { ok: false, error: `Mail ID "${cleanEmail}" already belongs to another member.` };
        }
      }

      const now = new Date().toISOString();
      let updatedProfile: UserProfile | null = null;

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (patch.isNextImportantLead && u.uid !== uid) {
            return { ...u, isNextImportantLead: false };
          }
          if (u.uid !== uid) return u;
          const nextRole = patch.role ?? u.role;
          updatedProfile = {
            ...u,
            ...patch,
            name: patch.name !== undefined ? patch.name.trim() : u.name,
            email: patch.email !== undefined ? patch.email.trim().toLowerCase() : u.email,
            phone: patch.phone !== undefined ? patch.phone.trim() : u.phone,
            department:
              patch.department !== undefined ? patch.department.trim() : u.department,
            isNextImportantLead:
              nextRole === 'lead'
                ? patch.isNextImportantLead ?? u.isNextImportantLead
                : false,
            updatedAt: now,
          };
          return updatedProfile;
        }),
      }));

      if (patch.isNextImportantLead) {
        appendActivity('lead_promoted', `Changed Next-Important Lead to ${target.name}`);
        emitNotification(
          uid,
          'lead_promoted',
          'Set as Next-Important Lead',
          'Superadmin designated you as the Next-Important Lead.',
        );
      } else {
        appendActivity('member_updated', `Updated details/status for ${patch.name || target.name}`);
      }

      if (authUser && updatedProfile) {
        void syncUserProfile(updatedProfile).catch(reportSyncError);
      }
      return { ok: true };
    },
    [state.users, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const setNextImportantLead = useCallback(
    (uid: string | null) => {
      const now = new Date().toISOString();
      const target = uid ? state.users.find((u) => u.uid === uid) : null;

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (uid && u.uid === uid) {
            return {
              ...u,
              role: u.role === 'admin' ? 'admin' : 'lead',
              isNextImportantLead: true,
              updatedAt: now,
            };
          }
          return u.isNextImportantLead
            ? { ...u, isNextImportantLead: false, updatedAt: now }
            : u;
        }),
      }));

      if (target) {
        appendActivity('lead_changed', `Changed Next-Important Lead to ${target.name}`);
        emitNotification(
          target.uid,
          'lead_promoted',
          'You are now Next-Important Lead',
          'Superadmin assigned you as the Next-Important Lead.',
        );
      } else {
        appendActivity('lead_cleared', 'Cleared Next-Important Lead selection');
      }
    },
    [state.users, appendActivity, emitNotification],
  );

  const deleteTeamMember = useCallback(
    (uid: string) => {
      const target = state.users.find((u) => u.uid === uid);
      if (!target) return;
      if (uid === 'admin_1' || target.email.toLowerCase() === 'corenishanth@gmail.com') {
        return;
      }

      setState((prev) => {
        const remainingUsers = prev.users.filter((u) => u.uid !== uid);
        const fallbackLead =
          remainingUsers.find((u) => u.role === 'admin')?.uid ||
          remainingUsers.find((u) => u.role === 'lead' && u.isNextImportantLead)?.uid ||
          remainingUsers.find((u) => u.role === 'lead')?.uid ||
          'admin_1';
        const cleanedWorks = detachDeletedUserFromWorks(prev.works, uid, fallbackLead);
        return {
          ...prev,
          users: remainingUsers,
          works: cleanedWorks,
          notifications: prev.notifications.filter((n) => n.userId !== uid),
          activeDemoUid:
            prev.activeDemoUid === uid
              ? remainingUsers[0]?.uid || 'admin_1'
              : prev.activeDemoUid,
        };
      });

      appendActivity('member_deleted', `Deleted staff/lead account: ${target.name}`);
      if (authUser) {
        void deleteUserProfile(uid).catch(reportSyncError);
      }
    },
    [state.users, appendActivity, authUser, reportSyncError],
  );

  // --- Work Schedule CRUD (Instant / Every Day / Up-Coming + Hours->Days + End Alarm + Full Instructions Alert) ---
  const createWork = useCallback(
    (input: {
      title: string;
      description: string;
      scheduleType: WorkScheduleType;
      totalHours: number;
      scheduledStartAt?: string;
      scheduledEndAt?: string;
      postEndReminderMinutes: number;
      leadId: string;
      staffIds: string[];
      steps: { title: string; reminderMinutes: number; inchargeId?: string }[];
      autoReminderMinutes: number;
      isPriority?: boolean;
    }): WorkItem => {
      const now = new Date().toISOString();
      const userMap = new Map(state.users.map((u) => [u.uid, u]));
      const safeHours = Math.max(0.25, Number(input.totalHours) || 8);
      const { workDays } = calculateDaysFromHours(safeHours, state.hoursPerDay);
      const startIso = input.scheduledStartAt || now;
      const endIso = input.scheduledEndAt || computeWorkingEndTime(startIso, safeHours);
      const isInstant = input.scheduleType === 'instant';

      const work: WorkItem = {
        id: uidGen('work'),
        title: input.title.trim(),
        description: input.description.trim(),
        scheduleType: input.scheduleType,
        totalHours: safeHours,
        calculatedDays: workDays,
        scheduledStartAt: startIso,
        scheduledEndAt: endIso,
        postEndReminderMinutes: Math.max(1, Number(input.postEndReminderMinutes) || 10),
        createdBy: currentUser.uid,
        leadId: input.leadId,
        staffIds: input.staffIds,
        status: isInstant ? 'ongoing' : 'pending',
        startedAt: isInstant ? now : undefined,
        lastAutoReminderAt: isInstant ? now : undefined,
        steps: input.steps
          .filter((s) => s.title.trim())
          .map((s, idx) => {
            const inchargeUser = s.inchargeId ? userMap.get(s.inchargeId) : undefined;
            return {
              id: uidGen(`step_${idx}`),
              title: s.title.trim(),
              inchargeId: inchargeUser?.uid,
              inchargeName: inchargeUser?.name,
              completed: false,
              reminderMinutes: Math.max(
                1,
                Number(s.reminderMinutes) || input.autoReminderMinutes,
              ),
            };
          }),
        autoReminderMinutes: Math.max(1, Number(input.autoReminderMinutes) || 15),
        totalDurationSeconds: 0,
        isPriority: Boolean(input.isPriority),
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        works: [work, ...prev.works],
        users: applyWorkScheduleStaffStatus(prev.users, work.staffIds, now),
      }));

      appendActivity(
        'work_created',
        `Scheduled "${work.title}" (${safeHours}h / ${workDays}d) for ${work.staffIds.length} staff(s)`,
        work.id,
      );

      // Immediately send rich notification containing every instruction to each assigned staff + step incharges
      const instructionBody = formatScheduleInstructionsNotification(work);
      const notified = new Set<string>();
      for (const staffUid of work.staffIds) {
        notified.add(staffUid);
        emitNotification(
          staffUid,
          'work_assigned',
          `Work Scheduled: ${work.title}`,
          instructionBody,
          work.id,
          { vibrate: true },
        );
      }
      for (const step of work.steps) {
        if (step.inchargeId && !notified.has(step.inchargeId)) {
          notified.add(step.inchargeId);
          emitNotification(
            step.inchargeId,
            'work_assigned',
            `Step Incharge Scheduled: ${work.title}`,
            `Incharge for "${step.title}" · ${instructionBody}`,
            work.id,
            { vibrate: true },
          );
        }
      }

      if (authUser) {
        void saveWorkInDb(work).catch(reportSyncError);
      }
      return work;
    },
    [state.users, state.hoursPerDay, currentUser.uid, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const updateWork = useCallback(
    (
      workId: string,
      patch: {
        title?: string;
        description?: string;
        scheduleType?: WorkScheduleType;
        totalHours?: number;
        scheduledStartAt?: string;
        scheduledEndAt?: string;
        postEndReminderMinutes?: number;
        leadId?: string;
        staffIds?: string[];
        steps?: {
          id?: string;
          title: string;
          reminderMinutes: number;
          inchargeId?: string;
          completed?: boolean;
          completedAt?: string;
          completedBy?: string;
        }[];
        autoReminderMinutes?: number;
        isPriority?: boolean;
        status?: WorkStatus;
      },
    ) => {
      const now = new Date().toISOString();
      const target = state.works.find((w) => w.id === workId);
      if (!target) return;
      const userMap = new Map(state.users.map((u) => [u.uid, u]));

      let updatedWork: WorkItem | null = null;
      setState((prev) => {
        const nextWorks = prev.works.map((w) => {
          if (w.id !== workId) return w;
          const nextAuto = patch.autoReminderMinutes
            ? Math.max(1, Number(patch.autoReminderMinutes))
            : w.autoReminderMinutes;
          const nextHours =
            patch.totalHours !== undefined
              ? Math.max(0.25, Number(patch.totalHours))
              : w.totalHours;
          const nextDays = calculateDaysFromHours(nextHours, prev.hoursPerDay).workDays;
          const nextEnd = patch.scheduledEndAt ?? w.scheduledEndAt;
          const endChanged = patch.scheduledEndAt && patch.scheduledEndAt !== w.scheduledEndAt;

          const nextSteps = patch.steps
            ? patch.steps
                .filter((s) => s.title.trim())
                .map((s, idx) => {
                  const inc = s.inchargeId ? userMap.get(s.inchargeId) : undefined;
                  return {
                    id: s.id || uidGen(`step_${idx}`),
                    title: s.title.trim(),
                    inchargeId: inc?.uid,
                    inchargeName: inc?.name,
                    completed: Boolean(s.completed),
                    completedAt: s.completedAt,
                    completedBy: s.completedBy,
                    reminderMinutes: Math.max(1, Number(s.reminderMinutes) || nextAuto),
                  };
                })
            : w.steps;

          updatedWork = {
            ...w,
            title: patch.title !== undefined ? patch.title.trim() : w.title,
            description:
              patch.description !== undefined ? patch.description.trim() : w.description,
            scheduleType: patch.scheduleType ?? w.scheduleType,
            totalHours: nextHours,
            calculatedDays: nextDays,
            scheduledStartAt: patch.scheduledStartAt ?? w.scheduledStartAt,
            scheduledEndAt: nextEnd,
            endAlarmTriggeredAt: endChanged ? undefined : w.endAlarmTriggeredAt,
            postEndReminderMinutes:
              patch.postEndReminderMinutes !== undefined
                ? Math.max(1, Number(patch.postEndReminderMinutes))
                : w.postEndReminderMinutes,
            leadId: patch.leadId ?? w.leadId,
            staffIds: patch.staffIds ?? w.staffIds,
            steps: nextSteps,
            autoReminderMinutes: nextAuto,
            isPriority: patch.isPriority ?? w.isPriority,
            status: patch.status ?? w.status,
            updatedAt: now,
          };
          return updatedWork;
        });

        let nextUsers = prev.users;
        if (patch.staffIds) {
          const removedStaffs = target.staffIds.filter((id) => !patch.staffIds?.includes(id));
          nextUsers = applyWorkScheduleStaffStatus(nextUsers, patch.staffIds, now);
          nextUsers = reconcileStaffStatusAfterWorkChange(
            nextUsers,
            nextWorks,
            removedStaffs,
            now,
          );
        }

        return {
          ...prev,
          works: nextWorks,
          users: nextUsers,
        };
      });

      appendActivity('work_updated', `Edited work schedule "${patch.title || target.title}"`, workId);
      if (authUser && updatedWork) {
        void saveWorkInDb(updatedWork).catch(reportSyncError);
      }
    },
    [state.works, state.users, appendActivity, authUser, reportSyncError],
  );

  const deleteWork = useCallback(
    (workId: string) => {
      const target = state.works.find((w) => w.id === workId);
      if (!target) return;
      const now = new Date().toISOString();

      setState((prev) => {
        const remainingWorks = prev.works.filter((w) => w.id !== workId);
        return {
          ...prev,
          works: remainingWorks,
          messages: prev.messages.filter((m) => m.workId !== workId),
          notifications: prev.notifications.filter((n) => n.workId !== workId),
          users: reconcileStaffStatusAfterWorkChange(
            prev.users,
            remainingWorks,
            target.staffIds,
            now,
          ),
        };
      });

      appendActivity('work_deleted', `Deleted work "${target.title}"`);
      if (authUser) {
        void deleteWorkInDb(workId).catch(reportSyncError);
      }
    },
    [state.works, appendActivity, authUser, reportSyncError],
  );

  const deleteWorkStep = useCallback(
    (workId: string, stepId: string) => {
      const target = state.works.find((w) => w.id === workId);
      if (!target || target.steps.length <= 1) return;
      const deletedStep = target.steps.find((s) => s.id === stepId);
      const nextSteps = target.steps.filter((s) => s.id !== stepId);
      const now = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w.id === workId ? { ...w, steps: nextSteps, updatedAt: now } : w,
        ),
      }));

      appendActivity(
        'step_deleted',
        `Deleted step "${deletedStep?.title || 'step'}" from "${target.title}"`,
        workId,
      );
      if (authUser) {
        void updateWorkFieldsInDb(workId, { steps: nextSteps }).catch(reportSyncError);
      }
    },
    [state.works, appendActivity, authUser, reportSyncError],
  );

  /**
   * Starts a work and automatically stamps startedAt = now, scheduledStartAt = now,
   * and recalculates fixed scheduledEndAt from now + totalHours (for Up-Coming auto-start).
   */
  const startWork = useCallback(
    (workId: string) => {
      const now = new Date().toISOString();
      const target = state.works.find((w) => w.id === workId);
      if (!target || target.status === 'ongoing' || target.status === 'completed') return;
      const autoEndAt = computeWorkingEndTime(now, target.totalHours);

      setState((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w.id === workId
            ? {
                ...w,
                status: 'ongoing',
                startedAt: now,
                scheduledStartAt: now,
                scheduledEndAt: autoEndAt,
                endAlarmTriggeredAt: undefined,
                lastAutoReminderAt: now,
                updatedAt: now,
              }
            : w,
        ),
        users: applyWorkScheduleStaffStatus(prev.users, target.staffIds, now),
      }));
      appendActivity(
        'work_started',
        `Started active tracking on "${target.title}" · Auto start time set`,
        workId,
      );
      emitNotification(
        target.leadId,
        'work_started',
        `Work Started: ${target.title}`,
        `${currentUser.name} started work timer automatically (${target.totalHours}h window).`,
        workId,
      );
      if (authUser) {
        void updateWorkFieldsInDb(workId, {
          status: 'ongoing',
          startedAt: now,
          scheduledStartAt: now,
          scheduledEndAt: autoEndAt,
        }).catch(reportSyncError);
      }
    },
    [state.works, currentUser.name, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const pauseWork = useCallback(
    (workId: string) => {
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const target = state.works.find((w) => w.id === workId);
      if (!target || target.status !== 'ongoing') return;
      const accumulated = getLiveElapsedSeconds(target, nowMs);
      setState((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w.id === workId
            ? {
                ...w,
                status: 'pending',
                startedAt: undefined,
                totalDurationSeconds: accumulated,
                updatedAt: now,
              }
            : w,
        ),
      }));
      appendActivity(
        'work_paused',
        `Paused "${target.title}" at ${formatDurationSeconds(accumulated)}`,
        workId,
      );
    },
    [state.works, appendActivity],
  );

  const toggleWorkStep = useCallback(
    (workId: string, stepId: string) => {
      const now = new Date().toISOString();
      const target = state.works.find((w) => w.id === workId);
      if (!target || target.status === 'completed') return;

      const updatedSteps = target.steps.map((s) =>
        s.id === stepId
          ? {
              ...s,
              completed: !s.completed,
              completedAt: !s.completed ? now : undefined,
              completedBy: !s.completed ? currentUser.name : undefined,
            }
          : s,
      );

      const toggledStep = updatedSteps.find((s) => s.id === stepId);
      const completedCount = updatedSteps.filter((s) => s.completed).length;
      const nextPendingStep = updatedSteps.find((s) => !s.completed);
      const shouldAutoStart = target.status === 'pending' && Boolean(toggledStep?.completed);

      setState((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w.id === workId
            ? {
                ...w,
                status: shouldAutoStart ? 'ongoing' : w.status,
                startedAt: shouldAutoStart ? now : w.startedAt,
                steps: updatedSteps,
                lastAutoReminderAt: now,
                updatedAt: now,
              }
            : w,
        ),
      }));

      if (toggledStep?.completed) {
        const progressText = `Step ${completedCount}/${updatedSteps.length} completed ("${toggledStep.title}") by ${currentUser.name}`;
        appendActivity('step_completed', `${progressText} on "${target.title}"`, workId);

        const adminUids = state.users
          .filter((u) => u.role === 'admin')
          .map((u) => u.uid);
        const leadershipRecipients = new Set<string>([target.leadId, ...adminUids]);
        for (const uid of leadershipRecipients) {
          emitNotification(
            uid,
            'auto_nudge',
            `Step Updated (${completedCount}/${updatedSteps.length}): ${target.title}`,
            nextPendingStep
              ? `${progressText}. Next: "${nextPendingStep.title}"${
                  nextPendingStep.inchargeName ? ` (Incharge: ${nextPendingStep.inchargeName})` : ''
                }.`
              : `${progressText}. All steps completed — ready to finish work.`,
            workId,
          );
        }

        if (nextPendingStep) {
          const staffTargets = new Set<string>(target.staffIds);
          if (nextPendingStep.inchargeId) staffTargets.add(nextPendingStep.inchargeId);
          for (const staffUid of staffTargets) {
            if (leadershipRecipients.has(staffUid)) continue;
            emitNotification(
              staffUid,
              'auto_nudge',
              `Next Step Ready: ${target.title}`,
              `Step done! Auto-triggering next step: "${nextPendingStep.title}"${
                nextPendingStep.inchargeName ? ` (Incharge: ${nextPendingStep.inchargeName})` : ''
              }.`,
              workId,
            );
          }
        }
      }

      if (authUser) {
        void updateWorkFieldsInDb(workId, {
          steps: updatedSteps,
          status: shouldAutoStart ? 'ongoing' : target.status,
          startedAt: shouldAutoStart ? now : target.startedAt || '',
        }).catch(reportSyncError);
      }
    },
    [state.works, state.users, currentUser.name, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const completeWork = useCallback(
    (workId: string) => {
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const target = state.works.find((w) => w.id === workId);
      if (!target || target.status === 'completed') return;
      const finalSeconds = Math.max(1, getLiveElapsedSeconds(target, nowMs));
      const finalSteps = target.steps.map((s) =>
        s.completed
          ? s
          : {
              ...s,
              completed: true,
              completedAt: now,
              completedBy: currentUser.name,
            },
      );

      setState((prev) => {
        const nextWorks = prev.works.map((w) =>
          w.id === workId
            ? {
                ...w,
                status: 'completed' as const,
                steps: finalSteps,
                completedAt: now,
                totalDurationSeconds: finalSeconds,
                updatedAt: now,
              }
            : w,
        );
        return {
          ...prev,
          works: nextWorks,
          users: reconcileStaffStatusAfterWorkChange(
            prev.users,
            nextWorks,
            target.staffIds,
            now,
          ),
        };
      });

      const formatted = formatDurationSeconds(finalSeconds);
      appendActivity(
        'work_completed',
        `Completed "${target.title}" in ${formatted}`,
        workId,
      );
      const notifyTargets = new Set<string>([
        target.leadId,
        ...state.users.filter((u) => u.role === 'admin').map((u) => u.uid),
      ]);
      for (const uid of notifyTargets) {
        emitNotification(
          uid,
          'work_completed',
          `Work Completed: ${target.title}`,
          `Total time taken: ${formatted} (completed by ${currentUser.name}).`,
          workId,
        );
      }
      if (authUser) {
        void updateWorkFieldsInDb(workId, {
          status: 'completed',
          steps: finalSteps,
          completedAt: now,
          totalDurationSeconds: finalSeconds,
        }).catch(reportSyncError);
      }
    },
    [state.works, state.users, currentUser.name, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const toggleWorkPriority = useCallback(
    (workId: string) => {
      const target = state.works.find((w) => w.id === workId);
      if (!target) return;
      const next = !target.isPriority;
      setState((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w.id === workId ? { ...w, isPriority: next, updatedAt: new Date().toISOString() } : w,
        ),
      }));
      appendActivity(
        'priority_updated',
        `${next ? 'Marked' : 'Unmarked'} "${target.title}" as priority`,
        workId,
      );
    },
    [state.works, appendActivity],
  );

  // --- Manual General Bell & Individual Staff Bell Reminder Controls on Work Scheduling Grid ---
  const sendManualWorkReminder = useCallback(
    (workId: string) => {
      const work = state.works.find((w) => w.id === workId);
      if (!work) return;
      const targets = new Set<string>(work.staffIds);
      for (const step of work.steps) {
        if (step.inchargeId) targets.add(step.inchargeId);
      }
      const nextStep = work.steps.find((s) => !s.completed);
      const detail = nextStep
        ? `Manual Bell by ${currentUser.name}: Next step "${nextStep.title}" · ${formatScheduleInstructionsNotification(work)}`
        : `Manual Bell by ${currentUser.name}: Please wrap up "${work.title}".`;

      for (const uid of targets) {
        emitNotification(
          uid,
          'manual_reminder',
          `Manual Team Bell: ${work.title}`,
          detail,
          work.id,
          { vibrate: true },
        );
      }
      appendActivity(
        'manual_bell_all',
        `Rang General Reminder Bell for all staff on "${work.title}"`,
        work.id,
      );
    },
    [state.works, currentUser.name, emitNotification, appendActivity],
  );

  const sendManualStaffReminder = useCallback(
    (workId: string, staffUid: string) => {
      const work = state.works.find((w) => w.id === workId);
      const staff = state.users.find((u) => u.uid === staffUid);
      if (!work || !staff) return;

      const assignedSteps = work.steps.filter(
        (s) => !s.completed && (!s.inchargeId || s.inchargeId === staffUid),
      );
      const stepHint =
        assignedSteps.length > 0
          ? assignedSteps.map((s) => `"${s.title}"`).join(', ')
          : 'Complete scheduled instructions';

      emitNotification(
        staff.uid,
        'manual_reminder',
        `Direct Bell Reminder (${staff.name}): ${work.title}`,
        `From ${currentUser.name} · Focus: ${stepHint}`,
        work.id,
        { vibrate: true },
      );
      appendActivity(
        'manual_bell_staff',
        `Rang Manual Reminder Bell for ${staff.name} on "${work.title}"`,
        work.id,
      );
    },
    [state.works, state.users, currentUser.name, emitNotification, appendActivity],
  );

  // --- General ('all') OR Individual Staff Per-Work Messaging & Problem Reporting ---
  const sendWorkMessage = useCallback(
    (workId: string, body: string, isProblem: boolean, recipientId: string = 'all') => {
      const cleanBody = body.trim();
      if (!cleanBody) return;
      const work = state.works.find((w) => w.id === workId);
      if (!work) return;

      const targetStaff =
        recipientId && recipientId !== 'all'
          ? state.users.find((u) => u.uid === recipientId)
          : undefined;
      const resolvedRecipientId = targetStaff ? targetStaff.uid : 'all';
      const resolvedRecipientName = targetStaff ? targetStaff.name : 'All Staffs';

      const msg: WorkMessage = {
        id: uidGen('msg'),
        workId,
        senderId: currentUser.uid,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        recipientId: resolvedRecipientId,
        recipientName: resolvedRecipientName,
        body: cleanBody,
        isProblem,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, messages: [...prev.messages, msg] }));
      appendActivity(
        isProblem ? 'problem_reported' : 'message_posted',
        `${isProblem ? 'Problem' : 'Message'} to ${resolvedRecipientName} on "${work.title}": ${cleanBody.slice(0, 70)}`,
        workId,
      );

      if (isProblem) {
        const recipients = new Set<string>([
          work.leadId,
          ...state.users.filter((u) => u.role === 'admin').map((u) => u.uid),
        ]);
        if (targetStaff) recipients.add(targetStaff.uid);
        for (const uid of recipients) {
          emitNotification(
            uid,
            'problem_reported',
            `Problem Reported: ${work.title}`,
            `${currentUser.name} -> ${resolvedRecipientName}: ${cleanBody}`,
            workId,
            { vibrate: true },
          );
        }
      } else if (targetStaff) {
        emitNotification(
          targetStaff.uid,
          'step_reminder',
          `Direct Message (${work.title})`,
          `${currentUser.name}: ${cleanBody}`,
          workId,
          { vibrate: true },
        );
      } else {
        for (const uid of work.staffIds) {
          if (uid === currentUser.uid) continue;
          emitNotification(
            uid,
            'step_reminder',
            `Team Message (${work.title})`,
            `${currentUser.name} (to All): ${cleanBody}`,
            workId,
          );
        }
      }

      if (authUser) {
        void saveWorkMessageInDb(msg).catch(reportSyncError);
      }
    },
    [state.works, state.users, currentUser, appendActivity, emitNotification, authUser, reportSyncError],
  );

  const deleteWorkMessage = useCallback(
    (workId: string, messageId: string) => {
      setState((prev) => ({
        ...prev,
        messages: prev.messages.filter((m) => m.id !== messageId),
      }));
      if (authUser) {
        void deleteWorkMessageInDb(workId, messageId).catch(reportSyncError);
      }
    },
    [authUser, reportSyncError],
  );

  // --- Notifications & History Cleanup ---
  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        currentUser.role === 'admin' || n.userId === currentUser.uid ? { ...n, read: true } : n,
      ),
    }));
  }, [currentUser.role, currentUser.uid]);

  const deleteNotification = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== id),
      }));
      if (authUser) {
        void deleteNotificationInDb(id).catch(reportSyncError);
      }
    },
    [authUser, reportSyncError],
  );

  const clearAllNotifications = useCallback(() => {
    const targetIds = state.notifications
      .filter((n) => currentUser.role === 'admin' || n.userId === currentUser.uid)
      .map((n) => n.id);
    setState((prev) => ({
      ...prev,
      notifications:
        currentUser.role === 'admin'
          ? []
          : prev.notifications.filter((n) => n.userId !== currentUser.uid),
    }));
    if (authUser && targetIds.length > 0) {
      void (async () => {
        for (const id of targetIds) {
          try {
            await deleteNotificationInDb(id);
          } catch (err) {
            reportSyncError(err);
            if (isRateLimitError(err)) {
              break;
            }
          }
        }
      })();
    }
  }, [state.notifications, currentUser.role, currentUser.uid, authUser, reportSyncError]);

  const deleteActivity = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
      }));
      if (authUser) {
        void deleteActivityInDb(id).catch(reportSyncError);
      }
    },
    [authUser, reportSyncError],
  );

  const clearAllActivities = useCallback(() => {
    setState((prev) => ({ ...prev, activities: [] }));
  }, []);

  const updateNotificationSettings = useCallback(
    (patch: Partial<NotificationSettings>) => {
      setState((prev) => ({
        ...prev,
        notificationSettings: { ...prev.notificationSettings, ...patch },
      }));
    },
    [],
  );

  const resetToSuperadminOnly = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      users: SEED_USERS,
      works: [],
      messages: [],
      notifications: [],
      activities: [],
      activeDemoUid: 'admin_1',
      domainPreset: 'school',
      hoursPerDay: 8,
      language: state.language,
      theme: state.theme,
      notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
    });
  }, [state.language, state.theme]);

  const attemptLogout = useCallback(async (): Promise<{
    allowed: boolean;
    message?: string;
  }> => {
    const isSoleSuperadmin =
      currentUser.email.toLowerCase() === 'corenishanth@gmail.com';
    const now = new Date().toISOString();
    let freshLogoutAllowed = Boolean(currentUser.logoutAllowed);

    if (!isSoleSuperadmin && isSupabaseConfigured && supabase) {
      try {
        const { data } = await supabase
          .from('user')
          .select('logout_allowed')
          .ilike('email', currentUser.email.toLowerCase())
          .limit(1)
          .maybeSingle();
        if (data && typeof data.logout_allowed === 'boolean') {
          freshLogoutAllowed = data.logout_allowed;
        }
      } catch {
        // Fallback to local state if offline
      }
    }

    if (isSoleSuperadmin || freshLogoutAllowed) {
      const resetProfile: UserProfile = {
        ...currentUser,
        logoutAllowed: false,
        logoutRequested: false,
        logoutRequestedAt: undefined,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.uid === currentUser.uid ? resetProfile : u,
        ),
      }));
      if (authUser) {
        await syncUserProfile(resetProfile).catch(reportSyncError);
      }
      await signOutSupabase();
      return { allowed: true };
    }

    const requestedProfile: UserProfile = {
      ...currentUser,
      logoutRequested: true,
      logoutRequestedAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.uid === currentUser.uid ? requestedProfile : u,
      ),
    }));
    if (authUser) {
      void syncUserProfile(requestedProfile).catch(reportSyncError);
    }

    const admins = state.users.filter(
      (u) => u.role === 'admin' || u.role === 'superadmin',
    );
    admins.forEach((admin) => {
      emitNotification(
        admin.uid,
        'manual_reminder',
        `Logout Request: ${currentUser.name}`,
        `${currentUser.name} (${currentUser.email}) requested permission to log out from their device.`,
      );
    });
    appendActivity(
      'logout_requested',
      `${currentUser.name} requested Admin/Superadmin permission to log out`,
    );
    const msg =
      'Logout locked on this device. Request sent to Admin / Superadmin for approval.';
    setApiError(msg);
    return { allowed: false, message: msg };
  }, [currentUser, authUser, state.users, emitNotification, appendActivity, reportSyncError]);

  const setLogoutPermission = useCallback(
    (uid: string, allowed: boolean) => {
      const target = state.users.find((u) => u.uid === uid);
      if (!target) return;
      if (target.email.toLowerCase() === 'corenishanth@gmail.com') return;
      const isCallerSuperadmin =
        currentUser.email.toLowerCase() === 'corenishanth@gmail.com';
      if (target.role === 'admin' && !isCallerSuperadmin) return;

      const now = new Date().toISOString();
      const updatedProfile: UserProfile = {
        ...target,
        logoutAllowed: allowed,
        logoutRequested: allowed ? false : target.logoutRequested,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === uid ? updatedProfile : u)),
      }));

      if (authUser) {
        void syncUserProfile(updatedProfile).catch(reportSyncError);
      }

      emitNotification(
        uid,
        'manual_reminder',
        allowed ? 'Logout Approved' : 'Device Session Locked',
        allowed
          ? 'Admin/Superadmin approved your logout request. You can now log out.'
          : 'Admin/Superadmin locked logout on your device.',
      );
      appendActivity(
        allowed ? 'logout_allowed' : 'logout_locked',
        `${allowed ? 'Allowed' : 'Locked'} device logout for ${target.name}`,
      );
    },
    [state.users, currentUser.email, authUser, emitNotification, appendActivity, reportSyncError],
  );

  return {
    state,
    authReady,
    authUser,
    currentUser,
    scopedWorks,
    scopedNotifications,
    unreadNotificationCount,
    bellRingTrigger,
    apiError,
    dismissApiError,
    switchDemoUser,
    handleGoogleSignIn,
    handleEmailSignIn,
    handleGoogleSignOut,
    attemptLogout,
    setLogoutPermission,
    toggleTheme,
    toggleLanguage,
    setDomainPreset,
    setHoursPerDay,
    addTeamMember,
    updateTeamMember,
    setNextImportantLead,
    deleteTeamMember,
    createWork,
    updateWork,
    deleteWork,
    deleteWorkStep,
    startWork,
    pauseWork,
    toggleWorkStep,
    completeWork,
    toggleWorkPriority,
    sendManualWorkReminder,
    sendManualStaffReminder,
    sendWorkMessage,
    deleteWorkMessage,
    runAutoStepReminders,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    deleteActivity,
    clearAllActivities,
    updateNotificationSettings,
    resetToSuperadminOnly,
  };
}
