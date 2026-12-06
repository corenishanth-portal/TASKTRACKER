import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Timer,
  UserPlus,
  Users,
} from 'lucide-react';
import { UserProfile, WorkItem, WorkMessage } from '../types/domain';
import { categorizeWorks } from '../utils/workRules';
import { AnimatedNumber } from '../components/MotionPrimitives';
import { FireWavesBackdrop, FlameEmberIcon } from '../components/FireMotion';
import { PrioritySpotlight } from '../components/PrioritySpotlight';
import { ChartsPanel } from '../components/ChartsPanel';
import { WorkCard } from '../components/WorkCard';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { DESKTOP_CARD_SHADOW, RN_FONTS, useAppTheme } from '../theme/rnTheme';
import { RNButton } from '../components/RNPrimitives';

interface DashboardPageProps {
  currentUser: UserProfile;
  users: UserProfile[];
  works: WorkItem[];
  messages: WorkMessage[];
  onOpenWork: (workId: string) => void;
  onStartWork: (workId: string) => void;
  onRequestUpcomingStart: (work: WorkItem) => void;
  onPauseWork: (workId: string) => void;
  onCompleteWork: (workId: string) => void;
  onEditWork: (work: WorkItem) => void;
  onDeleteWork: (workId: string) => void;
  onSendManualWorkReminder: (workId: string) => void;
  onSendManualStaffReminder: (workId: string, staffUid: string) => void;
  onSendMessage: (
    workId: string,
    body: string,
    isProblem: boolean,
    recipientId?: string,
  ) => void;
  onOpenCreateStaff: () => void;
  onOpenCreateWork: () => void;
  onChangeNextImportantLead: (uid: string | null) => void;
  onNavigateTab: (tab: 'works' | 'team' | 'history') => void;
}

export function DashboardPage({
  currentUser,
  users,
  works,
  messages,
  onOpenWork,
  onStartWork,
  onRequestUpcomingStart,
  onPauseWork,
  onCompleteWork,
  onEditWork,
  onDeleteWork,
  onSendManualWorkReminder,
  onSendManualStaffReminder,
  onSendMessage,
  onOpenCreateStaff,
  onOpenCreateWork,
  onChangeNextImportantLead,
  onNavigateTab,
}: DashboardPageProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const { pending, ongoing, completed } = categorizeWorks(works);
  const priorityLead = users.find((u) => u.isNextImportantLead);
  const priorityWork = works.find((w) => w.isPriority && w.status !== 'completed') || ongoing[0];
  const problemCount = messages.filter(
    (m) => m.isProblem && works.some((w) => w.id === m.workId),
  ).length;
  const activeStaffCount = users.filter(
    (u) => u.role !== 'admin' && (u.staffStatus === 'active' || u.staffStatus === 'on_duty'),
  ).length;

  const kpis = [
    {
      label: 'On-Going Works',
      value: ongoing.length,
      icon: Timer,
      iconColor: theme.accentText,
      iconBg: theme.accentSoft,
    },
    {
      label: 'Pending / Up-Coming',
      value: pending.length,
      icon: Clock,
      iconColor: theme.amberText,
      iconBg: theme.amberSoft,
    },
    {
      label: 'Completed Works',
      value: completed.length,
      icon: CheckCircle2,
      iconColor: theme.successText,
      iconBg: theme.successSoft,
    },
    {
      label: problemCount > 0 ? 'Problems' : 'Active Staffs',
      value: problemCount > 0 ? problemCount : activeStaffCount,
      icon: problemCount > 0 ? AlertTriangle : Users,
      iconColor: problemCount > 0 ? theme.dangerText : theme.amberText,
      iconBg: problemCount > 0 ? theme.dangerSoft : theme.amberSoft,
    },
  ];

  const featuredWorks = [...ongoing, ...pending].slice(0, 4);
  const kpiWidth = layout.isDesktop ? '23.8%' : '48.2%';
  const workCardWidth = layout.width >= 768 ? '48.8%' : '100%';

  return (
    <View style={styles.page}>
      {/* Superadmin Fire Wave Command Banner */}
      {(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? (
        <View
          style={[
            styles.adminBanner,
            DESKTOP_CARD_SHADOW,
            {
              backgroundColor: theme.mode === 'dark' ? '#7C2D12' : '#EA580C',
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <FireWavesBackdrop intensity="subtle" />
          <View style={styles.bannerContent}>
            <View style={styles.bannerTextCol}>
              <View style={styles.bannerKickerRow}>
                <FlameEmberIcon size={18} />
                <Text style={styles.bannerKicker}>TASKTRACK WORKSPACE</Text>
              </View>
              <Text style={styles.bannerTitle}>
                Welcome, {currentUser.name}. Live Work &amp; Step Overview.
              </Text>
              <Text style={styles.bannerDesc}>
                Create team members, schedule new works, and monitor active steps in real time.
              </Text>
            </View>

            <View style={styles.bannerActions}>
              <Pressable
                onPress={onOpenCreateStaff}
                accessibilityRole="button"
                accessibilityLabel="Create Staff"
                style={({ hovered }) => [
                  styles.bannerPrimaryBtn,
                  { backgroundColor: hovered ? '#FFF7ED' : '#FFFFFF' },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <UserPlus size={15} color="#C2410C" />
                <Text style={styles.bannerPrimaryText}>Create Staff</Text>
              </Pressable>

              <Pressable
                onPress={onOpenCreateWork}
                accessibilityRole="button"
                accessibilityLabel="Schedule Work"
                style={({ hovered }) => [
                  styles.bannerSecondaryBtn,
                  {
                    backgroundColor: hovered ? 'rgba(2, 6, 23, 0.48)' : 'rgba(2, 6, 23, 0.30)',
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Plus size={15} color="#FFFFFF" />
                <Text style={styles.bannerSecondaryText}>Schedule Work</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {currentUser.role === 'lead' ? (
        <View
          style={[
            styles.roleBanner,
            { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
          ]}
        >
          <View style={{ flex: 1, minWidth: 220, gap: 3 }}>
            <View style={styles.leadTitleRow}>
              <FlameEmberIcon size={20} />
              <Text style={[styles.roleTitle, { color: theme.textPrimary }]}>
                Lead Overview · {currentUser.name}
              </Text>
            </View>
            <Text style={[styles.roleSubtitle, { color: theme.textSecondary }]}>
              Schedule Instant, Every Day, or Up-Coming works and coordinate with your team.
            </Text>
          </View>
          <RNButton
            theme={theme}
            variant="primary"
            label="Schedule Work"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={onOpenCreateWork}
          />
        </View>
      ) : null}

      {currentUser.role === 'staff' ? (
        <View
          style={[
            styles.roleBanner,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderColor: theme.border },
          ]}
        >
          <View style={{ flex: 1, minWidth: 220, gap: 3 }}>
            <Text style={[styles.roleTitle, { color: theme.textPrimary }]}>
              My Work Schedule · {currentUser.name}
            </Text>
            <Text style={[styles.roleSubtitle, { color: theme.textSecondary }]}>
              Start Up-Coming or Instant works, check off numbered steps, and reply right on each card.
            </Text>
          </View>
          <RNButton
            theme={theme}
            variant="primary"
            label="View Works"
            icon={<ClipboardList size={15} color="#FFFFFF" />}
            onPress={() => onNavigateTab('works')}
          />
        </View>
      ) : null}

      {/* KPI Grid (2x2 mobile / 4-col desktop) */}
      <View style={styles.kpiGrid}>
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <View
              key={kpi.label}
              style={[
                styles.kpiCard,
                DESKTOP_CARD_SHADOW,
                {
                  width: kpiWidth as `${number}%`,
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>{kpi.label}</Text>
                <AnimatedNumber
                  value={kpi.value}
                  style={[styles.kpiValue, { color: theme.textPrimary }]}
                />
              </View>
              <View style={[styles.kpiIconBox, { backgroundColor: kpi.iconBg }]}>
                <Icon size={20} color={kpi.iconColor} />
              </View>
            </View>
          );
        })}
      </View>

      <PrioritySpotlight
        currentUser={currentUser}
        priorityLead={priorityLead}
        priorityWork={priorityWork}
        users={users}
        onOpenWork={onOpenWork}
        onGoToTeam={() => onNavigateTab('team')}
        onChangeNextImportantLead={onChangeNextImportantLead}
      />

      <ChartsPanel works={works} users={users} />

      {/* Active Works Preview */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Active Works &amp; Team Messaging
            </Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textMuted }]}>
              Track step progress, send quick reminders, and chat with assigned staff right inside each card
            </Text>
          </View>
          <Pressable
            onPress={() => onNavigateTab('works')}
            accessibilityRole="button"
            accessibilityLabel="View All Works"
            style={({ hovered }) => [
              { opacity: hovered ? 0.75 : 1 },
              Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
            ]}
          >
            <Text style={[styles.viewAllText, { color: theme.accentText }]}>View All Works</Text>
          </Pressable>
        </View>

        {featuredWorks.length === 0 ? (
          <View
            style={[
              styles.readyCard,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <View style={[styles.readyIconBox, { backgroundColor: theme.accent }]}>
              <FlameEmberIcon size={24} />
            </View>
            <Text style={[styles.readyTitle, { color: theme.textPrimary }]}>
              Ready for Work Scheduling
            </Text>
            <Text style={[styles.readySubtitle, { color: theme.textSecondary }]}>
              Add your staff accounts first, then create an Instant, Every Day, or Up-Coming work schedule.
            </Text>
            {((currentUser.role === 'admin' || currentUser.role === 'superadmin') || currentUser.role === 'lead') ? (
              <View style={styles.readyActions}>
                {(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? (
                  <RNButton
                    theme={theme}
                    variant="primary"
                    compact
                    label="Create Staff"
                    icon={<UserPlus size={14} color="#FFFFFF" />}
                    onPress={onOpenCreateStaff}
                  />
                ) : null}
                <RNButton
                  theme={theme}
                  variant="secondary"
                  compact
                  label="Schedule Work"
                  icon={<Plus size={14} color={theme.accentText} />}
                  onPress={onOpenCreateWork}
                />
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.worksGrid}>
            {featuredWorks.map((work) => (
              <WorkCard
                key={work.id}
                work={work}
                users={users}
                messages={messages}
                currentUser={currentUser}
                onOpenDetail={onOpenWork}
                onStartWork={onStartWork}
                onRequestUpcomingStart={onRequestUpcomingStart}
                onPauseWork={onPauseWork}
                onCompleteWork={onCompleteWork}
                onEditWork={onEditWork}
                onDeleteWork={onDeleteWork}
                onSendManualWorkReminder={onSendManualWorkReminder}
                onSendManualStaffReminder={onSendManualStaffReminder}
                onSendMessage={onSendMessage}
                style={{ width: workCardWidth as `${number}%` }}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 20,
    width: '100%',
  },
  adminBanner: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  bannerContent: {
    position: 'relative',
    zIndex: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 240,
    gap: 6,
  },
  bannerKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerKicker: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FEF3C7',
  },
  bannerTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bannerDesc: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    color: 'rgba(255, 247, 237, 0.94)',
  },
  bannerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bannerPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  bannerPrimaryText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    color: '#C2410C',
  },
  bannerSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  bannerSecondaryText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  roleBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  leadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  roleSubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  kpiCard: {
    minWidth: 0,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  kpiLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  kpiIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  viewAllText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  readyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  readyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  readyTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 15,
    fontWeight: '700',
  },
  readySubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 420,
  },
  readyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  worksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 14,
  },
});
