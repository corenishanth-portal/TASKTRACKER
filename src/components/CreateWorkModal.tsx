import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  Bell,
  CalendarClock,
  Check,
  ClipboardEdit,
  ClipboardPlus,
  Clock,
  Droplets,
  Plus,
  Repeat,
  Star,
  Trash2,
  UserCheck,
  Vibrate,
  X,
  Zap,
} from 'lucide-react';
import {
  DomainPresetKey,
  UserProfile,
  WorkItem,
  WorkScheduleType,
  WorkStatus,
} from '../types/domain';
import { DOMAIN_PRESETS, SCHOOL_WORK_TEMPLATES, SchoolWorkTemplate } from '../config/domains';
import { calculateDaysFromHours, computeWorkingEndTime } from '../utils/workRules';
import { TactileOptionButton } from './MotionPrimitives';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNInput, RNSelect } from './RNPrimitives';

interface StepDraft {
  id?: string;
  title: string;
  reminderMinutes: number;
  inchargeId?: string;
  completed?: boolean;
  completedAt?: string;
  completedBy?: string;
}

interface CreateWorkModalProps {
  open: boolean;
  users: UserProfile[];
  currentUser: UserProfile;
  domainPreset: DomainPresetKey;
  hoursPerDay?: number;
  editingWork?: WorkItem | null;
  onClose: () => void;
  onCreateWork: (input: {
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
  }) => void;
  onUpdateWork: (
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
      steps?: StepDraft[];
      autoReminderMinutes?: number;
      isPriority?: boolean;
      status?: WorkStatus;
    },
  ) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | undefined {
  const trimmed = val.trim().replace(' ', 'T');
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

const SCHEDULE_OPTIONS: {
  key: WorkScheduleType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}[] = [
  {
    key: 'instant',
    label: 'Instant Work',
    hint: 'Starts live timer immediately',
    icon: Zap,
  },
  {
    key: 'everyday',
    label: 'Every Day Work',
    hint: 'Daily recurring shift schedule',
    icon: Repeat,
  },
  {
    key: 'upcoming',
    label: 'Up-Coming Work',
    hint: 'Click Start to confirm & set time',
    icon: CalendarClock,
  },
];

export function CreateWorkModal({
  open,
  users,
  currentUser,
  domainPreset,
  hoursPerDay = 8,
  editingWork,
  onClose,
  onCreateWork,
  onUpdateWork,
}: CreateWorkModalProps) {
  const theme = useAppTheme();
  const isEditing = Boolean(editingWork);
  const preset = DOMAIN_PRESETS[domainPreset];
  const leads = users.filter((u) => u.role === 'lead' || u.role === 'admin');
  const staffs = users.filter((u) => u.role === 'staff' || u.role === 'lead');
  const stepInchargeOptions = users.filter((u) => u.role !== 'admin');

  const defaultLead =
    currentUser.role === 'lead'
      ? currentUser.uid
      : leads.find((l) => l.isNextImportantLead)?.uid || leads[0]?.uid || currentUser.uid;

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduleType, setScheduleType] = useState<WorkScheduleType>('instant');
  const [totalHours, setTotalHours] = useState<number>(hoursPerDay);
  const [hoursText, setHoursText] = useState<string>(String(hoursPerDay));
  const [scheduledEndLocal, setScheduledEndLocal] = useState<string>('');
  const [endTimeTouched, setEndTimeTouched] = useState(false);
  const [postEndReminderMinutes, setPostEndReminderMinutes] = useState<number>(10);
  const [leadId, setLeadId] = useState(defaultLead);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [autoReminderMinutes, setAutoReminderMinutes] = useState(15);
  const [isPriority, setIsPriority] = useState(false);
  const [steps, setSteps] = useState<StepDraft[]>([]);
  const [error, setError] = useState<string | null>(null);

  const daysSummary = calculateDaysFromHours(totalHours, hoursPerDay);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEndTimeTouched(false);
    setSelectedTemplateId(null);
    if (editingWork) {
      const h = editingWork.totalHours || hoursPerDay;
      setTitle(editingWork.title);
      setDescription(editingWork.description);
      setScheduleType(editingWork.scheduleType || 'upcoming');
      setTotalHours(h);
      setHoursText(String(h));
      setScheduledEndLocal(
        toDatetimeLocalValue(
          editingWork.scheduledEndAt ||
            computeWorkingEndTime(editingWork.scheduledStartAt || editingWork.createdAt, h),
        ),
      );
      setPostEndReminderMinutes(editingWork.postEndReminderMinutes || 10);
      setLeadId(editingWork.leadId);
      setSelectedStaffIds(editingWork.staffIds);
      setAutoReminderMinutes(editingWork.autoReminderMinutes);
      setIsPriority(editingWork.isPriority);
      setSteps(
        editingWork.steps.map((s) => ({
          id: s.id,
          title: s.title,
          reminderMinutes: s.reminderMinutes,
          inchargeId: s.inchargeId || '',
          completed: s.completed,
          completedAt: s.completedAt,
          completedBy: s.completedBy,
        })),
      );
    } else {
      const nowIso = new Date().toISOString();
      setTitle('');
      setDescription('');
      setScheduleType('instant');
      setTotalHours(hoursPerDay);
      setHoursText(String(hoursPerDay));
      setScheduledEndLocal(toDatetimeLocalValue(computeWorkingEndTime(nowIso, hoursPerDay)));
      setPostEndReminderMinutes(10);
      setLeadId(defaultLead);
      setSelectedStaffIds([]);
      setAutoReminderMinutes(15);
      setIsPriority(false);
      setSteps(
        preset.defaultSteps.map((s) => ({
          title: s,
          reminderMinutes: 15,
          inchargeId: '',
        })),
      );
    }
  }, [open, editingWork, preset.defaultSteps, defaultLead, hoursPerDay]);

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleHoursInput = (text: string) => {
    setHoursText(text);
    const parsed = Number(text);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const safeHours = Math.max(0.25, parsed);
    setTotalHours(safeHours);
    if (!endTimeTouched) {
      const anchor =
        editingWork?.startedAt || editingWork?.scheduledStartAt || new Date().toISOString();
      setScheduledEndLocal(toDatetimeLocalValue(computeWorkingEndTime(anchor, safeHours)));
    }
  };

  const handleApplyTemplate = (tpl: SchoolWorkTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setScheduleType(tpl.scheduleType);
    setTotalHours(tpl.totalHours);
    setHoursText(String(tpl.totalHours));
    setPostEndReminderMinutes(tpl.postEndReminderMinutes);
    setAutoReminderMinutes(tpl.autoReminderMinutes);
    setEndTimeTouched(false);
    setScheduledEndLocal(
      toDatetimeLocalValue(computeWorkingEndTime(new Date().toISOString(), tpl.totalHours)),
    );
    setSteps(
      tpl.steps.map((s) => ({
        title: s,
        reminderMinutes: tpl.autoReminderMinutes,
        inchargeId: '',
      })),
    );

    if (selectedStaffIds.length === 0) {
      const matching = staffs
        .filter((u) => (u.staffCategory || 'non_teaching') === tpl.staffCategoryHint)
        .map((u) => u.uid);
      if (matching.length > 0) {
        setSelectedStaffIds(matching);
      }
    }
  };

  if (!open) return null;

  const toggleStaff = (uid: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      { title: '', reminderMinutes: autoReminderMinutes, inchargeId: '' },
    ]);
  };

  const removeStep = (index: number) => {
    setSteps((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateStep = (index: number, patch: Partial<StepDraft>) => {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const handleSubmit = () => {
    setError(null);
    const validSteps = steps.filter((s) => s.title.trim());
    if (!title.trim() || validSteps.length === 0) {
      setError('Enter a work title and keep at least 1 step instruction.');
      return;
    }
    if (staffs.length > 0 && selectedStaffIds.length === 0) {
      setError('Select at least 1 staff member for this work schedule.');
      return;
    }

    const nowIso = new Date().toISOString();
    const resolvedEndIso =
      fromDatetimeLocalValue(scheduledEndLocal) ||
      computeWorkingEndTime(nowIso, totalHours);

    if (isEditing && editingWork) {
      onUpdateWork(editingWork.id, {
        title,
        description: description || `${validSteps.length} tracked steps with auto reminders.`,
        scheduleType,
        totalHours,
        scheduledEndAt: resolvedEndIso,
        postEndReminderMinutes,
        leadId,
        staffIds: selectedStaffIds,
        steps: validSteps.map((s) => ({
          ...s,
          inchargeId: s.inchargeId || undefined,
        })),
        autoReminderMinutes,
        isPriority,
      });
      onClose();
      return;
    }

    onCreateWork({
      title,
      description: description || `${validSteps.length} tracked steps with auto reminders.`,
      scheduleType,
      totalHours,
      scheduledStartAt: nowIso,
      scheduledEndAt: resolvedEndIso,
      postEndReminderMinutes,
      leadId,
      staffIds: selectedStaffIds,
      steps: validSteps.map((s) => ({
        title: s.title,
        reminderMinutes: s.reminderMinutes,
        inchargeId: s.inchargeId || undefined,
      })),
      autoReminderMinutes,
      isPriority,
    });
    onClose();
  };

  const inchargeSelectOptions = [
    { value: '', label: 'Any Assigned Staff' },
    ...stepInchargeOptions.map((m) => ({
      value: m.uid,
      label: `${m.name} (${m.role.toUpperCase()})`,
    })),
  ];

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
        <View
          accessibilityRole="dialog"
          accessibilityLabel={isEditing ? 'Edit Work Schedule' : 'Create Work Schedule'}
          style={[
            styles.dialog,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderColor: theme.accentBorder },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerBadge, { backgroundColor: theme.accent }]}>
                {isEditing ? (
                  <ClipboardEdit size={17} color="#FFFFFF" />
                ) : (
                  <ClipboardPlus size={17} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={[styles.headerTitle, { color: theme.textPrimary }]}>
                  {isEditing ? `Edit Work: ${editingWork?.title}` : 'Create School Work Schedule'}
                </Text>
                <Text numberOfLines={1} style={[styles.headerSub, { color: theme.textMuted }]}>
                  1-click School &amp; RO Water Plant templates, auto days ({hoursPerDay}h/day), end alarm &amp; steps
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close Schedule Work dialog"
              style={({ hovered }) => [
                styles.closeBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: hovered ? theme.bgMuted : 'transparent',
                },
                Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              ]}
            >
              <X size={16} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1-Click School & RO Water Plant Work Templates */}
            {!isEditing ? (
              <View style={{ gap: 8 }}>
                <View style={styles.sectionHeaderInline}>
                  <View style={styles.rowCenter}>
                    <Droplets size={14} color={theme.accent} />
                    <Text style={[styles.sectionKicker, { color: theme.accentText }]}>
                      Quick School &amp; RO Water Plant Templates
                    </Text>
                  </View>
                  <Text style={[styles.hintText, { color: theme.textMuted }]}>Tap to autofill</Text>
                </View>

                <View style={styles.templateGrid}>
                  {SCHOOL_WORK_TEMPLATES.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <TactileOptionButton
                        key={tpl.id}
                        selected={active}
                        onClick={() => handleApplyTemplate(tpl)}
                        style={[
                          styles.templateCard,
                          {
                            backgroundColor: active ? theme.accentSoft : theme.bgMuted,
                            borderColor: active ? theme.accent : theme.border,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.templateTitle,
                            { color: active ? theme.accentText : theme.textPrimary },
                          ]}
                        >
                          {tpl.shortLabel}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.templateMeta, { color: theme.textMuted }]}
                        >
                          {tpl.totalHours}h · {tpl.staffCategoryHint === 'teaching' ? 'Teaching' : 'Non-Teaching'}
                        </Text>
                      </TactileOptionButton>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Schedule Type */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Work Schedule Type
              </Text>
              <View style={styles.threeColRow}>
                {SCHEDULE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = scheduleType === opt.key;
                  return (
                    <TactileOptionButton
                      key={opt.key}
                      selected={active}
                      ariaPressed={active}
                      onClick={() => setScheduleType(opt.key)}
                      style={[
                        styles.scheduleCard,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.bgMuted,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.rowCenter}>
                        <Icon size={15} color={theme.accent} />
                        <Text style={[styles.scheduleLabel, { color: theme.textPrimary }]}>
                          {opt.label}
                        </Text>
                      </View>
                      <Text style={[styles.scheduleHint, { color: theme.textMuted }]}>
                        {opt.hint}
                      </Text>
                    </TactileOptionButton>
                  );
                })}
              </View>
            </View>

            <RNInput
              theme={theme}
              label="Work Title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., RO Water Plant (Arrero) Setup & Daily TDS Check"
              accessibilityLabel="Work Title"
            />

            <RNInput
              theme={theme}
              label="Overall Work Instructions"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={2}
              placeholder="Notes sent along with numbered instructions to assigned school staffs..."
              accessibilityLabel="Overall Work Instructions"
            />

            <View style={styles.twoColRow}>
              <View style={{ flex: 1, minWidth: 210, gap: 6 }}>
                <RNInput
                  theme={theme}
                  label="Total Working Hours"
                  value={hoursText}
                  onChangeText={handleHoursInput}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Total Working Hours"
                  leftIcon={<Clock size={15} color={theme.accent} />}
                  inputStyle={TABULAR_NUM_STYLE}
                />
                <View
                  testID="auto-calculated-days"
                  style={[
                    styles.autoDaysBox,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                  ]}
                >
                  <Text style={[styles.autoDaysText, { color: theme.accentText }]}>
                    Auto Days: {daysSummary.displayLabel}
                  </Text>
                </View>
              </View>

              <View style={{ flex: 1, minWidth: 210, gap: 6 }}>
                <RNInput
                  theme={theme}
                  label="Fixed Working End Time (1 Alarm)"
                  value={scheduledEndLocal}
                  onChangeText={(val) => {
                    setEndTimeTouched(true);
                    setScheduledEndLocal(val);
                  }}
                  placeholder="YYYY-MM-DDTHH:MM"
                  accessibilityLabel="Fixed Working End Time (1 Alarm)"
                  inputStyle={TABULAR_NUM_STYLE}
                />
                <Text style={[styles.hintText, { color: theme.textMuted }]}>
                  Fires ONE end-time alarm if still uncompleted at this time.
                </Text>
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1, minWidth: 210, gap: 6 }}>
                <RNInput
                  theme={theme}
                  label="After-End Gentle Vibration Reminder (mins)"
                  value={String(postEndReminderMinutes)}
                  onChangeText={(val) =>
                    setPostEndReminderMinutes(Math.max(1, Number(val) || 10))
                  }
                  keyboardType="numeric"
                  accessibilityLabel="After-End Gentle Vibration Reminder (mins)"
                  leftIcon={<Vibrate size={15} color={theme.accent} />}
                  inputStyle={TABULAR_NUM_STYLE}
                />
                <Text style={[styles.hintText, { color: theme.textMuted }]}>
                  Auto gentle reminder + strong vibration if work isn&apos;t completed after end time.
                </Text>
              </View>

              <View style={{ flex: 1, minWidth: 210 }}>
                <RNSelect
                  theme={theme}
                  label="Assigned Lead"
                  value={leadId}
                  options={leads.map((l) => ({
                    value: l.uid,
                    label: `${l.name}${l.isNextImportantLead ? ' (Next-Important Lead)' : ''}`,
                  }))}
                  onValueChange={setLeadId}
                  accessibilityLabel="Assigned Lead"
                />
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1, minWidth: 210 }}>
                <RNSelect
                  theme={theme}
                  label="Default Auto Step Reminder"
                  value={String(autoReminderMinutes)}
                  options={[
                    { value: '5', label: 'Every 5 minutes' },
                    { value: '10', label: 'Every 10 minutes' },
                    { value: '15', label: 'Every 15 minutes' },
                    { value: '30', label: 'Every 30 minutes' },
                    { value: '60', label: 'Every 60 minutes' },
                  ]}
                  onValueChange={(val) => setAutoReminderMinutes(Number(val))}
                  accessibilityLabel="Default Auto Step Reminder"
                />
              </View>

              <View style={{ flex: 1, minWidth: 210, justifyContent: 'flex-end' }}>
                <Pressable
                  onPress={() => setIsPriority((v) => !v)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isPriority }}
                  style={[
                    styles.priorityCheckRow,
                    { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
                  ]}
                >
                  <View
                    style={[
                      styles.checkBoxSquare,
                      {
                        backgroundColor: isPriority ? theme.amber : theme.bgSurface,
                        borderColor: theme.amber,
                      },
                    ]}
                  >
                    {isPriority ? <Check size={12} color="#FFFFFF" /> : null}
                  </View>
                  <Star size={15} color={theme.amber} />
                  <Text style={[styles.priorityCheckText, { color: theme.amberText }]}>
                    Priority Spotlight Work
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Working Staffs Selector */}
            <View style={{ gap: 8 }}>
              <View style={styles.sectionHeaderInline}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Select Working Staffs ({selectedStaffIds.length} selected)
                </Text>
                <Text style={[styles.hintText, { color: theme.accentText }]}>
                  Each selected staff receives every instruction immediately
                </Text>
              </View>

              {staffs.length === 0 ? (
                <View
                  style={[
                    styles.noticeBox,
                    { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
                  ]}
                >
                  <Text style={[styles.noticeText, { color: theme.amberText }]}>
                    No staff or lead members added yet. Add Teaching or Non-Teaching staffs from &ldquo;Create Staff&rdquo; first.
                  </Text>
                </View>
              ) : (
                <View style={styles.staffGrid}>
                  {staffs.map((member) => {
                    const checked = selectedStaffIds.includes(member.uid);
                    const catLabel =
                      (member.staffCategory || 'non_teaching') === 'teaching'
                        ? 'Teaching'
                        : 'Non-Teach';
                    return (
                      <Pressable
                        key={member.uid}
                        onPress={() => toggleStaff(member.uid)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        style={[
                          styles.staffCheckCard,
                          {
                            backgroundColor: checked ? theme.accentSoft : theme.bgMuted,
                            borderColor: checked ? theme.accent : theme.border,
                          },
                          Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                        ]}
                      >
                        <View style={styles.staffCheckLeft}>
                          <View
                            style={[
                              styles.checkBoxSquare,
                              {
                                backgroundColor: checked ? theme.accent : theme.bgSurface,
                                borderColor: checked ? theme.accent : theme.border,
                              },
                            ]}
                          >
                            {checked ? <Check size={12} color="#FFFFFF" /> : null}
                          </View>
                          <Text numberOfLines={1} style={[styles.staffName, { color: theme.textPrimary }]}>
                            {member.name}
                          </Text>
                        </View>
                        <Text style={[styles.staffCatMeta, { color: theme.textMuted }]}>
                          {catLabel} · {member.staffStatus.replace('_', ' ')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Step-by-Step Instructions Builder */}
            <View style={{ gap: 10 }}>
              <View style={styles.sectionHeaderInline}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Work Instructions, Step Incharge &amp; Auto Reminder (mins)
                </Text>
                <Pressable
                  onPress={addStep}
                  accessibilityRole="button"
                  accessibilityLabel="Add Instruction"
                  style={[styles.rowCenter, Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle)]}
                >
                  <Plus size={14} color={theme.accentText} />
                  <Text style={[styles.addStepText, { color: theme.accentText }]}>
                    Add Instruction
                  </Text>
                </Pressable>
              </View>

              <View style={{ gap: 10 }}>
                {steps.map((step, index) => (
                  <View
                    key={step.id || index}
                    style={[
                      styles.stepCard,
                      { backgroundColor: theme.bgMuted, borderColor: theme.border },
                    ]}
                  >
                    <View style={styles.stepTopRow}>
                      <Text style={[styles.stepNumber, TABULAR_NUM_STYLE, { color: theme.accent }]}>
                        {index + 1}.
                      </Text>
                      <View style={{ flex: 1, minWidth: 140 }}>
                        <RNInput
                          theme={theme}
                          value={step.title}
                          onChangeText={(val) => updateStep(index, { title: val })}
                          placeholder={`Step ${index + 1} instruction`}
                        />
                      </View>
                      <View style={{ width: 64 }}>
                        <RNInput
                          theme={theme}
                          value={String(step.reminderMinutes)}
                          onChangeText={(val) =>
                            updateStep(index, { reminderMinutes: Math.max(1, Number(val) || 15) })
                          }
                          keyboardType="numeric"
                          accessibilityLabel={`Step ${index + 1} reminder minutes`}
                          inputStyle={[TABULAR_NUM_STYLE, { textAlign: 'center' }]}
                        />
                      </View>
                      <Pressable
                        onPress={() => removeStep(index)}
                        disabled={steps.length <= 1}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete step ${index + 1}`}
                        style={{
                          padding: 7,
                          opacity: steps.length <= 1 ? 0.3 : 1,
                        }}
                      >
                        <Trash2 size={15} color={theme.dangerText} />
                      </Pressable>
                    </View>

                    <View style={styles.inchargeRow}>
                      <UserCheck size={14} color={theme.amber} />
                      <Text style={[styles.inchargeLabel, { color: theme.textMuted }]}>
                        Incharge:
                      </Text>
                      <View style={{ flex: 1, minWidth: 150 }}>
                        <RNSelect
                          theme={theme}
                          value={step.inchargeId || ''}
                          options={inchargeSelectOptions}
                          onValueChange={(val) => updateStep(index, { inchargeId: val })}
                          compact
                          accessibilityLabel={`Step ${index + 1} Incharge`}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {error ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                ]}
              >
                <Text style={[styles.errorText, { color: theme.dangerText }]}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.footerActions,
              { borderTopColor: theme.border, backgroundColor: theme.bgSurface },
            ]}
          >
            <RNButton theme={theme} variant="secondary" label="Cancel" onPress={onClose} />
            <RNButton
              theme={theme}
              variant="primary"
              label={isEditing ? 'Save Work Changes' : 'Create Work Schedule'}
              onPress={handleSubmit}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  dialog: {
    width: '100%',
    maxWidth: 700,
    maxHeight: '92%',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: 18,
    gap: 16,
  },
  sectionHeaderInline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionKicker: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  hintText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  templateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  templateCard: {
    flexBasis: '31%',
    flexGrow: 1,
    minWidth: 140,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 2,
  },
  templateTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  templateMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 10,
  },
  fieldLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  threeColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  scheduleCard: {
    flex: 1,
    minWidth: 160,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  scheduleLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  scheduleHint: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  twoColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  autoDaysBox: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  autoDaysText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  priorityCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  checkBoxSquare: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityCheckText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  noticeText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  staffGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  staffCheckCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 210,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  staffCheckLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  staffName: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  staffCatMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  addStepText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  stepCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 11,
    gap: 8,
  },
  stepTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '700',
    width: 20,
    textAlign: 'right',
  },
  inchargeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 26,
  },
  inchargeLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
