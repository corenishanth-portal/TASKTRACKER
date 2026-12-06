/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { AlertTriangle, CalendarClock, Play, X } from 'lucide-react';
import { useTaskTrackStore } from './hooks/useTaskTrackStore';
import { UserProfile, WorkItem } from './types/domain';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashLoginScreen } from './components/SplashLoginScreen';
import { LayoutShell, NavTabKey } from './components/LayoutShell';
import { DashboardPage } from './pages/DashboardPage';
import { WorkTrackerPage } from './pages/WorkTrackerPage';
import { TeamSetupPage } from './pages/TeamSetupPage';
import { HistoryExportPage } from './pages/HistoryExportPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkDetailDrawer } from './components/WorkDetailDrawer';
import { CreateStaffModal } from './components/CreateStaffModal';
import { CreateWorkModal } from './components/CreateWorkModal';
import { NotificationCenterDrawer } from './components/NotificationCenterDrawer';
import {
  DESKTOP_CARD_SHADOW,
  RNThemeProvider,
  RN_FONTS,
  useAppTheme,
} from './theme/rnTheme';
import { RNButton } from './components/RNPrimitives';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';

function TaskTrackAppContent({ store }: { store: ReturnType<typeof useTaskTrackStore> }) {
  const theme = useAppTheme();

  const [enteredWorkspace, setEnteredWorkspace] = useState(false);

  useEffect(() => {
    if (store.authReady && store.authUser) {
      setEnteredWorkspace(true);
    } else if (store.authReady && !store.authUser) {
      setEnteredWorkspace(false);
    }
  }, [store.authReady, store.authUser]);
  const [activeTab, setActiveTab] = useState<NavTabKey>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<UserProfile | null>(null);
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<WorkItem | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingUpcomingConfirmWork, setPendingUpcomingConfirmWork] = useState<WorkItem | null>(
    null,
  );

  useEffect(() => {
    if (!pendingUpcomingConfirmWork || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingUpcomingConfirmWork(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingUpcomingConfirmWork]);

  const selectedWork = useMemo(
    () => store.state.works.find((w) => w.id === selectedWorkId) || null,
    [store.state.works, selectedWorkId],
  );

  const leads = useMemo(
    () => store.state.users.filter((u) => u.role === 'lead' || u.role === 'admin'),
    [store.state.users],
  );

  const openCreateStaff = () => {
    setEditingMember(null);
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: UserProfile) => {
    setEditingMember(member);
    setStaffModalOpen(true);
  };

  const openCreateWork = () => {
    setEditingWork(null);
    setWorkModalOpen(true);
  };

  const openEditWork = (work: WorkItem) => {
    setEditingWork(work);
    setWorkModalOpen(true);
  };

  const errorBanner = store.apiError ? (
    <View
      accessibilityRole="alert"
      style={[
        styles.errorBanner,
        DESKTOP_CARD_SHADOW,
        { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
      ]}
    >
      <View style={styles.errorBannerLeft}>
        <AlertTriangle size={16} color={theme.amberText} />
        <Text style={[styles.errorBannerText, { color: theme.amberText }]}>
          {store.apiError}
        </Text>
      </View>
      <Pressable
        onPress={store.dismissApiError}
        accessibilityRole="button"
        accessibilityLabel="Dismiss status notice"
        style={[
          styles.errorDismissBtn,
          Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
        ]}
      >
        <X size={16} color={theme.amberText} />
      </Pressable>
    </View>
  ) : null;

  return (
    <SafeAreaView style={[styles.safeRoot, { backgroundColor: theme.bgCanvas }]}>
      <StatusBar barStyle={store.state.theme === 'dark' ? 'light-content' : 'dark-content'} />
      <PWAInstallPrompt />

      {!enteredWorkspace ? (
        <View style={styles.splashWrap}>
          {errorBanner ? <View style={styles.floatingBanner}>{errorBanner}</View> : null}
          <SplashLoginScreen
            users={store.state.users}
            language={store.state.language}
            onSelectDemoUser={(uid) => {
              store.switchDemoUser(uid);
              setEnteredWorkspace(true);
            }}
            onGoogleSignIn={async () => {
              const user = await store.handleGoogleSignIn();
              setEnteredWorkspace(true);
              return user;
            }}
            onEmailSignIn={async (email, password) => {
              const user = await store.handleEmailSignIn(email, password);
              setEnteredWorkspace(true);
              return user;
            }}
            onToggleLanguage={store.toggleLanguage}
          />
        </View>
      ) : (
        <>
          <LayoutShell
            currentUser={store.currentUser}
            users={store.state.users}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            theme={store.state.theme}
            onToggleTheme={store.toggleTheme}
            language={store.state.language}
            onToggleLanguage={store.toggleLanguage}
            unreadNotifications={store.unreadNotificationCount}
            bellRingTrigger={store.bellRingTrigger}
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenCreateStaff={openCreateStaff}
            onOpenCreateWork={openCreateWork}
            onSwitchUser={store.switchDemoUser}
            onSignOutToSplash={() => {
              void store.attemptLogout().then((res) => {
                if (res.allowed) setEnteredWorkspace(false);
              });
            }}
          >
            {errorBanner}

            {activeTab === 'dashboard' ? (
              <DashboardPage
                currentUser={store.currentUser}
                users={store.state.users}
                works={store.scopedWorks}
                messages={store.state.messages}
                onOpenWork={(id) => setSelectedWorkId(id)}
                onStartWork={store.startWork}
                onRequestUpcomingStart={(w) => setPendingUpcomingConfirmWork(w)}
                onPauseWork={store.pauseWork}
                onCompleteWork={store.completeWork}
                onEditWork={openEditWork}
                onDeleteWork={store.deleteWork}
                onSendManualWorkReminder={store.sendManualWorkReminder}
                onSendManualStaffReminder={store.sendManualStaffReminder}
                onSendMessage={store.sendWorkMessage}
                onOpenCreateStaff={openCreateStaff}
                onOpenCreateWork={openCreateWork}
                onChangeNextImportantLead={store.setNextImportantLead}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            ) : null}

            {activeTab === 'works' ? (
              <WorkTrackerPage
                currentUser={store.currentUser}
                users={store.state.users}
                works={store.scopedWorks}
                messages={store.state.messages}
                searchQuery={searchQuery}
                onOpenWork={(id) => setSelectedWorkId(id)}
                onStartWork={store.startWork}
                onRequestUpcomingStart={(w) => setPendingUpcomingConfirmWork(w)}
                onPauseWork={store.pauseWork}
                onCompleteWork={store.completeWork}
                onEditWork={openEditWork}
                onDeleteWork={store.deleteWork}
                onSendManualWorkReminder={store.sendManualWorkReminder}
                onSendManualStaffReminder={store.sendManualStaffReminder}
                onSendMessage={store.sendWorkMessage}
                onOpenCreateWork={openCreateWork}
              />
            ) : null}

            {activeTab === 'team' ? (
              <TeamSetupPage
                currentUser={store.currentUser}
                users={store.state.users}
                onOpenCreateStaff={openCreateStaff}
                onEditMember={openEditStaff}
                onDeleteMember={store.deleteTeamMember}
                onUpdateMember={store.updateTeamMember}
                onChangeNextImportantLead={store.setNextImportantLead}
                onSetLogoutPermission={store.setLogoutPermission}
              />
            ) : null}

            {activeTab === 'history' ? (
              <HistoryExportPage
                currentUser={store.currentUser}
                works={store.scopedWorks}
                users={store.state.users}
                activities={store.state.activities}
                onOpenWork={(id) => setSelectedWorkId(id)}
                onDeleteWork={store.deleteWork}
                onDeleteActivity={store.deleteActivity}
                onClearAllActivities={store.clearAllActivities}
              />
            ) : null}

            {activeTab === 'settings' ? (
              <SettingsPage
                domainPreset={store.state.domainPreset}
                onSelectPreset={store.setDomainPreset}
                hoursPerDay={store.state.hoursPerDay}
                onSelectHoursPerDay={store.setHoursPerDay}
                language={store.state.language}
                onToggleLanguage={store.toggleLanguage}
                theme={store.state.theme}
                onToggleTheme={store.toggleTheme}
                notificationSettings={store.state.notificationSettings}
                onUpdateNotificationSettings={store.updateNotificationSettings}
                onResetWorkspace={store.resetToSuperadminOnly}
              />
            ) : null}
          </LayoutShell>

          <WorkDetailDrawer
            work={selectedWork}
            users={store.state.users}
            messages={store.state.messages}
            currentUser={store.currentUser}
            onClose={() => setSelectedWorkId(null)}
            onStartWork={store.startWork}
            onRequestUpcomingStart={(w) => setPendingUpcomingConfirmWork(w)}
            onPauseWork={store.pauseWork}
            onToggleStep={store.toggleWorkStep}
            onDeleteStep={store.deleteWorkStep}
            onCompleteWork={store.completeWork}
            onTogglePriority={store.toggleWorkPriority}
            onEditWork={openEditWork}
            onDeleteWork={store.deleteWork}
            onSendManualWorkReminder={store.sendManualWorkReminder}
            onSendManualStaffReminder={store.sendManualStaffReminder}
            onSendMessage={store.sendWorkMessage}
            onDeleteMessage={store.deleteWorkMessage}
          />

          <CreateStaffModal
            open={staffModalOpen}
            leads={leads}
            editingMember={editingMember}
            isCallerSuperadmin={
              store.currentUser.email.toLowerCase() === 'corenishanth@gmail.com'
            }
            onClose={() => {
              setStaffModalOpen(false);
              setEditingMember(null);
            }}
            onCreateMember={store.addTeamMember}
            onUpdateMember={store.updateTeamMember}
          />

          <CreateWorkModal
            open={workModalOpen}
            users={store.state.users}
            currentUser={store.currentUser}
            domainPreset={store.state.domainPreset}
            hoursPerDay={store.state.hoursPerDay}
            editingWork={editingWork}
            onClose={() => {
              setWorkModalOpen(false);
              setEditingWork(null);
            }}
            onCreateWork={store.createWork}
            onUpdateWork={store.updateWork}
          />

          <NotificationCenterDrawer
            open={notifOpen}
            notifications={store.scopedNotifications}
            settings={store.state.notificationSettings}
            onClose={() => setNotifOpen(false)}
            onMarkRead={store.markNotificationRead}
            onMarkAllRead={store.markAllNotificationsRead}
            onDeleteNotification={store.deleteNotification}
            onClearAllNotifications={store.clearAllNotifications}
            onUpdateSettings={store.updateNotificationSettings}
            onTriggerAutoStepCheck={store.runAutoStepReminders}
            onOpenWork={(id) => setSelectedWorkId(id)}
          />

          {/* Up-Coming Work Auto Start-Time Confirmation Modal */}
          <Modal
            visible={Boolean(pendingUpcomingConfirmWork)}
            transparent
            animationType="fade"
            onRequestClose={() => setPendingUpcomingConfirmWork(null)}
          >
            {pendingUpcomingConfirmWork ? (
              <View style={[styles.modalBackdrop, { backgroundColor: theme.backdrop }]}>
                <View
                  accessibilityRole="dialog"
                  accessibilityLabel="Start Up-Coming Work Confirmation"
                  style={[
                    styles.confirmDialog,
                    DESKTOP_CARD_SHADOW,
                    { backgroundColor: theme.bgSurface, borderColor: theme.accentBorder },
                  ]}
                >
                  <View style={styles.confirmTop}>
                    <View style={styles.confirmLeft}>
                      <View style={[styles.confirmIconBox, { backgroundColor: theme.accent }]}>
                        <CalendarClock size={18} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.confirmTitle, { color: theme.textPrimary }]}>
                          Start Up-Coming Work Now?
                        </Text>
                        <Text numberOfLines={1} style={[styles.confirmSub, { color: theme.textMuted }]}>
                          {pendingUpcomingConfirmWork.title}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() => setPendingUpcomingConfirmWork(null)}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel start confirmation"
                      style={[styles.confirmClose, { borderColor: theme.border }]}
                    >
                      <X size={16} color={theme.textPrimary} />
                    </Pressable>
                  </View>

                  <Text style={[styles.confirmBody, { color: theme.textSecondary }]}>
                    Starting this Up-Coming work will automatically set the start time to{' '}
                    <Text style={{ fontWeight: '700', color: theme.textPrimary }}>now</Text> and adjust
                    its fixed working end time for{' '}
                    <Text style={{ fontWeight: '700', color: theme.textPrimary }}>
                      {pendingUpcomingConfirmWork.totalHours}h ({pendingUpcomingConfirmWork.calculatedDays} working day(s))
                    </Text>
                    .
                  </Text>

                  <View style={styles.confirmActions}>
                    <RNButton
                      theme={theme}
                      variant="secondary"
                      compact
                      label="Not Yet"
                      onPress={() => setPendingUpcomingConfirmWork(null)}
                    />
                    <RNButton
                      theme={theme}
                      variant="primary"
                      compact
                      label="Confirm & Set Start Time"
                      icon={<Play size={13} color="#FFFFFF" />}
                      onPress={() => {
                        store.startWork(pendingUpcomingConfirmWork.id);
                        setPendingUpcomingConfirmWork(null);
                      }}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </Modal>
        </>
      )}
    </SafeAreaView>
  );
}

function ThemedAppRoot() {
  const store = useTaskTrackStore();
  return (
    <RNThemeProvider mode={store.state.theme}>
      <TaskTrackAppContent store={store} />
    </RNThemeProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemedAppRoot />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    width: '100%',
    minHeight: Platform.OS === 'web' ? ('100%' as unknown as number) : undefined,
  },
  splashWrap: {
    flex: 1,
    position: 'relative',
  },
  floatingBanner: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    zIndex: 40,
  },
  errorBanner: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorBannerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorBannerText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
  errorDismissBtn: {
    padding: 4,
    borderRadius: 8,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  confirmDialog: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  confirmTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  confirmLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  confirmSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  confirmClose: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBody: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 4,
  },
});
