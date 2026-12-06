import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  Send,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { UserProfile, WorkItem, WorkMessage } from '../types/domain';
import { formatScheduleTypeLabel, getWorkStepProgress } from '../utils/workRules';
import { LiveTimerDisplay } from './LiveTimerDisplay';
import { FireProgressBar } from './FireMotion';
import {
  PRIORITY_GLOW_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNCard, RNInput, RNSelect } from './RNPrimitives';

interface WorkCardProps {
  work: WorkItem;
  users: UserProfile[];
  messages: WorkMessage[];
  currentUser: UserProfile;
  onOpenDetail: (workId: string) => void;
  onStartWork: (workId: string) => void;
  onRequestUpcomingStart?: (work: WorkItem) => void;
  onPauseWork: (workId: string) => void;
  onCompleteWork: (workId: string) => void;
  onEditWork?: (work: WorkItem) => void;
  onDeleteWork?: (workId: string) => void;
  onSendManualWorkReminder?: (workId: string) => void;
  onSendManualStaffReminder?: (workId: string, staffUid: string) => void;
  onSendMessage?: (
    workId: string,
    body: string,
    isProblem: boolean,
    recipientId?: string,
  ) => void;
  style?: ViewStyle;
}

export function WorkCard({
  work,
  users,
  messages,
  currentUser,
  onOpenDetail,
  onStartWork,
  onRequestUpcomingStart,
  onPauseWork,
  onCompleteWork,
  onEditWork,
  onDeleteWork,
  onSendManualWorkReminder,
  onSendManualStaffReminder,
  onSendMessage,
  style,
}: WorkCardProps) {
  const theme = useAppTheme();
  const [inlineRecipientId, setInlineRecipientId] = useState<string>('all');
  const [inlineMsg, setInlineMsg] = useState('');
  const [bellFeedback, setBellFeedback] = useState<string | null>(null);

  const stepProg = getWorkStepProgress(work);
  const lead = users.find((u) => u.uid === work.leadId);
  const workingStaffs = work.staffIds
    .map((id) => users.find((u) => u.uid === id))
    .filter((u): u is UserProfile => Boolean(u));
  const workMsgs = messages.filter((m) => m.workId === work.id);
  const latestMsg = workMsgs[workMsgs.length - 1];
  const problemCount = workMsgs.filter((m) => m.isProblem).length;
  const canEdit = currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead';
  const canDelete = currentUser.role === 'admin' || currentUser.role === 'superadmin';

  const isPastEnd =
    work.status !== 'completed' &&
    Boolean(work.scheduledEndAt) &&
    Date.now() >= new Date(work.scheduledEndAt!).getTime();

  const statusMeta =
    work.status === 'ongoing'
      ? { label: 'On-Going', color: theme.accentText }
      : work.status === 'completed'
        ? { label: 'Completed', color: theme.successText }
        : { label: 'Pending', color: theme.amberText };

  const nextStep = work.steps.find((s) => !s.completed);

  const triggerBellFlash = (label: string) => {
    setBellFeedback(label);
    setTimeout(() => setBellFeedback(null), 1800);
  };

  const handleStartClick = () => {
    if (work.scheduleType === 'upcoming' && onRequestUpcomingStart) {
      onRequestUpcomingStart(work);
    } else {
      onStartWork(work.id);
    }
  };

  const handleInlineMessageSubmit = () => {
    if (!inlineMsg.trim() || !onSendMessage) return;
    onSendMessage(work.id, inlineMsg, false, inlineRecipientId);
    setInlineMsg('');
  };

  const endTimeText = work.scheduledEndAt
    ? new Date(work.scheduledEndAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Flexible';

  const recipientOptions = [
    { value: 'all', label: 'All Staffs' },
    ...workingStaffs.map((st) => ({
      value: st.uid,
      label: st.name.split(' ')[0] || st.name,
      subtitle: st.department,
    })),
  ];

  return (
    <RNCard
      theme={theme}
      highlighted={work.isPriority}
      style={[
        styles.cardRoot,
        work.isPriority && PRIORITY_GLOW_SHADOW,
        work.isPriority && { borderColor: theme.accentBorder },
        style,
      ]}
    >
      <View style={styles.cardBody}>
        {/* Top Metadata + Actions Row (Zero-pill typographic metadata) */}
        <View style={styles.headerRow}>
          <View style={styles.metaTextRow}>
            <Text style={[styles.statusLabel, { color: statusMeta.color }]}>
              {statusMeta.label}
            </Text>
            <Text style={[styles.metaSep, { color: theme.textMuted }]}>·</Text>
            <Text style={[styles.scheduleLabel, { color: theme.textSecondary }]}>
              {formatScheduleTypeLabel(work.scheduleType)}
            </Text>
            {work.isPriority ? (
              <>
                <Text style={[styles.metaSep, { color: theme.textMuted }]}>·</Text>
                <View style={styles.priorityInline}>
                  <Star size={12} color={theme.amber} />
                  <Text style={[styles.priorityLabel, { color: theme.amberText }]}>Priority</Text>
                </View>
              </>
            ) : null}
          </View>

          <View style={styles.topActionsRow}>
            <LiveTimerDisplay work={work} compact />
            {canEdit && onSendManualWorkReminder ? (
              <Pressable
                onPress={() => {
                  onSendManualWorkReminder(work.id);
                  triggerBellFlash('Sent to all staffs');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Send general reminder bell to all staff on "${work.title}"`}
                title="Ring General Bell (notify all assigned staffs)"
                style={({ hovered }) => [
                  styles.remindBtn,
                  {
                    backgroundColor: hovered ? theme.accentBorder : theme.accentSoft,
                    borderColor: theme.accentBorder,
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <BellRing size={13} color={theme.accentText} />
                <Text style={[styles.remindBtnText, { color: theme.accentText }]}>Remind All</Text>
              </Pressable>
            ) : null}
            {canEdit && onEditWork ? (
              <Pressable
                onPress={() => onEditWork(work)}
                accessibilityRole="button"
                accessibilityLabel={`Edit work "${work.title}"`}
                style={({ hovered }) => [
                  styles.iconActionBtn,
                  { backgroundColor: hovered ? theme.accentSoft : 'transparent' },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Pencil size={14} color={theme.textMuted} />
              </Pressable>
            ) : null}
            {canDelete && onDeleteWork ? (
              <Pressable
                onPress={() => onDeleteWork(work.id)}
                accessibilityRole="button"
                accessibilityLabel={`Delete work "${work.title}"`}
                style={({ hovered }) => [
                  styles.iconActionBtn,
                  { backgroundColor: hovered ? theme.dangerSoft : 'transparent' },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Trash2 size={14} color={theme.dangerText} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Title & Description */}
        <View style={styles.titleBlock}>
          <Pressable
            onPress={() => onOpenDetail(work.id)}
            accessibilityRole="button"
            accessibilityLabel={`Open details for ${work.title}`}
            style={({ hovered }) => [
              Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              hovered && { opacity: 0.85 },
            ]}
          >
            <Text style={[styles.workTitle, { color: theme.textPrimary }]}>{work.title}</Text>
          </Pressable>
          <Text numberOfLines={2} style={[styles.workDesc, { color: theme.textSecondary }]}>
            {work.description}
          </Text>
        </View>

        {/* Hours -> Days + Fixed Working End Time */}
        <View
          style={[
            styles.scheduleBand,
            {
              backgroundColor: isPastEnd ? theme.dangerSoft : theme.bgMuted,
              borderColor: isPastEnd ? theme.dangerBorder : theme.border,
            },
          ]}
        >
          <View style={styles.hoursInline}>
            <Clock size={13} color={isPastEnd ? theme.dangerText : theme.accent} />
            <Text
              style={[
                styles.bandText,
                TABULAR_NUM_STYLE,
                { color: isPastEnd ? theme.dangerText : theme.textPrimary },
              ]}
            >
              {work.totalHours}h ({work.calculatedDays}d)
            </Text>
          </View>
          <Text
            style={[
              styles.bandText,
              TABULAR_NUM_STYLE,
              { color: isPastEnd ? theme.dangerText : theme.textSecondary },
            ]}
          >
            {isPastEnd ? `Past End: ${endTimeText}` : `End: ${endTimeText}`}
          </Text>
        </View>

        {/* Fire Step Progress */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressMeta, { color: theme.textSecondary }]}>
              Steps: {stepProg.completedSteps}/{stepProg.totalSteps}
            </Text>
            <View style={styles.bellInline}>
              <Bell size={11} color={theme.textMuted} />
              <Text style={[styles.progressMeta, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                After-end {work.postEndReminderMinutes}m
              </Text>
            </View>
          </View>
          <FireProgressBar pct={stepProg.pct} completed={work.status === 'completed'} />
          {nextStep && work.status !== 'completed' ? (
            <View style={styles.nextStepRow}>
              <Text numberOfLines={1} style={[styles.nextStepText, { color: theme.textMuted }]}>
                Next: <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{nextStep.title}</Text>
              </Text>
              {nextStep.inchargeName ? (
                <View style={styles.inchargeInline}>
                  <UserCheck size={12} color={theme.accentText} />
                  <Text style={[styles.inchargeName, { color: theme.accentText }]}>
                    {nextStep.inchargeName.split(' ')[0]}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Working Staffs + Per-Staff Bell Buttons */}
        <View style={styles.staffSection}>
          <View style={styles.staffHeader}>
            <Text style={[styles.staffSectionTitle, { color: theme.textMuted }]}>
              Working Staffs{lead ? ` · Lead: ${lead.name.split(' ')[0]}` : ''}
            </Text>
            {bellFeedback ? (
              <Text style={[styles.bellFeedback, { color: theme.successText }]}>
                {bellFeedback}
              </Text>
            ) : null}
          </View>

          <View style={styles.staffRow}>
            {workingStaffs.length === 0 ? (
              <Text style={[styles.noStaffText, { color: theme.textMuted }]}>
                No staff assigned
              </Text>
            ) : (
              workingStaffs.map((staff) => (
                <View
                  key={staff.uid}
                  style={[
                    styles.staffActionBox,
                    { backgroundColor: theme.bgMuted, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.staffNameChip, { color: theme.textPrimary }]}>
                    {staff.name.split(' ')[0]}
                  </Text>
                  {onSendManualStaffReminder ? (
                    <Pressable
                      onPress={() => {
                        onSendManualStaffReminder(work.id, staff.uid);
                        triggerBellFlash(`Belled ${staff.name.split(' ')[0]}`);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Send manual reminder bell to ${staff.name} on "${work.title}"`}
                      title={`Bell reminder to ${staff.name}`}
                      style={({ hovered }) => [
                        styles.staffBellBtn,
                        { backgroundColor: hovered ? theme.accentSoft : 'transparent' },
                        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                      ]}
                    >
                      <Bell size={12} color={theme.accent} />
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>

        {/* Inline General / Staff Messaging Bar */}
        {onSendMessage ? (
          <View
            style={[
              styles.inlineChatBox,
              { backgroundColor: theme.bgMuted, borderColor: theme.border },
            ]}
          >
            {latestMsg ? (
              <Text numberOfLines={1} style={[styles.latestMsgText, { color: theme.textSecondary }]}>
                <Text style={{ color: theme.accentText, fontWeight: '700' }}>
                  {latestMsg.senderName.split(' ')[0]} -&gt; {latestMsg.recipientName || 'All Staffs'}:
                </Text>{' '}
                {latestMsg.body}
              </Text>
            ) : null}

            <View style={styles.inlineChatControls}>
              <View style={{ width: 108 }}>
                <RNSelect
                  theme={theme}
                  value={inlineRecipientId}
                  options={recipientOptions}
                  onValueChange={setInlineRecipientId}
                  compact
                  accessibilityLabel={`Select message target for "${work.title}"`}
                />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <RNInput
                  theme={theme}
                  value={inlineMsg}
                  onChangeText={setInlineMsg}
                  onSubmitEditing={handleInlineMessageSubmit}
                  placeholder={
                    inlineRecipientId === 'all' ? 'Message all staffs...' : 'Direct message...'
                  }
                  accessibilityLabel={`Quick message input for "${work.title}"`}
                  returnKeyType="send"
                  inputStyle={{ paddingVertical: 6, fontSize: 12 }}
                />
              </View>
              <Pressable
                onPress={handleInlineMessageSubmit}
                disabled={!inlineMsg.trim()}
                accessibilityRole="button"
                accessibilityLabel={`Send quick message on "${work.title}"`}
                style={({ hovered }) => [
                  styles.sendBtn,
                  {
                    backgroundColor: hovered ? theme.accentHover : theme.accent,
                    opacity: inlineMsg.trim() ? 1 : 0.4,
                  },
                  Platform.OS === 'web' && ({ cursor: inlineMsg.trim() ? 'pointer' : 'not-allowed' } as ViewStyle),
                ]}
              >
                <Send size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      {/* Footer Actions */}
      <View style={[styles.footerRow, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={() => onOpenDetail(work.id)}
          accessibilityRole="button"
          accessibilityLabel={`Details and chat for ${work.title}`}
          style={({ hovered }) => [
            styles.detailsLink,
            { opacity: hovered ? 0.8 : 1 },
            Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
          ]}
        >
          <MessageSquare size={14} color={theme.accentText} />
          <Text style={[styles.detailsLinkText, { color: theme.accentText }]}>
            Details &amp; Chat ({workMsgs.length})
          </Text>
          {problemCount > 0 ? (
            <View style={styles.problemInline}>
              <AlertTriangle size={12} color={theme.dangerText} />
              <Text style={[styles.problemCountText, TABULAR_NUM_STYLE, { color: theme.dangerText }]}>
                {problemCount}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.footerButtons}>
          {work.status === 'pending' ? (
            <RNButton
              theme={theme}
              variant="primary"
              compact
              label={work.scheduleType === 'upcoming' ? 'Start Up-Coming' : 'Start Work'}
              icon={<Play size={12} color="#FFFFFF" />}
              onPress={handleStartClick}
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
                label="Complete"
                icon={<CheckCircle2 size={12} color="#FFFFFF" />}
                onPress={() => onCompleteWork(work.id)}
              />
            </>
          ) : null}
        </View>
      </View>
    </RNCard>
  );
}

const styles = StyleSheet.create({
  cardRoot: {
    justifyContent: 'space-between',
    gap: 14,
  },
  cardBody: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaTextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  statusLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  metaSep: {
    fontSize: 12,
    fontWeight: '700',
  },
  scheduleLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  priorityInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  priorityLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  topActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  remindBtnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: 3,
  },
  workTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  workDesc: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  scheduleBand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  hoursInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bandText: {
    fontSize: 11,
    fontWeight: '600',
  },
  progressSection: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  bellInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nextStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nextStepText: {
    flex: 1,
    minWidth: 0,
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  inchargeInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inchargeName: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  staffSection: {
    gap: 6,
  },
  staffHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  staffSectionTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  bellFeedback: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  staffRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  noStaffText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  staffActionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 9,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  staffNameChip: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  staffBellBtn: {
    padding: 4,
    borderRadius: 6,
  },
  inlineChatBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  latestMsgText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  inlineChatControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  detailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailsLinkText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  problemInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  problemCountText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
