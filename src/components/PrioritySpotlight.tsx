import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ArrowUpRight, Bell, Star, UserCheck } from 'lucide-react';
import { UserProfile, WorkItem } from '../types/domain';
import { LiveTimerDisplay } from './LiveTimerDisplay';
import { getWorkStepProgress } from '../utils/workRules';
import { FlameEmberIcon } from './FireMotion';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  PRIORITY_GLOW_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNSelect } from './RNPrimitives';

interface PrioritySpotlightProps {
  currentUser: UserProfile;
  priorityLead?: UserProfile;
  priorityWork?: WorkItem;
  users: UserProfile[];
  onOpenWork: (workId: string) => void;
  onGoToTeam: () => void;
  onChangeNextImportantLead: (uid: string | null) => void;
}

export function PrioritySpotlight({
  currentUser,
  priorityLead,
  priorityWork,
  users,
  onOpenWork,
  onGoToTeam,
  onChangeNextImportantLead,
}: PrioritySpotlightProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';
  const eligibleLeads = users.filter((u) => u.role !== 'admin');

  if (!priorityLead && !priorityWork && !(isAdmin && eligibleLeads.length > 0)) {
    return null;
  }

  const workingStaffNames = priorityWork
    ? priorityWork.staffIds
        .map((id) => users.find((u) => u.uid === id)?.name)
        .filter(Boolean)
        .join(', ')
    : '';
  const stepProg = priorityWork ? getWorkStepProgress(priorityWork) : null;

  const leadOptions = [
    { value: '', label: '-- Clear Selection --' },
    ...eligibleLeads.map((m) => ({
      value: m.uid,
      label: `${m.name} (${m.role.toUpperCase()})`,
      subtitle: m.department,
    })),
  ];

  const isTwoCol = layout.width >= 768;

  return (
    <View style={[styles.grid, { flexDirection: isTwoCol ? 'row' : 'column' }]}>
      {(priorityLead || (isAdmin && eligibleLeads.length > 0)) ? (
        <View
          style={[
            styles.card,
            PRIORITY_GLOW_SHADOW,
            isTwoCol && { flex: 1 },
            {
              backgroundColor: theme.amberSoft,
              borderColor: theme.amberBorder,
            },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.leadInfoRow}>
              <View style={[styles.iconBox, { backgroundColor: theme.accentSoft }]}>
                {priorityLead ? (
                  <FlameEmberIcon size={24} />
                ) : (
                  <UserCheck size={20} color={theme.accent} />
                )}
              </View>
              <View style={styles.textBlock}>
                <View style={styles.kickerRow}>
                  <Star size={13} color={theme.amber} />
                  <Text style={[styles.kickerText, { color: theme.amberText }]}>
                    Next-Important Lead
                  </Text>
                </View>
                <Text numberOfLines={1} style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  {priorityLead ? priorityLead.name : 'Not Selected Yet'}
                </Text>
                <Text numberOfLines={1} style={[styles.cardMeta, { color: theme.textSecondary }]}>
                  {priorityLead
                    ? `${priorityLead.department || 'Operations'} · ${priorityLead.phone} · ${priorityLead.staffStatus.replace('_', ' ')}`
                    : 'Choose any member below to promote as Next-Important Lead'}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onGoToTeam}
              accessibilityRole="button"
              accessibilityLabel="Open Team page"
              style={({ hovered }) => [
                styles.teamBtn,
                {
                  backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
                  borderColor: theme.amberBorder,
                },
                Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              ]}
            >
              <Text style={[styles.teamBtnText, { color: theme.amberText }]}>Team</Text>
              <ArrowUpRight size={14} color={theme.amberText} />
            </Pressable>
          </View>

          {isAdmin && eligibleLeads.length > 0 ? (
            <View style={[styles.leadSwitchRow, { borderTopColor: theme.amberBorder }]}>
              <Text style={[styles.leadSwitchLabel, { color: theme.amberText }]}>
                Change Next-Important Lead:
              </Text>
              <View style={{ flex: 1, minWidth: 180 }}>
                <RNSelect
                  theme={theme}
                  value={priorityLead?.uid || ''}
                  options={leadOptions}
                  onValueChange={(val) => onChangeNextImportantLead(val || null)}
                  compact
                  accessibilityLabel="Change Next-Important Lead"
                />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {priorityWork ? (
        <View
          style={[
            styles.card,
            DESKTOP_CARD_SHADOW,
            isTwoCol && { flex: 1 },
            {
              backgroundColor: theme.accentSoft,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <View style={styles.workCardRow}>
            <View style={styles.textBlock}>
              <View style={styles.workKickerRow}>
                <FlameEmberIcon size={16} />
                <Text style={[styles.kickerText, { color: theme.accentText }]}>Priority Work</Text>
                {stepProg ? (
                  <Text style={[styles.metaInline, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    · {stepProg.completedSteps}/{stepProg.totalSteps} steps
                  </Text>
                ) : null}
                <View style={styles.bellInline}>
                  <Bell size={11} color={theme.textMuted} />
                  <Text style={[styles.metaInline, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    {priorityWork.autoReminderMinutes}m
                  </Text>
                </View>
              </View>
              <Text numberOfLines={1} style={[styles.cardTitle, { color: theme.textPrimary }]}>
                {priorityWork.title}
              </Text>
              <Text numberOfLines={1} style={[styles.cardMeta, { color: theme.textSecondary }]}>
                Staffs: {workingStaffNames || 'Unassigned'}
              </Text>
            </View>

            <View style={styles.workRightCol}>
              <LiveTimerDisplay work={priorityWork} compact />
              <Pressable
                onPress={() => onOpenWork(priorityWork.id)}
                accessibilityRole="button"
                accessibilityLabel={`Inspect ${priorityWork.title}`}
                style={({ hovered }) => [
                  styles.inspectBtn,
                  { opacity: hovered ? 0.8 : 1 },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Text style={[styles.inspectText, { color: theme.accentText }]}>
                  Inspect &amp; Chat
                </Text>
                <ArrowUpRight size={14} color={theme.accentText} />
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 14,
    width: '100%',
  },
  card: {
    minWidth: 0,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leadInfoRow: {
    flex: 1,
    minWidth: 180,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  workKickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  kickerText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  metaInline: {
    fontSize: 11,
    fontWeight: '600',
  },
  bellInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  cardTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  cardMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  teamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  teamBtnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  leadSwitchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  leadSwitchLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  workCardRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  workRightCol: {
    alignItems: 'flex-end',
    gap: 8,
  },
  inspectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inspectText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
});
