import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  DEFAULT_CATEGORY_PREFERENCES,
  DEFAULT_NOTIFICATION_SETTINGS,
  SEED_ACTIVITIES,
  SEED_MESSAGES,
  SEED_NOTIFICATIONS,
  SEED_USERS,
  SEED_WORKS,
} from '../data/seedData';
import {
  AuthUser,
  onAuthStateChanged,
  signInWithEmail,
  signInWithGoogle,
  signOutSupabase,
  signUpWithEmail,
} from '../services/authService';
import {
  deactivatePushTokenInSupabase,
  dispatchEndTimeAlarm,
  dispatchGentleNotification,
  dispatchStrongVibrationReminder,
  registerForPushNotificationsAsync,
  savePushTokenToSupabase,
  sendServerPushNotification,
} from '../services/notificationService';
import {
  deleteUserProfile,
  fetchTeamProfiles,
  syncUserProfile,
} from '../services/staffService';
import { uploadProfileAvatar, uploadWorkAttachment } from '../services/storageService';
import { isSupabaseConfigured, supabase, testConnection } from '../services/supabase';
import {
  deleteActivity as deleteActivityInDb,
  deleteNotification as deleteNotificationInDb,
  deleteWork as deleteWorkInDb,
  deleteWorkMessage as deleteWorkMessageInDb,
  fetchAllActivities,
  fetchAllMessages,
  fetchAllNotifications,
  fetchAllWorks,
  fetchNotificationPreferences,
  markAllNotificationsReadInDb,
  markNotificationReadInDb,
  saveActivity as saveActivityInDb,
  saveNotification as saveNotificationInDb,
  saveNotificationPreferences,
  saveWork as saveWorkInDb,
  saveWorkMessage as saveWorkMessageInDb,
  subscribeToRealtimeUpdates,
  updateWorkFields as updateWorkFieldsInDb,
} from '../services/taskService';
import {
  ActivityLog,
  AppLanguage,
  DomainPresetKey,
  NotificationCategoryPreferences,
  NotificationItem,
  NotificationSettings,
  NotificationType,
  StaffCategory,
  StaffStatus,
  UserProfile,
  UserRole,
  WorkAttachment,
  WorkItem,
  WorkMessage,
  WorkScheduleType,
} from '../types/domain';
import { formatUserFriendlyError } from '../utils/apiResilience';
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
} from '../utils/workRules';

const uidGen = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export interface CreateWorkInput {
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
}

export interface AddMemberInput {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  staffStatus: StaffStatus;
  staffCategory?: StaffCategory;
  department?: string;
  leadId?: string;
  isNextImportantLead?: boolean;
}

interface TaskTrackStoreState {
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
  categoryPreferences: NotificationCategoryPreferences;
  pendingNotificationQueue: NotificationItem[];

  // Runtime/session state (not persisted)
  authUser: AuthUser | null;
  authReady: boolean;
  enteredWorkspace: boolean;
  apiError: string | null;
  isSyncing: boolean;
  expoPushToken: string | null;
  pushPermissionStatus: 'granted' | 'denied' | 'undetermined';

  // Lifecycle & sync
  initializeApp: () => () => void;
  refreshFromSupabase: () => Promise<void>;
  dismissApiError: () => void;
  setEnteredWorkspace: (entered: boolean) => void;

  // Auth
  switchDemoUser: (uid: string) => void;
  handleEmailSignIn: (email: string, password: string) => Promise<UserProfile>;
  handleEmailRegister: (
    name: string,
    email: string,
    password: string,
  ) => Promise<void>;
  handleGoogleSignIn: () => Promise<UserProfile>;
  handleSignOut: () => Promise<void>;
  attemptLogout: () => Promise<{ allowed: boolean; message?: string }>;
  setLogoutPermission: (uid: string, allowed: boolean) => void;

  // Preferences
  toggleTheme: () => void;
  toggleLanguage: () => void;
  setDomainPreset: (preset: DomainPresetKey) => void;
  setHoursPerDay: (hours: number) => void;
  updateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  updateCategoryPreferences: (patch: Partial<NotificationCategoryPreferences>) => void;
  flushPendingNotificationQueue: () => Promise<void>;

  // Team & Staff
  addTeamMember: (
    input: AddMemberInput,
  ) => { ok: boolean; error?: string; member?: UserProfile };
  updateTeamMember: (
    uid: string,
    patch: Partial<AddMemberInput>,
  ) => { ok: boolean; error?: string };
  setNextImportantLead: (uid: string | null) => void;
  deleteTeamMember: (uid: string) => void;
  uploadAvatar: (uid: string, localUri: string, mimeType?: string) => Promise<string>;

  // Works & Steps
  createWork: (input: CreateWorkInput) => WorkItem;
  updateWork: (workId: string, patch: Partial<CreateWorkInput>) => void;
  deleteWork: (workId: string) => void;
  togglePriority: (workId: string) => void;
  toggleWorkStep: (workId: string, stepId: string) => void;
  startWork: (workId: string) => void;
  acceptWork: (workId: string) => void;
  completeWork: (workId: string) => void;
  reopenWork: (workId: string, reason?: string) => void;
  requestDeadlineExtension: (workId: string, extraHours: number, reason: string) => void;
  addWorkAttachment: (
    workId: string,
    fileName: string,
    localUri: string,
    mimeType?: string,
  ) => Promise<WorkAttachment>;
  sendManualReminder: (workId: string, staffId: string) => void;
  postWorkMessage: (
    workId: string,
    body: string,
    isProblem: boolean,
    recipientId?: string,
  ) => void;
  deleteWorkMessage: (workId: string, messageId: string) => void;

  // Notifications & Activities
  emitNotification: (
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    workId?: string,
    options?: { vibrate?: boolean; alarm?: boolean },
  ) => void;
  appendActivity: (action: string, summary: string, workId?: string) => void;
  runAutoStepReminders: () => number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  deleteActivity: (id: string) => void;
  clearAllActivities: () => void;
  resetToSuperadminOnly: () => void;
}

export const useTaskTrackStore = create<TaskTrackStoreState>()(
  persist(
    (set, get) => {
      const reportSyncError = (error: unknown) => {
        const friendly = formatUserFriendlyError(error);
        set((s) => (s.apiError === friendly ? s : { apiError: friendly }));
      };

      const getCurrentUser = (): UserProfile => {
        const { users, activeDemoUid } = get();
        return (
          users.find((u) => u.uid === activeDemoUid) ||
          users[0] ||
          SEED_USERS[0]
        );
      };

      const reconcileUserProfileAfterAuth = async (
        user: AuthUser,
      ): Promise<UserProfile> => {
        const cleanEmail = (user.email || '').toLowerCase();
        let remoteUsers = get().users;
        if (isSupabaseConfigured) {
          remoteUsers = await fetchTeamProfiles();
        }
        const matched = remoteUsers.find(
          (u) => u.email.toLowerCase() === cleanEmail,
        );
        const isSoleSuperadmin = cleanEmail === 'corenishanth@gmail.com';

        if (!isSoleSuperadmin && !matched) {
          await signOutSupabase().catch(() => undefined);
          set({ authUser: null, enteredWorkspace: false });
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
              orgId: 'default_org',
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

        set((state) => {
          if (!matched) {
            return {
              users: [...state.users, profile],
              activeDemoUid: profile.uid,
              enteredWorkspace: true,
            };
          }
          if (matched.uid !== user.uid) {
            const oldUid = matched.uid;
            const remapUid = (id?: string) => (id === oldUid ? user.uid : id);
            return {
              users: state.users.map((u) =>
                u.uid === oldUid ? profile : { ...u, leadId: remapUid(u.leadId) },
              ),
              works: state.works.map((w) => ({
                ...w,
                createdBy: remapUid(w.createdBy) || w.createdBy,
                leadId: remapUid(w.leadId) || w.leadId,
                staffIds: w.staffIds.map((id) => (id === oldUid ? user.uid : id)),
                steps: w.steps.map((st) => ({
                  ...st,
                  inchargeId: remapUid(st.inchargeId),
                })),
              })),
              activeDemoUid: user.uid,
              enteredWorkspace: true,
            };
          }
          return { activeDemoUid: matched.uid, enteredWorkspace: true };
        });

        await syncUserProfile(profile).catch(reportSyncError);
        return profile;
      };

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
        categoryPreferences: DEFAULT_CATEGORY_PREFERENCES,
        pendingNotificationQueue: [],

        authUser: null,
        authReady: false,
        enteredWorkspace: false,
        apiError: null,
        isSyncing: false,
        expoPushToken: null,
        pushPermissionStatus: 'undetermined',

        dismissApiError: () => set({ apiError: null }),
        setEnteredWorkspace: (entered) => set({ enteredWorkspace: entered }),

        initializeApp: () => {
          void registerForPushNotificationsAsync().then((res) => {
            set({
              expoPushToken: res.token,
              pushPermissionStatus: res.permissionStatus,
            });
            const uid = getCurrentUser().uid;
            if (res.token && uid) {
              void savePushTokenToSupabase(uid, res.token);
            }
          });

          let unsubRealtime: (() => void) | null = null;
          const unsubAuth = onAuthStateChanged((user) => {
            set({ authUser: user, authReady: true });
            if (user && isSupabaseConfigured) {
              set({ enteredWorkspace: true });
              const token = get().expoPushToken;
              if (token) {
                void savePushTokenToSupabase(user.uid, token);
              }
              void testConnection().then((ok) => {
                if (ok) {
                  void get().flushPendingNotificationQueue();
                  void get().refreshFromSupabase();
                  if (!unsubRealtime) {
                    unsubRealtime = subscribeToRealtimeUpdates(() => {
                      void get().refreshFromSupabase();
                    });
                  }
                }
              });
            }
          });

          const reminderTimer = setInterval(() => {
            get().runAutoStepReminders();
          }, 30000);

          return () => {
            unsubAuth();
            if (unsubRealtime) unsubRealtime();
            clearInterval(reminderTimer);
          };
        },

        refreshFromSupabase: async () => {
          if (!isSupabaseConfigured || !get().authUser) return;
          set({ isSyncing: true });
          try {
            const [profiles, works, messages, notifications, activities] =
              await Promise.all([
                fetchTeamProfiles(),
                fetchAllWorks(),
                fetchAllMessages(),
                fetchAllNotifications(),
                fetchAllActivities(),
              ]);

            const cleanEmail = (get().authUser?.email || '').toLowerCase();
            const isSoleSuperadmin = cleanEmail === 'corenishanth@gmail.com';
            const matched = profiles.find(
              (u) => u.email.toLowerCase() === cleanEmail,
            );
            if (cleanEmail && !isSoleSuperadmin && !matched) {
              await signOutSupabase().catch(() => undefined);
              set({
                authUser: null,
                enteredWorkspace: false,
                isSyncing: false,
                apiError:
                  'Access denied: This account is not authorized. Please contact your Admin or Superadmin for workspace access.',
              });
              return;
            }

            const remotePrefs = await fetchNotificationPreferences(
              matched?.uid || getCurrentUser().uid,
            ).catch(() => null);

            set((state) => ({
              users: profiles.length > 0 ? profiles : state.users,
              works,
              messages,
              notifications,
              activities,
              categoryPreferences: remotePrefs || state.categoryPreferences,
              isSyncing: false,
            }));
          } catch (err) {
            set({ isSyncing: false });
            reportSyncError(err);
          }
        },

        switchDemoUser: (uid) =>
          set({ activeDemoUid: uid, enteredWorkspace: true }),

        handleEmailSignIn: async (email, password) => {
          const user = await signInWithEmail(email, password);
          set({ authUser: user });
          const profile = await reconcileUserProfileAfterAuth(user);
          void get().refreshFromSupabase();
          return profile;
        },

        handleEmailRegister: async (name, email, password) => {
          const user = await signUpWithEmail(email, password, name);
          if (user) {
            set({ authUser: user });
            await reconcileUserProfileAfterAuth(user);
            void get().refreshFromSupabase();
          }
        },

        handleGoogleSignIn: async () => {
          const user = await signInWithGoogle();
          set({ authUser: user });
          const profile = await reconcileUserProfileAfterAuth(user);
          void get().refreshFromSupabase();
          return profile;
        },

        handleSignOut: async () => {
          await signOutSupabase();
          set({ authUser: null, enteredWorkspace: false });
        },

        attemptLogout: async () => {
          const current = getCurrentUser();
          const isSoleSuperadmin =
            current.email.toLowerCase() === 'corenishanth@gmail.com';
          const now = new Date().toISOString();
          let freshLogoutAllowed = Boolean(current.logoutAllowed);

          if (!isSoleSuperadmin && isSupabaseConfigured && supabase) {
            try {
              const { data } = await supabase
                .from('user')
                .select('logout_allowed')
                .ilike('email', current.email.toLowerCase())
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
              ...current,
              logoutAllowed: false,
              logoutRequested: false,
              logoutRequestedAt: undefined,
              updatedAt: now,
            };
            set((s) => ({
              users: s.users.map((u) =>
                u.uid === current.uid ? resetProfile : u,
              ),
            }));
            if (get().authUser) {
              await syncUserProfile(resetProfile).catch(reportSyncError);
            }
            const token = get().expoPushToken;
            if (token) {
              void deactivatePushTokenInSupabase(token).catch(() => undefined);
            }
            await signOutSupabase();
            set({ authUser: null, enteredWorkspace: false });
            return { allowed: true };
          }

          const requestedProfile: UserProfile = {
            ...current,
            logoutRequested: true,
            logoutRequestedAt: now,
            updatedAt: now,
          };
          set((s) => ({
            users: s.users.map((u) =>
              u.uid === current.uid ? requestedProfile : u,
            ),
          }));
          if (get().authUser) {
            void syncUserProfile(requestedProfile).catch(reportSyncError);
          }

          get()
            .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
            .forEach((admin) => {
              get().emitNotification(
                admin.uid,
                'manual_reminder',
                `Logout Request: ${current.name}`,
                `${current.name} (${current.email}) requested permission to log out from their phone.`,
              );
            });
          get().appendActivity(
            'logout_requested',
            `${current.name} requested Admin/Superadmin permission to log out`,
          );
          const msg =
            'Logout locked on this phone. Request sent to Admin / Superadmin for approval.';
          set({ apiError: msg });
          return { allowed: false, message: msg };
        },

        setLogoutPermission: (uid, allowed) => {
          const target = get().users.find((u) => u.uid === uid);
          if (!target) return;
          if (target.email.toLowerCase() === 'corenishanth@gmail.com') return;
          const isCallerSuperadmin =
            getCurrentUser().email.toLowerCase() === 'corenishanth@gmail.com';
          if (target.role === 'admin' && !isCallerSuperadmin) return;

          const now = new Date().toISOString();
          const updatedProfile: UserProfile = {
            ...target,
            logoutAllowed: allowed,
            logoutRequested: allowed ? false : target.logoutRequested,
            updatedAt: now,
          };

          set((s) => ({
            users: s.users.map((u) => (u.uid === uid ? updatedProfile : u)),
          }));
          if (get().authUser) {
            void syncUserProfile(updatedProfile).catch(reportSyncError);
          }
          get().emitNotification(
            uid,
            'manual_reminder',
            allowed ? 'Logout Approved' : 'Phone Session Locked',
            allowed
              ? 'Admin/Superadmin approved your logout request. You can now log out.'
              : 'Admin/Superadmin locked logout on your phone.',
          );
          get().appendActivity(
            allowed ? 'logout_allowed' : 'logout_locked',
            `${allowed ? 'Allowed' : 'Locked'} device logout for ${target.name}`,
          );
        },

        toggleTheme: () =>
          set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

        toggleLanguage: () =>
          set((s) => ({ language: s.language === 'en' ? 'ta' : 'en' })),

        setDomainPreset: (domainPreset) => set({ domainPreset }),

        setHoursPerDay: (hoursPerDay) =>
          set({ hoursPerDay: Math.max(1, Math.min(24, hoursPerDay)) }),

        updateNotificationSettings: (patch) =>
          set((s) => ({
            notificationSettings: { ...s.notificationSettings, ...patch },
          })),

        updateCategoryPreferences: (patch) => {
          const next = { ...get().categoryPreferences, ...patch };
          set({ categoryPreferences: next });
          const uid = getCurrentUser().uid;
          if (get().authUser && uid) {
            void saveNotificationPreferences(uid, next).catch(reportSyncError);
          }
        },

        flushPendingNotificationQueue: async () => {
          const queue = get().pendingNotificationQueue;
          if (!queue.length || !isSupabaseConfigured || !get().authUser) return;
          const remaining: NotificationItem[] = [];
          for (const notif of queue) {
            try {
              await saveNotificationInDb(notif);
              void sendServerPushNotification({
                notificationId: notif.id,
                recipientUserId: notif.userId,
                title: notif.title,
                body: notif.body,
                workId: notif.workId,
                type: notif.type,
              });
            } catch {
              remaining.push(notif);
            }
          }
          set({ pendingNotificationQueue: remaining });
        },

        emitNotification: (userId, type, title, body, workId, options) => {
          const current = getCurrentUser();
          const work = workId ? get().works.find((w) => w.id === workId) : undefined;
          const nowIso = new Date().toISOString();

          const { notificationSettings, categoryPreferences, authUser, notifications } =
            get();
          if (!notificationSettings.enabledTypes[type]) return;

          // Respect category preferences while keeping critical system history
          const isAssignment = type === 'work_assigned';
          const isUpdate =
            type === 'task_accepted' ||
            type === 'work_started' ||
            type === 'task_progress' ||
            type === 'evidence_submitted' ||
            type === 'extension_requested' ||
            type === 'task_reopened';
          const isCompletion = type === 'work_completed';
          const isDeadline =
            type === 'deadline_reminder' ||
            type === 'end_alarm' ||
            type === 'step_reminder' ||
            type === 'auto_nudge';
          const isMessage =
            type === 'admin_message' || type === 'problem_reported';

          if (isAssignment && !categoryPreferences.taskAssignment) return;
          if (isUpdate && !categoryPreferences.taskUpdates) return;
          if (isCompletion && !categoryPreferences.taskCompletion) return;
          if (isDeadline && !categoryPreferences.deadlineReminders) return;
          if (isMessage && !categoryPreferences.adminMessages) return;

          // Prevent duplicate notifications within 5 seconds
          const isDuplicate = notifications.some(
            (n) =>
              n.userId === userId &&
              n.type === type &&
              n.workId === workId &&
              n.title === title &&
              Math.abs(new Date(n.createdAt).getTime() - Date.now()) < 5000,
          );
          if (isDuplicate) return;

          const notif: NotificationItem = {
            id: uidGen('notif'),
            orgId: current.orgId || 'default_org',
            userId,
            senderId: current.uid,
            type,
            title,
            body,
            workId,
            taskTitle: work?.title,
            read: false,
            createdAt: nowIso,
          };

          if (categoryPreferences.inAppNotifications) {
            if (options?.alarm) {
              void dispatchEndTimeAlarm(notificationSettings, title, body, {
                workId: workId || '',
                notificationId: notif.id,
              });
            } else if (options?.vibrate) {
              void dispatchStrongVibrationReminder(
                notificationSettings,
                title,
                body,
                { workId: workId || '', notificationId: notif.id },
              );
            } else if (userId === current.uid) {
              void dispatchGentleNotification(notificationSettings, title, body, {
                workId: workId || '',
                notificationId: notif.id,
              });
            }
          }

          set((s) => ({
            notifications: [notif, ...s.notifications].slice(0, 140),
          }));

          if (authUser) {
            void saveNotificationInDb(notif)
              .then(() => {
                if (categoryPreferences.pushNotifications) {
                  void sendServerPushNotification({
                    notificationId: notif.id,
                    recipientUserId: notif.userId,
                    title: notif.title,
                    body: notif.body,
                    workId: notif.workId,
                    type: notif.type,
                  });
                }
              })
              .catch(() => {
                set((s) => ({
                  pendingNotificationQueue: [
                    ...s.pendingNotificationQueue,
                    notif,
                  ],
                }));
              });
          }
        },

        appendActivity: (action, summary, workId) => {
          const current = getCurrentUser();
          const entry: ActivityLog = {
            id: uidGen('act'),
            orgId: current.orgId || 'default_org',
            actorId: current.uid,
            actorName: current.name,
            action,
            summary,
            workId,
            createdAt: new Date().toISOString(),
          };
          set((s) => ({
            activities: [entry, ...s.activities].slice(0, 140),
          }));
          if (get().authUser) {
            void saveActivityInDb(entry).catch(reportSyncError);
          }
        },

        addTeamMember: (input) => {
          const { users, authUser } = get();
          const cleanEmail = input.email.trim().toLowerCase();
          if (!input.name.trim() || !cleanEmail || !input.phone.trim()) {
            return {
              ok: false,
              error: 'Name, Email ID, and Phone Number are required.',
            };
          }
          const isCallerSuperadmin =
            getCurrentUser().email.toLowerCase() === 'corenishanth@gmail.com' ||
            getCurrentUser().role === 'superadmin';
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
          if (hasDuplicateMemberEmail(users, cleanEmail)) {
            return {
              ok: false,
              error: 'A team member with this Email ID already exists.',
            };
          }

          const now = new Date().toISOString();
          const makeLead = Boolean(input.isNextImportantLead) && input.role === 'lead';
          const resolvedCategory: StaffCategory =
            input.staffCategory === 'teaching' ? 'teaching' : 'non_teaching';

          const member: UserProfile = {
            uid: uidGen('usr'),
            orgId: getCurrentUser().orgId || 'default_org',
            name: input.name.trim(),
            email: cleanEmail,
            phone: input.phone.trim(),
            role: input.role,
            staffStatus: input.staffStatus,
            staffCategory: resolvedCategory,
            department: input.department?.trim() || 'School Campus',
            leadId: input.leadId,
            isNextImportantLead: makeLead,
            createdAt: now,
            updatedAt: now,
          };

          set((s) => ({
            users: [
              member,
              ...s.users.map((u) =>
                makeLead ? { ...u, isNextImportantLead: false } : u,
              ),
            ],
          }));

          get().appendActivity(
            'member_added',
            `Added ${member.name} (${resolvedCategory === 'teaching' ? 'Teaching' : 'Non-Teaching'} · ${member.role.toUpperCase()})`,
          );
          if (authUser) {
            void syncUserProfile(member).catch(reportSyncError);
          }
          return { ok: true, member };
        },

        updateTeamMember: (uid, patch) => {
          const { users, authUser } = get();
          const target = users.find((u) => u.uid === uid);
          if (!target) return { ok: false, error: 'Member not found.' };

          if (patch.email && hasDuplicateMemberEmail(users, patch.email, uid)) {
            return { ok: false, error: 'Another team member uses this Email ID.' };
          }

          const now = new Date().toISOString();
          let updatedProfile: UserProfile | null = null;

          set((s) => ({
            users: s.users.map((u) => {
              if (u.uid !== uid) {
                return patch.isNextImportantLead
                  ? { ...u, isNextImportantLead: false, updatedAt: now }
                  : u;
              }
              const nextRole = patch.role ?? u.role;
              updatedProfile = {
                ...u,
                ...patch,
                name: patch.name !== undefined ? patch.name.trim() : u.name,
                email:
                  patch.email !== undefined
                    ? patch.email.trim().toLowerCase()
                    : u.email,
                phone: patch.phone !== undefined ? patch.phone.trim() : u.phone,
                department:
                  patch.department !== undefined
                    ? patch.department.trim()
                    : u.department,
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
            get().appendActivity(
              'lead_promoted',
              `Changed Next-Important Lead to ${target.name}`,
            );
            get().emitNotification(
              uid,
              'lead_promoted',
              'Set as Next-Important Lead',
              'Superadmin designated you as the Next-Important Lead.',
            );
          } else {
            get().appendActivity(
              'member_updated',
              `Updated details/status for ${patch.name || target.name}`,
            );
          }

          if (authUser && updatedProfile) {
            void syncUserProfile(updatedProfile).catch(reportSyncError);
          }
          return { ok: true };
        },

        setNextImportantLead: (uid) => {
          const now = new Date().toISOString();
          const target = uid ? get().users.find((u) => u.uid === uid) : null;

          set((s) => ({
            users: s.users.map((u) => {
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
            get().appendActivity(
              'lead_changed',
              `Changed Next-Important Lead to ${target.name}`,
            );
            get().emitNotification(
              target.uid,
              'lead_promoted',
              'You are now Next-Important Lead',
              'Superadmin assigned you as the Next-Important Lead.',
            );
          }
        },

        deleteTeamMember: (uid) => {
          const target = get().users.find((u) => u.uid === uid);
          if (!target) return;
          if (
            uid === 'admin_1' ||
            target.email.toLowerCase() === 'corenishanth@gmail.com'
          ) {
            return;
          }

          set((s) => {
            const remainingUsers = s.users.filter((u) => u.uid !== uid);
            const fallbackLead =
              remainingUsers.find((u) => u.role === 'admin')?.uid ||
              remainingUsers.find((u) => u.role === 'lead' && u.isNextImportantLead)
                ?.uid ||
              remainingUsers.find((u) => u.role === 'lead')?.uid ||
              'admin_1';
            const cleanedWorks = detachDeletedUserFromWorks(
              s.works,
              uid,
              fallbackLead,
            );
            return {
              users: remainingUsers,
              works: cleanedWorks,
              notifications: s.notifications.filter((n) => n.userId !== uid),
              activeDemoUid:
                s.activeDemoUid === uid
                  ? remainingUsers[0]?.uid || 'admin_1'
                  : s.activeDemoUid,
            };
          });

          get().appendActivity(
            'member_deleted',
            `Deleted staff/lead account: ${target.name}`,
          );
          if (get().authUser) {
            void deleteUserProfile(uid).catch(reportSyncError);
          }
        },

        uploadAvatar: async (uid, localUri, mimeType) => {
          const url = await uploadProfileAvatar(uid, localUri, mimeType);
          get().updateTeamMember(uid, {});
          set((s) => ({
            users: s.users.map((u) =>
              u.uid === uid ? { ...u, avatarUrl: url } : u,
            ),
          }));
          const updated = get().users.find((u) => u.uid === uid);
          if (updated && get().authUser) {
            void syncUserProfile(updated).catch(reportSyncError);
          }
          return url;
        },

        createWork: (input) => {
          const now = new Date().toISOString();
          const { users, hoursPerDay, authUser } = get();
          const current = getCurrentUser();
          const userMap = new Map(users.map((u) => [u.uid, u]));
          const safeHours = Math.max(0.25, Number(input.totalHours) || 8);
          const { workDays } = calculateDaysFromHours(safeHours, hoursPerDay);
          const startIso = input.scheduledStartAt || now;
          const endIso =
            input.scheduledEndAt || computeWorkingEndTime(startIso, safeHours);
          const isInstant = input.scheduleType === 'instant';

          const work: WorkItem = {
            id: uidGen('work'),
            orgId: current.orgId || 'default_org',
            title: input.title.trim(),
            description: input.description.trim(),
            scheduleType: input.scheduleType,
            totalHours: safeHours,
            calculatedDays: workDays,
            scheduledStartAt: startIso,
            scheduledEndAt: endIso,
            postEndReminderMinutes: Math.max(
              1,
              Number(input.postEndReminderMinutes) || 10,
            ),
            createdBy: current.uid,
            leadId: input.leadId,
            staffIds: input.staffIds,
            status: isInstant ? 'ongoing' : 'pending',
            startedAt: isInstant ? now : undefined,
            steps: input.steps.map((st) => ({
              id: uidGen('step'),
              title: st.title.trim(),
              inchargeId: st.inchargeId,
              inchargeName: st.inchargeId
                ? userMap.get(st.inchargeId)?.name
                : undefined,
              completed: false,
              reminderMinutes: Math.max(1, Number(st.reminderMinutes) || 15),
            })),
            autoReminderMinutes: Math.max(
              1,
              Number(input.autoReminderMinutes) || 30,
            ),
            totalDurationSeconds: 0,
            isPriority: Boolean(input.isPriority),
            attachments: [],
            createdAt: now,
            updatedAt: now,
          };

          set((s) => ({
            works: [work, ...s.works],
            users: applyWorkScheduleStaffStatus(s.users, work.staffIds, now),
          }));

          const deadlineLabel = work.scheduledEndAt
            ? new Date(work.scheduledEndAt).toLocaleString()
            : 'Flexible';
          const assignedAtLabel = new Date(now).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          const priorityLabel = work.isPriority ? 'HIGH PRIORITY' : 'Normal';
          const scheduleBody = `Assigned by: ${current.name} · Priority: ${priorityLabel} · Deadline: ${deadlineLabel} · Assigned at ${assignedAtLabel}. ${formatScheduleInstructionsNotification(work)}`;
          work.staffIds.forEach((sid) => {
            get().emitNotification(
              sid,
              isInstant ? 'work_started' : 'work_assigned',
              `${isInstant ? 'Instant Work Started' : 'New Task Assigned'}: ${work.title}`,
              scheduleBody,
              work.id,
              { vibrate: isInstant || work.isPriority },
            );
          });

          get().appendActivity(
            'work_created',
            `Scheduled "${work.title}" (${work.totalHours}h / ${work.calculatedDays}d)`,
            work.id,
          );
          if (authUser) {
            void saveWorkInDb(work).catch(reportSyncError);
          }
          return work;
        },

        updateWork: (workId, patch) => {
          const { users, hoursPerDay, authUser } = get();
          const userMap = new Map(users.map((u) => [u.uid, u]));
          const now = new Date().toISOString();
          let updatedWork: WorkItem | null = null;

          set((s) => ({
            works: s.works.map((w) => {
              if (w.id !== workId) return w;
              const nextHours =
                patch.totalHours !== undefined
                  ? Math.max(0.25, Number(patch.totalHours) || 8)
                  : w.totalHours;
              const { workDays } = calculateDaysFromHours(nextHours, hoursPerDay);
              const nextStart = patch.scheduledStartAt ?? w.scheduledStartAt ?? now;
              const nextEnd =
                patch.scheduledEndAt ??
                (patch.totalHours !== undefined || patch.scheduledStartAt !== undefined
                  ? computeWorkingEndTime(nextStart, nextHours)
                  : w.scheduledEndAt);

              updatedWork = {
                ...w,
                title: patch.title !== undefined ? patch.title.trim() : w.title,
                description:
                  patch.description !== undefined
                    ? patch.description.trim()
                    : w.description,
                scheduleType: patch.scheduleType ?? w.scheduleType,
                totalHours: nextHours,
                calculatedDays: workDays,
                scheduledStartAt: nextStart,
                scheduledEndAt: nextEnd,
                postEndReminderMinutes:
                  patch.postEndReminderMinutes !== undefined
                    ? Math.max(1, Number(patch.postEndReminderMinutes) || 10)
                    : w.postEndReminderMinutes,
                leadId: patch.leadId ?? w.leadId,
                staffIds: patch.staffIds ?? w.staffIds,
                autoReminderMinutes:
                  patch.autoReminderMinutes !== undefined
                    ? Math.max(1, Number(patch.autoReminderMinutes) || 30)
                    : w.autoReminderMinutes,
                isPriority: patch.isPriority ?? w.isPriority,
                steps: patch.steps
                  ? patch.steps.map((st) => ({
                      id: uidGen('step'),
                      title: st.title.trim(),
                      inchargeId: st.inchargeId,
                      inchargeName: st.inchargeId
                        ? userMap.get(st.inchargeId)?.name
                        : undefined,
                      completed: false,
                      reminderMinutes: Math.max(
                        1,
                        Number(st.reminderMinutes) || 15,
                      ),
                    }))
                  : w.steps,
                updatedAt: now,
              };
              return updatedWork;
            }),
          }));

          if (updatedWork) {
            get().appendActivity(
              'work_updated',
              `Updated schedule "${(updatedWork as WorkItem).title}"`,
              workId,
            );
            if (authUser) {
              void saveWorkInDb(updatedWork).catch(reportSyncError);
            }
          }
        },

        deleteWork: (workId) => {
          const target = get().works.find((w) => w.id === workId);
          set((s) => {
            const remainingWorks = s.works.filter((w) => w.id !== workId);
            return {
              works: remainingWorks,
              users: target
                ? reconcileStaffStatusAfterWorkChange(
                    s.users,
                    remainingWorks,
                    target.staffIds,
                    new Date().toISOString(),
                  )
                : s.users,
              messages: s.messages.filter((m) => m.workId !== workId),
              notifications: s.notifications.filter((n) => n.workId !== workId),
            };
          });
          if (target) {
            get().appendActivity('work_deleted', `Deleted work "${target.title}"`);
          }
          if (get().authUser) {
            void deleteWorkInDb(workId).catch(reportSyncError);
          }
        },

        togglePriority: (workId) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work) return;
          const nextPriority = !work.isPriority;
          set((s) => ({
            works: s.works.map((w) =>
              w.id === workId ? { ...w, isPriority: nextPriority } : w,
            ),
          }));
          if (get().authUser) {
            void updateWorkFieldsInDb(workId, { isPriority: nextPriority }).catch(
              reportSyncError,
            );
          }
        },

        toggleWorkStep: (workId, stepId) => {
          const current = getCurrentUser();
          const now = new Date().toISOString();
          let nextSteps: WorkItem['steps'] = [];
          const targetWork = get().works.find((w) => w.id === workId);

          set((s) => ({
            works: s.works.map((w) => {
              if (w.id !== workId) return w;
              nextSteps = w.steps.map((st) =>
                st.id === stepId
                  ? {
                      ...st,
                      completed: !st.completed,
                      completedAt: !st.completed ? now : undefined,
                      completedBy: !st.completed ? current.name : undefined,
                    }
                  : st,
              );
              return { ...w, steps: nextSteps, updatedAt: now };
            }),
          }));

          if (targetWork && nextSteps.length > 0) {
            const doneCount = nextSteps.filter((st) => st.completed).length;
            const pct = Math.round((doneCount / nextSteps.length) * 100);
            const notifyIds = new Set<string>([
              targetWork.leadId,
              ...get()
                .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
                .map((u) => u.uid),
            ]);
            notifyIds.forEach((uid) => {
              if (uid !== current.uid) {
                get().emitNotification(
                  uid,
                  'task_progress',
                  `Progress Update (${pct}%): ${targetWork.title}`,
                  `${current.name} updated steps (${doneCount}/${nextSteps.length} completed).`,
                  workId,
                );
              }
            });
          }

          if (get().authUser && nextSteps.length > 0) {
            void updateWorkFieldsInDb(workId, { steps: nextSteps }).catch(
              reportSyncError,
            );
          }
        },

        acceptWork: (workId) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work) return;
          const current = getCurrentUser();
          const notifyIds = new Set<string>([
            work.leadId,
            ...get()
              .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
              .map((u) => u.uid),
          ]);
          notifyIds.forEach((uid) => {
            if (uid !== current.uid) {
              get().emitNotification(
                uid,
                'task_accepted',
                `Task Accepted: ${work.title}`,
                `${current.name} accepted the assigned work.`,
                workId,
              );
            }
          });
          get().appendActivity(
            'task_accepted',
            `${current.name} accepted "${work.title}"`,
            workId,
          );
        },

        startWork: (workId) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work || work.status === 'ongoing') return;
          const current = getCurrentUser();
          const now = new Date().toISOString();

          set((s) => ({
            works: s.works.map((w) =>
              w.id === workId
                ? { ...w, status: 'ongoing', startedAt: now, updatedAt: now }
                : w,
            ),
            users: s.users.map((u) =>
              work.staffIds.includes(u.uid)
                ? { ...u, staffStatus: 'on_duty', updatedAt: now }
                : u,
            ),
          }));

          const notifyIds = new Set<string>([
            work.leadId,
            ...get()
              .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
              .map((u) => u.uid),
          ]);
          notifyIds.forEach((uid) => {
            if (uid !== current.uid) {
              get().emitNotification(
                uid,
                'work_started',
                `Work Started: ${work.title}`,
                `${current.name} started working on "${work.title}".`,
                workId,
              );
            }
          });

          get().appendActivity(
            'work_started',
            `Started "${work.title}" (live timer active)`,
            workId,
          );
          if (get().authUser) {
            void updateWorkFieldsInDb(workId, {
              status: 'ongoing',
              startedAt: now,
            }).catch(reportSyncError);
          }
        },

        completeWork: (workId) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work || work.status === 'completed') return;
          const current = getCurrentUser();
          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();
          const finalDuration = getLiveElapsedSeconds(work, nowMs);

          set((s) => {
            const nextWorks = s.works.map((w) =>
              w.id === workId
                ? {
                    ...w,
                    status: 'completed' as const,
                    completedAt: now,
                    totalDurationSeconds: finalDuration,
                    updatedAt: now,
                  }
                : w,
            );
            return {
              works: nextWorks,
              users: reconcileStaffStatusAfterWorkChange(
                s.users,
                nextWorks,
                work.staffIds,
                now,
              ),
            };
          });

          const notifyIds = new Set<string>([
            work.leadId,
            ...get()
              .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
              .map((u) => u.uid),
          ]);
          notifyIds.forEach((uid) => {
            get().emitNotification(
              uid,
              'work_completed',
              `Completed: ${work.title}`,
              `${current.name} completed "${work.title}" in ${formatDurationSeconds(finalDuration)}.`,
              workId,
              { vibrate: true },
            );
          });
          get().appendActivity(
            'work_completed',
            `Completed "${work.title}" in ${formatDurationSeconds(finalDuration)}`,
            workId,
          );
          if (get().authUser) {
            void updateWorkFieldsInDb(workId, {
              status: 'completed',
              completedAt: now,
              totalDurationSeconds: finalDuration,
            }).catch(reportSyncError);
          }
        },

        reopenWork: (workId, reason) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work) return;
          const current = getCurrentUser();
          const now = new Date().toISOString();

          set((s) => ({
            works: s.works.map((w) =>
              w.id === workId
                ? { ...w, status: 'ongoing', completedAt: undefined, updatedAt: now }
                : w,
            ),
          }));

          work.staffIds.forEach((sid) => {
            get().emitNotification(
              sid,
              'task_reopened',
              `Task Reopened: ${work.title}`,
              `${current.name} reopened "${work.title}"${reason ? `: ${reason}` : '.'}`,
              workId,
              { vibrate: true },
            );
          });
          get().appendActivity(
            'task_reopened',
            `Reopened "${work.title}"${reason ? ` (${reason})` : ''}`,
            workId,
          );
          if (get().authUser) {
            void updateWorkFieldsInDb(workId, {
              status: 'ongoing',
              completedAt: null,
            }).catch(reportSyncError);
          }
        },

        requestDeadlineExtension: (workId, extraHours, reason) => {
          const work = get().works.find((w) => w.id === workId);
          if (!work) return;
          const current = getCurrentUser();
          const notifyIds = new Set<string>([
            work.leadId,
            ...get()
              .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
              .map((u) => u.uid),
          ]);
          notifyIds.forEach((uid) => {
            if (uid !== current.uid) {
              get().emitNotification(
                uid,
                'extension_requested',
                `Time Extension Requested: ${work.title}`,
                `${current.name} requested +${extraHours}h: ${reason || 'Additional time needed.'}`,
                workId,
                { vibrate: true },
              );
            }
          });
          get().appendActivity(
            'extension_requested',
            `${current.name} requested +${extraHours}h for "${work.title}"`,
            workId,
          );
        },

        addWorkAttachment: async (workId, fileName, localUri, mimeType) => {
          const current = getCurrentUser();
          const url = await uploadWorkAttachment(
            workId,
            fileName,
            localUri,
            mimeType,
          );
          const attachment: WorkAttachment = {
            id: uidGen('att'),
            name: fileName,
            url,
            mimeType: mimeType || 'application/octet-stream',
            uploadedBy: current.name,
            createdAt: new Date().toISOString(),
          };

          let nextAttachments: WorkAttachment[] = [];
          set((s) => ({
            works: s.works.map((w) => {
              if (w.id !== workId) return w;
              nextAttachments = [...(w.attachments || []), attachment];
              return { ...w, attachments: nextAttachments };
            }),
          }));

          if (get().authUser) {
            void updateWorkFieldsInDb(workId, {
              attachments: nextAttachments,
            }).catch(reportSyncError);
          }

          const targetWork = get().works.find((w) => w.id === workId);
          if (targetWork) {
            const notifyIds = new Set<string>([
              targetWork.leadId,
              ...get()
                .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
                .map((u) => u.uid),
            ]);
            notifyIds.forEach((uid) => {
              if (uid !== current.uid) {
                get().emitNotification(
                  uid,
                  'evidence_submitted',
                  `Evidence Submitted: ${targetWork.title}`,
                  `${current.name} uploaded "${fileName}" as completion evidence.`,
                  workId,
                );
              }
            });
          }
          return attachment;
        },

        sendManualReminder: (workId, staffId) => {
          const work = get().works.find((w) => w.id === workId);
          const staff = get().users.find((u) => u.uid === staffId);
          if (!work || !staff) return;

          const pendingSteps = work.steps
            .filter((s) => !s.completed)
            .map((s) => s.title)
            .slice(0, 3)
            .join(', ');

          get().emitNotification(
            staffId,
            'manual_reminder',
            `Reminder: ${work.title}`,
            pendingSteps
              ? `Next steps: ${pendingSteps}`
              : 'Please review and update your progress.',
            workId,
            { vibrate: true },
          );
          get().appendActivity(
            'manual_reminder',
            `Sent reminder to ${staff.name} for "${work.title}"`,
            workId,
          );
        },

        postWorkMessage: (workId, body, isProblem, recipientId) => {
          const clean = body.trim();
          if (!clean) return;
          const work = get().works.find((w) => w.id === workId);
          if (!work) return;

          const current = getCurrentUser();
          const recipient = recipientId
            ? get().users.find((u) => u.uid === recipientId)
            : undefined;

          const msg: WorkMessage = {
            id: uidGen('msg'),
            orgId: current.orgId || 'default_org',
            workId,
            senderId: current.uid,
            senderName: current.name,
            senderRole: current.role,
            recipientId: recipient?.uid,
            recipientName: recipient?.name,
            body: clean,
            isProblem,
            createdAt: new Date().toISOString(),
          };

          set((s) => ({ messages: [...s.messages, msg] }));

          if (isProblem) {
            const notifyIds = new Set<string>([
              work.leadId,
              ...get()
                .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
                .map((u) => u.uid),
            ]);
            notifyIds.forEach((uid) => {
              if (uid !== current.uid) {
                get().emitNotification(
                  uid,
                  'problem_reported',
                  `Problem Reported: ${work.title}`,
                  `${current.name}: ${clean}`,
                  workId,
                  { vibrate: true },
                );
              }
            });
          } else if (
            current.role === 'admin' ||
            current.role === 'superadmin' ||
            current.role === 'lead'
          ) {
            work.staffIds.forEach((sid) => {
              if (sid !== current.uid) {
                get().emitNotification(
                  sid,
                  'admin_message',
                  `Message from ${current.name}: ${work.title}`,
                  clean,
                  workId,
                );
              }
            });
          } else {
            const notifyIds = new Set<string>([
              work.leadId,
              ...get()
                .users.filter((u) => u.role === 'admin' || u.role === 'superadmin')
                .map((u) => u.uid),
            ]);
            notifyIds.forEach((uid) => {
              if (uid !== current.uid) {
                get().emitNotification(
                  uid,
                  'admin_message',
                  `Staff Comment: ${work.title}`,
                  `${current.name}: ${clean}`,
                  workId,
                );
              }
            });
          }

          if (get().authUser) {
            void saveWorkMessageInDb(msg).catch(reportSyncError);
          }
        },

        deleteWorkMessage: (workId, messageId) => {
          set((s) => ({
            messages: s.messages.filter((m) => m.id !== messageId),
          }));
          if (get().authUser) {
            void deleteWorkMessageInDb(workId, messageId).catch(reportSyncError);
          }
        },

        runAutoStepReminders: () => {
          const { works, notificationSettings, authUser } = get();
          if (!notificationSettings.autoRemindersEnabled) return 0;

          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          let sent = 0;

          const triggers = findAutoReminderTriggers(works, nowMs);
          for (const t of triggers) {
            t.targetStaffIds.forEach((uid) => {
              get().emitNotification(
                uid,
                'auto_nudge',
                `Step Reminder: ${t.work.title}`,
                `Pending step "${t.nextStepTitle}" needs attention.`,
                t.work.id,
              );
            });
            sent += 1;
          }

          const endAlarms = findEndTimeAlarmWorks(works, nowMs);
          for (const w of endAlarms) {
            [...w.staffIds, w.leadId].forEach((uid) => {
              get().emitNotification(
                uid,
                'end_alarm',
                `End Time Reached: ${w.title}`,
                'Fixed working end time has been reached.',
                w.id,
                { alarm: true },
              );
            });
            set((s) => ({
              works: s.works.map((item) =>
                item.id === w.id
                  ? { ...item, endAlarmTriggeredAt: nowIso }
                  : item,
              ),
            }));
            if (authUser) {
              void updateWorkFieldsInDb(w.id, {
                endAlarmTriggeredAt: nowIso,
              }).catch(reportSyncError);
            }
            sent += 1;
          }

          const postEndReminders = findPostEndGentleReminders(works, nowMs);
          for (const w of postEndReminders) {
            w.staffIds.forEach((uid) => {
              get().emitNotification(
                uid,
                'step_reminder',
                `Post-End Reminder: ${w.title}`,
                'Work is past scheduled end time. Please wrap up or report blockers.',
                w.id,
                { vibrate: true },
              );
            });
            set((s) => ({
              works: s.works.map((item) =>
                item.id === w.id
                  ? { ...item, lastPostEndReminderAt: nowIso }
                  : item,
              ),
            }));
            if (authUser) {
              void updateWorkFieldsInDb(w.id, {
                lastPostEndReminderAt: nowIso,
              }).catch(reportSyncError);
            }
            sent += 1;
          }

          return sent;
        },

        markNotificationRead: (id) => {
          const readAt = new Date().toISOString();
          set((s) => ({
            notifications: s.notifications.map((n) =>
              n.id === id ? { ...n, read: true, readAt } : n,
            ),
          }));
          if (get().authUser) {
            void markNotificationReadInDb(id, readAt).catch(reportSyncError);
          }
        },

        markAllNotificationsRead: () => {
          const readAt = new Date().toISOString();
          const current = getCurrentUser();
          const targetIds = get()
            .notifications.filter(
              (n) =>
                !n.read &&
                (current.role === 'admin' ||
                  current.role === 'superadmin' ||
                  n.userId === current.uid),
            )
            .map((n) => n.id);
          set((s) => ({
            notifications: s.notifications.map((n) => ({
              ...n,
              read: true,
              readAt: n.readAt || readAt,
            })),
          }));
          if (get().authUser && targetIds.length > 0) {
            void markAllNotificationsReadInDb(targetIds, readAt).catch(
              reportSyncError,
            );
          }
        },

        deleteNotification: (id) => {
          set((s) => ({
            notifications: s.notifications.filter((n) => n.id !== id),
          }));
          if (get().authUser) {
            void deleteNotificationInDb(id).catch(reportSyncError);
          }
        },

        clearAllNotifications: () => {
          const current = getCurrentUser();
          const targetIds = get()
            .notifications.filter(
              (n) => current.role === 'admin' || n.userId === current.uid,
            )
            .map((n) => n.id);
          set((s) => ({
            notifications:
              current.role === 'admin'
                ? []
                : s.notifications.filter((n) => n.userId !== current.uid),
          }));
          if (get().authUser) {
            targetIds.forEach((id) => {
              void deleteNotificationInDb(id).catch(reportSyncError);
            });
          }
        },

        deleteActivity: (id) => {
          set((s) => ({
            activities: s.activities.filter((a) => a.id !== id),
          }));
          if (get().authUser) {
            void deleteActivityInDb(id).catch(reportSyncError);
          }
        },

        clearAllActivities: () => set({ activities: [] }),

        resetToSuperadminOnly: () =>
          set((s) => ({
            users: SEED_USERS,
            works: [],
            messages: [],
            notifications: [],
            activities: [],
            activeDemoUid: 'admin_1',
            language: s.language,
            theme: s.theme,
            notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
          })),
      };
    },
    {
      name: 'tasktrack-mobile-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        users: state.users,
        works: state.works,
        messages: state.messages,
        notifications: state.notifications,
        activities: state.activities,
        activeDemoUid: state.activeDemoUid,
        domainPreset: state.domainPreset,
        hoursPerDay: state.hoursPerDay,
        language: state.language,
        theme: state.theme,
        notificationSettings: state.notificationSettings,
        categoryPreferences: state.categoryPreferences,
        pendingNotificationQueue: state.pendingNotificationQueue,
      }),
    },
  ),
);
