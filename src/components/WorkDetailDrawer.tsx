import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Mail,
  MessageSquare,
  Pause,
  Pencil,
  Phone,
  Play,
  Send,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { UserProfile, WorkItem, WorkMessage } from '../types/domain';
import {
  formatScheduleInstructionsNotification,
  formatScheduleTypeLabel,
  getWorkStepProgress,
} from '../utils/workRules';
import { LiveTimerDisplay } from './LiveTimerDisplay';
import { AnimatedCheckmark } from './MotionPrimitives';
import { FireProgressBar, triggerFireBurst } from './FireMotion';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNInput, RNSelect } from './RNPrimitives';
import { UserPhotoAvatar } from './UserPhotoAvatar';

interface WorkDetailDrawerProps {
  work: WorkItem | null;
  users: UserProfile[];
  messages: WorkMessage[];
  currentUser: UserProfile;
  onClose: () => void;
  onStartWork: (workId: string) => void;
  onRequestUpcomingStart?: (work: WorkItem) => void;
  onPauseWork: (workId: string) => void;
  onToggleStep: (workId: string, stepId: string) => void;
  onDeleteStep: (workId: string, stepId: string) => void;
  onCompleteWork: (workId: string) => void;
  onTogglePriority: (workId: string) => void;
  onEditWork: (work: WorkItem) => void;
  onDeleteWork: (workId: string) => void;
  onSendManualWorkReminder?: (workId: string) => void;
  onSendManualStaffReminder?: (workId: string, staffUid: string) => void;
  onSendMessage: (
    workId: string,
    body: string,
    isProblem: boolean,
    recipientId?: string,
  ) => void;
  onDeleteMessage: (workId: string, messageId: string) => void;
}

export function WorkDetailDrawer({
  work,
  users,
  messages,
  currentUser,
  onClose,
  onStartWork,
  onRequestUpcomingStart,
  onPauseWork,
  onToggleStep,
  onDeleteStep,
  onCompleteWork,
  onTogglePriority,
  onEditWork,
  onDeleteWork,
  onSendManualWorkReminder,
  onSendManualStaffReminder,
  onSendMessage,
  onDeleteMessage,
}: WorkDetailDrawerProps) {
  const theme = useAppTheme();
  const [messageText, setMessageText] = useState('');
  const [recipientId, setRecipientId] = useState('all');
  const [isProblem, setIsProblem] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!work || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [work, onClose]);

  if (!work) return null;

  const handleCopySchedule = () => {
    const summary = `${work.title} — ${formatScheduleInstructionsNotification(work)}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(summary).catch(() => undefined);
    } else {
      void Share.share({ title: work.title, message: summary }).catch(() => undefined);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';
  const isLeadOrAdmin = isAdmin || currentUser.role === 'lead';
  const lead = users.find((u) => u.uid === work.leadId);
  const workingStaffs = work.staffIds
    .map((id) => users.find((u) => u.uid === id))
    .filter((u): u is UserProfile => Boolean(u));
  const workMsgs = messages.filter((m) => m.workId === work.id);
  const stepProg = getWorkStepProgress(work);

  const handleToggleStepClick = (stepId: string, wasCompleted: boolean) => {
    onToggleStep(work.id, stepId);
    if (!wasCompleted) {
      triggerFireBurst();
    }
  };

  const handleComplete = () => {
    onCompleteWork(work.id);
    triggerFireBurst();
  };

  const handlePostMessage = () => {
    if (!messageText.trim()) return;
    onSendMessage(work.id, messageText, isProblem, recipientId);
    setMessageText('');
    setIsProblem(false);
  };

  const handleStartClick = () => {
    if (work.scheduleType === 'upcoming' && onRequestUpcomingStart) {
      onRequestUpcomingStart(work);
    } else {
      onStartWork(work.id);
    }
  };

  const recipientOptions = [
    { value: 'all', label: 'All Staffs (General Message)' },
    ...workingStaffs.map((staff) => ({
      value: staff.uid,
      label: `${staff.name} (Direct Staff)`,
    })),
  ];

  return (
    <Modal visible={Boolean(work)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          accessibilityRole="dialog"
          accessibilityLabel={`Work details for ${work.title}`}
          style={[
            styles.drawerSheet,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderLeftColor: theme.border },
          ]}
        >
          {/* Sticky Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1, minWidth: 200, gap: 4 }}>
              <View style={styles.kickerRow}>
                <Text style={[styles.statusKicker, { color: theme.accentText }]}>
                  {work.status.toUpperCase()}
                </Text>
                <Text style={{ color: theme.textMuted }}>·</Text>
                <Text style={[styles.kickerMeta, { color: theme.textPrimary }]}>
                  {formatScheduleTypeLabel(work.scheduleType)}
                </Text>
                <Text style={{ color: theme.textMuted }}>·</Text>
                <View style={styles.inlineIconMeta}>
                  <Clock size={12} color={theme.textSecondary} />
                  <Text style={[styles.kickerMeta, TABULAR_NUM_STYLE, { color: theme.textSecondary }]}>
                    {work.totalHours}h ({work.calculatedDays}d)
                  </Text>
                </View>
                <Text style={{ color: theme.textMuted }}>·</Text>
                <View style={styles.inlineIconMeta}>
                  <Bell size={12} color={theme.textMuted} />
                  <Text style={[styles.kickerMeta, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    After-end: {work.postEndReminderMinutes}m
                  </Text>
                </View>
              </View>
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>{work.title}</Text>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={handleCopySchedule}
                accessibilityRole="button"
                accessibilityLabel="Copy schedule instructions"
                style={[styles.copyBtn, { borderColor: theme.border }]}
              >
                <Copy size={13} color={theme.textPrimary} />
                <Text style={[styles.copyText, { color: theme.textPrimary }]}>
                  {copied ? 'Copied!' : 'Copy'}
                </Text>
              </Pressable>

              {isLeadOrAdmin && onSendManualWorkReminder ? (
                <Pressable
                  onPress={() => onSendManualWorkReminder(work.id)}
                  accessibilityRole="button"
                  accessibilityLabel="Ring general bell for all assigned staffs"
                  style={[
                    styles.iconBtn,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                  ]}
                >
                  <BellRing size={15} color={theme.accentText} />
                </Pressable>
              ) : null}

              {isLeadOrAdmin ? (
                <Pressable
                  onPress={() => {
                    onClose();
                    onEditWork(work);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Edit this work"
                  style={[styles.iconBtn, { borderColor: theme.border }]}
                >
                  <Pencil size={15} color={theme.textSecondary} />
                </Pressable>
              ) : null}

              {isAdmin ? (
                <Pressable
                  onPress={() => {
                    onDeleteWork(work.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Delete this work"
                  style={[styles.iconBtn, { borderColor: theme.dangerBorder }]}
                >
                  <Trash2 size={15} color={theme.dangerText} />
                </Pressable>
              ) : null}

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close work details"
                style={[styles.iconBtn, { borderColor: theme.border }]}
              >
                <X size={16} color={theme.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.bodyContent}>
            {/* Live Duration & Controls */}
            <View
              style={[
                styles.timerBox,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <View style={{ gap: 6 }}>
                <Text style={[styles.timerLabel, { color: theme.textSecondary }]}>
                  {work.status === 'completed'
                    ? 'Final Recorded Duration'
                    : work.status === 'ongoing'
                      ? 'Active Work Timer (Running)'
                      : 'Tracked Duration So Far'}
                </Text>
                <View style={styles.timerRow}>
                  <LiveTimerDisplay work={work} />
                  {work.status === 'completed' ? <AnimatedCheckmark size={34} /> : null}
                </View>
                {work.scheduledEndAt ? (
                  <Text style={[styles.endTimeLabel, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                    Fixed Working End Time: {new Date(work.scheduledEndAt).toLocaleString()}
                  </Text>
                ) : null}
              </View>

              <View style={styles.timerBtns}>
                {isLeadOrAdmin ? (
                  <RNButton
                    theme={theme}
                    variant={work.isPriority ? 'amber' : 'secondary'}
                    compact
                    label={work.isPriority ? 'Priority' : 'Mark Priority'}
                    icon={<Star size={13} color={work.isPriority ? theme.amberText : theme.textMuted} />}
                    onPress={() => onTogglePriority(work.id)}
                  />
                ) : null}

                {work.status === 'pending' ? (
                  <RNButton
                    theme={theme}
                    variant="primary"
                    compact
                    label={work.scheduleType === 'upcoming' ? 'Start Up-Coming Work' : 'Start Work Timer'}
                    icon={<Play size={13} color="#FFFFFF" />}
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
                      icon={<Pause size={13} color={theme.textPrimary} />}
                      onPress={() => onPauseWork(work.id)}
                    />
                    <RNButton
                      theme={theme}
                      variant="success"
                      compact
                      label="Complete Work"
                      icon={<CheckCircle2 size={13} color="#FFFFFF" />}
                      onPress={handleComplete}
                    />
                  </>
                ) : null}
              </View>
            </View>

            <Text style={[styles.description, { color: theme.textSecondary }]}>
              {work.description}
            </Text>

            {/* Working Staffs */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <View style={styles.inlineIconMeta}>
                  <Users size={15} color={theme.accent} />
                  <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                    Working Staffs ({workingStaffs.length})
                  </Text>
                </View>
                {lead ? (
                  <View style={styles.inlineIconMeta}>
                    <UserCheck size={14} color={theme.amberText} />
                    <Text style={[styles.leadText, { color: theme.amberText }]}>
                      Lead: {lead.name}
                    </Text>
                  </View>
                ) : null}
              </View>

              {workingStaffs.length === 0 ? (
                <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                  No staff assigned to this work yet. Edit the work schedule to add working staffs.
                </Text>
              ) : (
                <View style={styles.staffCardsGrid}>
                  {workingStaffs.map((staff) => (
                    <View
                      key={staff.uid}
                      style={[
                        styles.staffDetailCard,
                        { backgroundColor: theme.bgMuted, borderColor: theme.border },
                      ]}
                    >
                      <View style={styles.staffDetailTop}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                          <UserPhotoAvatar user={staff} size={28} />
                          <Text numberOfLines={1} style={[styles.staffName, { color: theme.textPrimary }]}>
                            {staff.name}
                          </Text>
                        </View>
                        <View style={styles.inlineIconMeta}>
                          <Text style={[styles.staffStatusText, { color: theme.accentText }]}>
                            {staff.staffStatus.replace('_', ' ')}
                          </Text>
                          {onSendManualStaffReminder ? (
                            <Pressable
                              onPress={() => onSendManualStaffReminder(work.id, staff.uid)}
                              accessibilityRole="button"
                              accessibilityLabel={`Bell reminder to ${staff.name}`}
                              style={[styles.smallBellBtn, { backgroundColor: theme.accentSoft }]}
                            >
                              <Bell size={13} color={theme.accentText} />
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                      <Pressable
                        onPress={() => {
                          void Linking.openURL(`tel:${staff.phone}`).catch(() => undefined);
                        }}
                        style={styles.inlineIconMeta}
                      >
                        <Phone size={12} color={theme.textMuted} />
                        <Text style={[styles.staffContact, { color: theme.accentText }]}>
                          {staff.phone}
                        </Text>
                      </Pressable>
                      <View style={styles.inlineIconMeta}>
                        <Mail size={12} color={theme.textMuted} />
                        <Text numberOfLines={1} style={[styles.staffContact, { color: theme.textMuted }]}>
                          {staff.email}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Step-by-Step Instructions */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  Step-by-Step Progress ({stepProg.completedSteps}/{stepProg.totalSteps})
                </Text>
                <Text style={[styles.pctText, TABULAR_NUM_STYLE, { color: theme.accentText }]}>
                  {stepProg.pct}%
                </Text>
              </View>
              <FireProgressBar pct={stepProg.pct} completed={work.status === 'completed'} />
              <Text style={[styles.stepSubHint, { color: theme.textMuted }]}>
                Checking a step automatically updates work status and sends live alerts to BOTH the Lead and Superadmin.
              </Text>

              <View style={{ gap: 8 }}>
                {work.steps.map((step, index) => (
                  <View
                    key={step.id}
                    style={[
                      styles.stepRow,
                      {
                        backgroundColor: step.completed ? theme.successSoft : theme.bgSurface,
                        borderColor: step.completed ? theme.successBorder : theme.border,
                      },
                    ]}
                  >
                    <Pressable
                      disabled={work.status === 'completed'}
                      onPress={() => handleToggleStepClick(step.id, step.completed)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: step.completed }}
                      style={styles.stepToggleArea}
                    >
                      <View
                        style={[
                          styles.stepCheckbox,
                          {
                            backgroundColor: step.completed ? theme.success : theme.bgSurface,
                            borderColor: step.completed ? theme.success : theme.border,
                          },
                        ]}
                      >
                        {step.completed ? <Check size={12} color="#FFFFFF" /> : null}
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                        <Text
                          style={[
                            styles.stepTitle,
                            {
                              color: step.completed ? theme.textMuted : theme.textPrimary,
                              textDecorationLine: step.completed ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {index + 1}. {step.title}
                        </Text>
                        <View style={styles.stepMetaRow}>
                          {step.inchargeName ? (
                            <View style={styles.inlineIconMeta}>
                              <UserCheck size={11} color={theme.accentText} />
                              <Text style={[styles.stepMetaText, { color: theme.accentText }]}>
                                Incharge: {step.inchargeName}
                              </Text>
                            </View>
                          ) : null}
                          {step.completedBy ? (
                            <Text style={[styles.stepMetaText, { color: theme.successText }]}>
                              Done by {step.completedBy}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>

                    <View style={styles.inlineIconMeta}>
                      <Text style={[styles.stepAutoMins, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                        Auto {step.reminderMinutes}m
                      </Text>
                      {isLeadOrAdmin && work.steps.length > 1 && work.status !== 'completed' ? (
                        <Pressable
                          onPress={() => onDeleteStep(work.id, step.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete step ${index + 1}: ${step.title}`}
                          style={{ padding: 5 }}
                        >
                          <Trash2 size={14} color={theme.dangerText} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Messages & Problem Reporting */}
            <View style={[styles.sectionBlock, { borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 14 }]}>
              <View style={styles.inlineIconMeta}>
                <MessageSquare size={15} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  General &amp; Staff Messages ({workMsgs.length})
                </Text>
              </View>

              <ScrollView style={styles.msgListScroll} contentContainerStyle={{ gap: 8 }}>
                {workMsgs.length === 0 ? (
                  <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                    No messages yet. Post a general message to all or target an individual staff below.
                  </Text>
                ) : (
                  workMsgs.map((msg) => {
                    const canDeleteMsg = isAdmin || msg.senderId === currentUser.uid;
                    return (
                      <View
                        key={msg.id}
                        style={[
                          styles.msgCard,
                          {
                            backgroundColor: msg.isProblem ? theme.dangerSoft : theme.bgMuted,
                            borderColor: msg.isProblem ? theme.dangerBorder : theme.border,
                          },
                        ]}
                      >
                        <View style={styles.msgTopRow}>
                          <View style={styles.msgSenderRow}>
                            <Text style={[styles.msgSender, { color: theme.textPrimary }]}>
                              {msg.senderName}
                            </Text>
                            <Text style={[styles.msgRecipient, { color: theme.textMuted }]}>
                              -&gt; {msg.recipientName || 'All Staffs'}
                            </Text>
                            {msg.isProblem ? (
                              <View style={styles.inlineIconMeta}>
                                <AlertTriangle size={12} color={theme.dangerText} />
                                <Text style={[styles.problemBadge, { color: theme.dangerText }]}>
                                  Problem Reported
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={styles.inlineIconMeta}>
                            <Text style={[styles.msgTime, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </Text>
                            {canDeleteMsg ? (
                              <Pressable
                                onPress={() => onDeleteMessage(work.id, msg.id)}
                                accessibilityRole="button"
                                accessibilityLabel="Delete message"
                                style={{ padding: 4 }}
                              >
                                <Trash2 size={13} color={theme.dangerText} />
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                        <Text style={[styles.msgBody, { color: theme.textPrimary }]}>{msg.body}</Text>
                      </View>
                    );
                  })
                )}
              </ScrollView>

              <View style={{ gap: 10 }}>
                <RNSelect
                  theme={theme}
                  label="Send To"
                  value={recipientId}
                  options={recipientOptions}
                  onValueChange={setRecipientId}
                  compact
                  accessibilityLabel="Send message recipient"
                />

                <RNInput
                  theme={theme}
                  value={messageText}
                  onChangeText={setMessageText}
                  multiline
                  numberOfLines={2}
                  placeholder="Write an update or describe any issue on this work..."
                  accessibilityLabel="Work message input"
                />

                <View style={styles.msgFooter}>
                  <Pressable
                    onPress={() => setIsProblem((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isProblem }}
                    style={styles.problemCheckBtn}
                  >
                    <View
                      style={[
                        styles.stepCheckbox,
                        {
                          backgroundColor: isProblem ? theme.danger : theme.bgSurface,
                          borderColor: isProblem ? theme.danger : theme.border,
                        },
                      ]}
                    >
                      {isProblem ? <Check size={12} color="#FFFFFF" /> : null}
                    </View>
                    <Text
                      style={[
                        styles.problemToggleText,
                        { color: isProblem ? theme.dangerText : theme.textSecondary },
                      ]}
                    >
                      Flag as Problem (notifies Lead &amp; Superadmin)
                    </Text>
                  </Pressable>

                  <RNButton
                    theme={theme}
                    variant={isProblem ? 'danger' : 'primary'}
                    compact
                    disabled={!messageText.trim()}
                    label={isProblem ? 'Send Problem Alert' : 'Post Message'}
                    icon={<Send size={13} color="#FFFFFF" />}
                    onPress={handlePostMessage}
                  />
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  drawerSheet: {
    width: '100%',
    maxWidth: 680,
    height: '100%',
    borderLeftWidth: 1,
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  kickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  statusKicker: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '800',
  },
  kickerMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  inlineIconMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 18,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  copyText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: 18,
    gap: 20,
  },
  timerBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  timerLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  endTimeLabel: {
    fontSize: 11,
  },
  timerBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  description: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    lineHeight: 20,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  leadText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyHint: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontStyle: 'italic',
  },
  staffCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  staffDetailCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 210,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  staffDetailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  staffName: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  staffStatusText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  smallBellBtn: {
    padding: 5,
    borderRadius: 7,
  },
  staffContact: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    flex: 1,
  },
  pctText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepSubHint: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
  },
  stepToggleArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepCheckbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  stepMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stepMetaText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  stepAutoMins: {
    fontSize: 11,
  },
  msgListScroll: {
    maxHeight: 240,
  },
  msgCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 5,
  },
  msgTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  msgSenderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  msgSender: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  msgRecipient: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  problemBadge: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  msgTime: {
    fontSize: 11,
  },
  msgBody: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
  },
  msgFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  problemCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  problemToggleText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
});
