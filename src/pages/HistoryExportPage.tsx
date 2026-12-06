import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { CheckCircle2, Clock, Download, Printer, Trash2 } from 'lucide-react';
import { ActivityLog, UserProfile, WorkItem } from '../types/domain';
import { categorizeWorks, formatDurationSeconds } from '../utils/workRules';
import { downloadWorksCsv, triggerPdfPrintReport } from '../services/exportReport';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton } from '../components/RNPrimitives';

interface HistoryExportPageProps {
  currentUser: UserProfile;
  works: WorkItem[];
  users: UserProfile[];
  activities: ActivityLog[];
  onOpenWork: (workId: string) => void;
  onDeleteWork: (workId: string) => void;
  onDeleteActivity: (id: string) => void;
  onClearAllActivities: () => void;
}

export function HistoryExportPage({
  currentUser,
  works,
  users,
  activities,
  onOpenWork,
  onDeleteWork,
  onDeleteActivity,
  onClearAllActivities,
}: HistoryExportPageProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const { completed } = categorizeWorks(works);
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';
  const showDesktopTable = layout.width >= 768;

  return (
    <View style={styles.page}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Completed Work Duration &amp; History Log
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Final total duration recorded per completed work plus full activity &amp; cleanup controls
          </Text>
        </View>

        <View style={styles.exportBtns}>
          <RNButton
            theme={theme}
            variant="secondary"
            compact
            label="Export CSV"
            icon={<Download size={14} color={theme.textPrimary} />}
            onPress={() => {
              void downloadWorksCsv(works, users);
            }}
          />
          <RNButton
            theme={theme}
            variant="primary"
            compact
            label="Print / PDF"
            icon={<Printer size={14} color="#FFFFFF" />}
            onPress={triggerPdfPrintReport}
          />
        </View>
      </View>

      {/* Completed Works Duration Archive */}
      <View
        style={[
          styles.sectionCard,
          DESKTOP_CARD_SHADOW,
          { backgroundColor: theme.bgSurface, borderColor: theme.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
          <View style={styles.sectionTitleRow}>
            <CheckCircle2 size={16} color={theme.success} />
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Completed Works Duration Archive ({completed.length})
            </Text>
          </View>
        </View>

        {completed.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            No completed works recorded yet. Complete an active work to log its final duration here.
          </Text>
        ) : showDesktopTable ? (
          <View>
            <View
              style={[
                styles.tableHeader,
                { backgroundColor: theme.bgMuted, borderBottomColor: theme.border },
              ]}
            >
              <Text style={[styles.th, { flex: 2, color: theme.textSecondary }]}>Work Title</Text>
              <Text style={[styles.th, { flex: 1.8, color: theme.textSecondary }]}>
                Lead &amp; Working Staffs
              </Text>
              <Text style={[styles.th, { flex: 0.7, color: theme.textSecondary }]}>Steps</Text>
              <Text style={[styles.th, { flex: 1, color: theme.textSecondary }]}>Total Duration</Text>
              <Text style={[styles.th, { flex: 1.3, color: theme.textSecondary }]}>Completed At</Text>
              {isAdmin ? (
                <Text style={[styles.th, { flex: 0.6, textAlign: 'right', color: theme.textSecondary }]}>
                  Actions
                </Text>
              ) : null}
            </View>

            {completed.map((w, idx) => {
              const leadName = users.find((u) => u.uid === w.leadId)?.name || 'Lead';
              const staffNames = w.staffIds
                .map((id) => users.find((u) => u.uid === id)?.name.split(' ')[0])
                .filter(Boolean)
                .join(', ');
              return (
                <Pressable
                  key={w.id}
                  onPress={() => onOpenWork(w.id)}
                  style={({ hovered }) => [
                    styles.tableRow,
                    {
                      backgroundColor: hovered ? theme.bgMuted : 'transparent',
                      borderBottomWidth: idx < completed.length - 1 ? 1 : 0,
                      borderBottomColor: theme.border,
                    },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                  ]}
                >
                  <Text numberOfLines={1} style={[styles.cellTitle, { flex: 2, color: theme.textPrimary }]}>
                    {w.title}
                  </Text>
                  <Text numberOfLines={1} style={[styles.cellText, { flex: 1.8, color: theme.textSecondary }]}>
                    {leadName} · {staffNames || 'No staff'}
                  </Text>
                  <Text style={[styles.cellText, TABULAR_NUM_STYLE, { flex: 0.7, color: theme.textPrimary }]}>
                    {w.steps.filter((s) => s.completed).length}/{w.steps.length}
                  </Text>
                  <Text
                    style={[
                      styles.cellDuration,
                      TABULAR_NUM_STYLE,
                      { flex: 1, color: theme.successText },
                    ]}
                  >
                    {formatDurationSeconds(w.totalDurationSeconds)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.cellDate, TABULAR_NUM_STYLE, { flex: 1.3, color: theme.textMuted }]}
                  >
                    {w.completedAt ? new Date(w.completedAt).toLocaleString() : '—'}
                  </Text>
                  {isAdmin ? (
                    <View style={{ flex: 0.6, alignItems: 'flex-end' }}>
                      <Pressable
                        onPress={(e: unknown) => {
                          (e as { stopPropagation?: () => void })?.stopPropagation?.();
                          onDeleteWork(w.id);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete archived work "${w.title}"`}
                        style={[styles.trashBtn]}
                      >
                        <Trash2 size={15} color={theme.dangerText} />
                      </Pressable>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View>
            {completed.map((w, idx) => {
              const leadName = users.find((u) => u.uid === w.leadId)?.name || 'Lead';
              const staffNames = w.staffIds
                .map((id) => users.find((u) => u.uid === id)?.name.split(' ')[0])
                .filter(Boolean)
                .join(', ');
              return (
                <Pressable
                  key={w.id}
                  onPress={() => onOpenWork(w.id)}
                  style={[
                    styles.mobileArchiveRow,
                    idx < completed.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.mobileRowTop}>
                    <Text style={[styles.cellTitle, { flex: 1, color: theme.textPrimary }]}>
                      {w.title}
                    </Text>
                    {isAdmin ? (
                      <Pressable
                        onPress={() => onDeleteWork(w.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete archived work "${w.title}"`}
                        style={styles.trashBtn}
                      >
                        <Trash2 size={15} color={theme.dangerText} />
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={[styles.cellText, { color: theme.textSecondary }]}>
                    {leadName} · {staffNames || 'No staff'}
                  </Text>
                  <View style={styles.mobileMetaRow}>
                    <Text style={[styles.cellDate, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                      Steps: {w.steps.filter((s) => s.completed).length}/{w.steps.length}
                    </Text>
                    <Text style={[styles.cellDuration, TABULAR_NUM_STYLE, { color: theme.successText }]}>
                      {formatDurationSeconds(w.totalDurationSeconds)}
                    </Text>
                  </View>
                  <Text style={[styles.cellDate, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    Completed: {w.completedAt ? new Date(w.completedAt).toLocaleString() : '—'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Activity Timeline */}
      <View
        style={[
          styles.sectionCard,
          DESKTOP_CARD_SHADOW,
          { backgroundColor: theme.bgSurface, borderColor: theme.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
          <View style={styles.sectionTitleRow}>
            <Clock size={16} color={theme.accent} />
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              System Activity Timeline ({activities.length})
            </Text>
          </View>
          {isAdmin && activities.length > 0 ? (
            <Pressable
              onPress={onClearAllActivities}
              accessibilityRole="button"
              accessibilityLabel="Clear Log"
              style={({ hovered }) => [
                styles.clearLogBtn,
                { opacity: hovered ? 0.75 : 1 },
                Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              ]}
            >
              <Trash2 size={13} color={theme.dangerText} />
              <Text style={[styles.clearLogText, { color: theme.dangerText }]}>Clear Log</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.timelineBody}>
          {activities.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textMuted, paddingHorizontal: 0 }]}>
              No activity recorded yet.
            </Text>
          ) : (
            activities.map((act, idx) => (
              <View
                key={act.id}
                style={[
                  styles.activityRow,
                  idx < activities.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                    paddingBottom: 12,
                  },
                ]}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={[styles.activitySummary, { color: theme.textPrimary }]}>
                    {act.summary}
                  </Text>
                  <Text style={[styles.activityActor, { color: theme.textMuted }]}>
                    By {act.actorName}
                  </Text>
                </View>

                <View style={styles.activityRight}>
                  <Text style={[styles.activityTime, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    {new Date(act.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  {isAdmin ? (
                    <Pressable
                      onPress={() => onDeleteActivity(act.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Delete activity log entry"
                      style={styles.trashBtn}
                    >
                      <Trash2 size={14} color={theme.dangerText} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </View>
      </View>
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
  exportBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    padding: 18,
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
  cellTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  cellText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  cellDuration: {
    fontSize: 12,
    fontWeight: '700',
  },
  cellDate: {
    fontSize: 11,
  },
  trashBtn: {
    padding: 6,
    borderRadius: 8,
  },
  mobileArchiveRow: {
    padding: 16,
    gap: 5,
  },
  mobileRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mobileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  clearLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clearLogText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  timelineBody: {
    padding: 18,
    gap: 12,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  activitySummary: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  activityActor: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  activityRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityTime: {
    fontSize: 11,
  },
});
