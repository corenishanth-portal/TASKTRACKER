import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  BellRing,
  CheckCircle2,
  LayoutGrid,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  UserProfile,
  WorkItem,
  WorkMessage,
  WorkScheduleType,
  WorkStatus,
} from '../types/domain';
import {
  categorizeWorks,
  formatScheduleTypeLabel,
  getWorkStepProgress,
} from '../utils/workRules';
import { WorkCard } from '../components/WorkCard';
import { EmptyStateIllustration } from '../components/MotionPrimitives';
import { LiveTimerDisplay } from '../components/LiveTimerDisplay';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNSelect, RNSegmentedControl } from '../components/RNPrimitives';

interface WorkTrackerPageProps {
  currentUser: UserProfile;
  users: UserProfile[];
  works: WorkItem[];
  messages: WorkMessage[];
  searchQuery: string;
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
  onOpenCreateWork: () => void;
}

export function WorkTrackerPage({
  currentUser,
  users,
  works,
  messages,
  searchQuery,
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
  onOpenCreateWork,
}: WorkTrackerPageProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const [statusTab, setStatusTab] = useState<WorkStatus>('ongoing');
  const [scheduleTypeFilter, setScheduleTypeFilter] = useState<'ALL' | WorkScheduleType>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const filteredBySearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return works.filter((w) => {
      if (scheduleTypeFilter !== 'ALL' && w.scheduleType !== scheduleTypeFilter) return false;
      if (!q) return true;
      const staffNames = w.staffIds
        .map((id) => users.find((u) => u.uid === id)?.name || '')
        .join(' ')
        .toLowerCase();
      return (
        w.title.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q) ||
        formatScheduleTypeLabel(w.scheduleType).toLowerCase().includes(q) ||
        staffNames.includes(q)
      );
    });
  }, [works, users, searchQuery, scheduleTypeFilter]);

  const categorized = useMemo(
    () => categorizeWorks(filteredBySearch),
    [filteredBySearch],
  );

  const tabs: { value: WorkStatus; label: string; count: number }[] = [
    {
      value: 'ongoing',
      label: layout.isPhone ? 'On-Going' : 'On-Going Works',
      count: categorized.ongoing.length,
    },
    {
      value: 'pending',
      label: layout.isPhone ? 'Pending' : 'Pending / Up-Coming',
      count: categorized.pending.length,
    },
    {
      value: 'completed',
      label: layout.isPhone ? 'Completed' : 'Completed Works',
      count: categorized.completed.length,
    },
  ];

  const scheduleFilterOptions = [
    { value: 'ALL', label: 'All Schedule Types' },
    { value: 'instant', label: 'Instant Work' },
    { value: 'everyday', label: 'Every Day Work' },
    { value: 'upcoming', label: 'Up-Coming Work' },
  ];

  const activeList = categorized[statusTab];
  const cardWidth =
    layout.columns === 3 ? '32.2%' : layout.columns === 2 ? '48.8%' : '100%';
  const canEdit = currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead';
  const canDelete = currentUser.role === 'admin' || currentUser.role === 'superadmin';

  return (
    <View style={styles.page}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Work Schedule &amp; Live Tracker
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Track Instant, Every Day &amp; Up-Coming works with step reminders and direct messaging
          </Text>
        </View>

        {(currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead') ? (
          <RNButton
            theme={theme}
            variant="primary"
            label="Schedule Work"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={onOpenCreateWork}
            fullWidth={layout.isPhone}
          />
        ) : null}
      </View>

      {/* Filter & View Mode Toolbar */}
      <View style={styles.filterToolbar}>
        <RNSegmentedControl
          theme={theme}
          options={tabs}
          value={statusTab}
          onChange={setStatusTab}
          accessibilityLabel="Work status tabs"
        />

        <View style={styles.rightFilterGroup}>
          <View style={{ width: layout.isPhone ? '100%' : 184 }}>
            <RNSelect
              theme={theme}
              value={scheduleTypeFilter}
              options={scheduleFilterOptions}
              onValueChange={(v) => setScheduleTypeFilter(v as 'ALL' | WorkScheduleType)}
              accessibilityLabel="Filter works by schedule type"
            />
          </View>

          {layout.isDesktop ? (
            <View
              style={[
                styles.viewSwitchWrap,
                { backgroundColor: theme.bgSurface, borderColor: theme.border },
              ]}
            >
              <Pressable
                onPress={() => setViewMode('grid')}
                accessibilityRole="button"
                accessibilityLabel="Grid View"
                style={[
                  styles.viewSwitchBtn,
                  { backgroundColor: viewMode === 'grid' ? theme.accentSoft : 'transparent' },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <LayoutGrid
                  size={15}
                  color={viewMode === 'grid' ? theme.accentText : theme.textMuted}
                />
                <Text
                  style={[
                    styles.viewSwitchText,
                    { color: viewMode === 'grid' ? theme.accentText : theme.textSecondary },
                  ]}
                >
                  Grid
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setViewMode('table')}
                accessibilityRole="button"
                accessibilityLabel="Desktop Table View"
                style={[
                  styles.viewSwitchBtn,
                  { backgroundColor: viewMode === 'table' ? theme.accentSoft : 'transparent' },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Table2
                  size={15}
                  color={viewMode === 'table' ? theme.accentText : theme.textMuted}
                />
                <Text
                  style={[
                    styles.viewSwitchText,
                    { color: viewMode === 'table' ? theme.accentText : theme.textSecondary },
                  ]}
                >
                  Table
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {/* Works List */}
      {activeList.length === 0 ? (
        <EmptyStateIllustration
          title={`No ${statusTab} works found`}
          subtitle={
            currentUser.role === 'staff'
              ? 'Scheduled works in this status will appear here with reminders, instructions & quick chat.'
              : 'Create an Instant, Every Day, or Up-Coming work schedule with auto days & end-time alarm.'
          }
          actionLabel={
            currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead'
              ? 'Schedule New Work'
              : undefined
          }
          onAction={
            currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead'
              ? onOpenCreateWork
              : undefined
          }
        />
      ) : layout.isDesktop && viewMode === 'table' ? (
        <View
          style={[
            styles.tableCard,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.tableHeader,
              { backgroundColor: theme.bgMuted, borderBottomColor: theme.border },
            ]}
          >
            <Text style={[styles.th, { flex: 2.2, color: theme.textSecondary }]}>Work &amp; Lead</Text>
            <Text style={[styles.th, { flex: 1.2, color: theme.textSecondary }]}>Schedule &amp; Steps</Text>
            <Text style={[styles.th, { flex: 1.2, color: theme.textSecondary }]}>Hours / End</Text>
            <Text style={[styles.th, { flex: 1.0, color: theme.textSecondary }]}>Live Timer</Text>
            <Text style={[styles.th, { flex: 1.6, textAlign: 'right', color: theme.textSecondary }]}>
              Actions
            </Text>
          </View>

          {activeList.map((work, idx) => {
            const stepProg = getWorkStepProgress(work);
            const lead = users.find((u) => u.uid === work.leadId);
            const msgCount = messages.filter((m) => m.workId === work.id).length;
            const endText = work.scheduledEndAt
              ? new Date(work.scheduledEndAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Flexible';
            return (
              <View
                key={work.id}
                style={[
                  styles.tableRow,
                  idx < activeList.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                ]}
              >
                <View style={{ flex: 2.2, minWidth: 0, gap: 2 }}>
                  <Pressable onPress={() => onOpenWork(work.id)}>
                    <Text numberOfLines={1} style={[styles.rowTitle, { color: theme.textPrimary }]}>
                      {work.title}
                    </Text>
                  </Pressable>
                  <Text numberOfLines={1} style={[styles.rowSub, { color: theme.textMuted }]}>
                    Lead: {lead?.name || 'Unassigned'} · {work.staffIds.length} staffs
                  </Text>
                </View>

                <View style={{ flex: 1.2, minWidth: 0, gap: 2 }}>
                  <Text style={[styles.rowText, { color: theme.textPrimary }]}>
                    {formatScheduleTypeLabel(work.scheduleType)}
                  </Text>
                  <Text style={[styles.rowSub, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    {stepProg.completedSteps}/{stepProg.totalSteps} steps ({stepProg.pct}%)
                  </Text>
                </View>

                <View style={{ flex: 1.2, minWidth: 0, gap: 2 }}>
                  <Text style={[styles.rowText, TABULAR_NUM_STYLE, { color: theme.textPrimary }]}>
                    {work.totalHours}h ({work.calculatedDays}d)
                  </Text>
                  <Text style={[styles.rowSub, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    {endText}
                  </Text>
                </View>

                <View style={{ flex: 1.0, alignItems: 'flex-start' }}>
                  <LiveTimerDisplay work={work} compact />
                </View>

                <View style={styles.tableActions}>
                  {work.status === 'pending' ? (
                    <RNButton
                      theme={theme}
                      variant="primary"
                      compact
                      label="Start"
                      icon={<Play size={12} color="#FFFFFF" />}
                      onPress={() =>
                        work.scheduleType === 'upcoming'
                          ? onRequestUpcomingStart(work)
                          : onStartWork(work.id)
                      }
                    />
                  ) : null}
                  {work.status === 'ongoing' ? (
                    <>
                      <RNButton
                        theme={theme}
                        variant="secondary"
                        compact
                        label="Pause"
                        icon={<Pause size={12} color={theme.textPrimary} />}
                        onPress={() => onPauseWork(work.id)}
                      />
                      <RNButton
                        theme={theme}
                        variant="success"
                        compact
                        label="Done"
                        icon={<CheckCircle2 size={12} color="#FFFFFF" />}
                        onPress={() => onCompleteWork(work.id)}
                      />
                    </>
                  ) : null}
                  {canEdit ? (
                    <Pressable
                      onPress={() => onSendManualWorkReminder(work.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remind all on ${work.title}`}
                      style={[styles.tableIconBtn, { borderColor: theme.accentBorder }]}
                    >
                      <BellRing size={13} color={theme.accentText} />
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => onOpenWork(work.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open chat (${msgCount})`}
                    style={[styles.tableIconBtn, { borderColor: theme.border }]}
                  >
                    <MessageSquare size={13} color={theme.textPrimary} />
                  </Pressable>
                  {canEdit ? (
                    <Pressable
                      onPress={() => onEditWork(work)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${work.title}`}
                      style={[styles.tableIconBtn, { borderColor: theme.border }]}
                    >
                      <Pencil size={13} color={theme.textSecondary} />
                    </Pressable>
                  ) : null}
                  {canDelete ? (
                    <Pressable
                      onPress={() => onDeleteWork(work.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${work.title}`}
                      style={[styles.tableIconBtn, { borderColor: theme.dangerBorder }]}
                    >
                      <Trash2 size={13} color={theme.dangerText} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.cardsGrid}>
          {activeList.map((work) => (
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
              style={{ width: cardWidth as `${number}%` }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 16,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontFamily: RN_FONTS.display,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
  },
  filterToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rightFilterGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  viewSwitchWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  viewSwitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  viewSwitchText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  tableCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    width: '100%',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 12,
  },
  th: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  rowTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  rowText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  rowSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  tableActions: {
    flex: 1.6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 6,
  },
  tableIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
