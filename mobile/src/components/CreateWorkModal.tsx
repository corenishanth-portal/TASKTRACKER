import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, Trash2, X } from 'lucide-react-native';
import { SCHOOL_WORK_TEMPLATES } from '../config/domains';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { WorkItem, WorkScheduleType } from '../types/domain';
import { calculateDaysFromHours } from '../utils/workRules';
import { AppButton } from './UIPrimitives';

export function CreateWorkModal({
  visible,
  editingWork,
  onClose,
}: {
  visible: boolean;
  editingWork?: WorkItem | null;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const users = useTaskTrackStore((s) => s.users);
  const hoursPerDay = useTaskTrackStore((s) => s.hoursPerDay);
  const createWork = useTaskTrackStore((s) => s.createWork);
  const updateWork = useTaskTrackStore((s) => s.updateWork);

  const leads = users.filter((u) => u.role === 'lead' || u.role === 'admin' || u.role === 'superadmin');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduleType, setScheduleType] = useState<WorkScheduleType>('upcoming');
  const [totalHours, setTotalHours] = useState('4');
  const [postEndReminderMinutes, setPostEndReminderMinutes] = useState('10');
  const [autoReminderMinutes, setAutoReminderMinutes] = useState('15');
  const [leadId, setLeadId] = useState(leads[0]?.uid || 'admin_1');
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [isPriority, setIsPriority] = useState(false);
  const [steps, setSteps] = useState<{ title: string; reminderMinutes: number }[]>([
    { title: '', reminderMinutes: 15 },
  ]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editingWork) {
      setTitle(editingWork.title);
      setDescription(editingWork.description);
      setScheduleType(editingWork.scheduleType);
      setTotalHours(String(editingWork.totalHours));
      setPostEndReminderMinutes(String(editingWork.postEndReminderMinutes));
      setAutoReminderMinutes(String(editingWork.autoReminderMinutes));
      setLeadId(editingWork.leadId);
      setStaffIds(editingWork.staffIds);
      setIsPriority(editingWork.isPriority);
      setSteps(
        editingWork.steps.length > 0
          ? editingWork.steps.map((s) => ({
              title: s.title,
              reminderMinutes: s.reminderMinutes,
            }))
          : [{ title: '', reminderMinutes: 15 }],
      );
    } else {
      setTitle('');
      setDescription('');
      setScheduleType('upcoming');
      setTotalHours('4');
      setPostEndReminderMinutes('10');
      setAutoReminderMinutes('15');
      setLeadId(leads[0]?.uid || 'admin_1');
      setStaffIds([]);
      setIsPriority(false);
      setSteps([{ title: '', reminderMinutes: 15 }]);
    }
  }, [visible, editingWork]);

  const parsedHours = Math.max(0.25, Number(totalHours) || 4);
  const daysPreview = calculateDaysFromHours(parsedHours, hoursPerDay);

  const toggleStaff = (uid: string) => {
    setStaffIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSave = () => {
    if (!title.trim()) {
      setError('Work title is required.');
      return;
    }
    const validSteps = steps
      .filter((s) => s.title.trim())
      .map((s) => ({
        title: s.title.trim(),
        reminderMinutes: Math.max(1, Number(s.reminderMinutes) || 15),
      }));

    if (validSteps.length === 0) {
      setError('Add at least one step instruction.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      scheduleType,
      totalHours: parsedHours,
      postEndReminderMinutes: Math.max(1, Number(postEndReminderMinutes) || 10),
      autoReminderMinutes: Math.max(1, Number(autoReminderMinutes) || 15),
      leadId: leadId || leads[0]?.uid || 'admin_1',
      staffIds: staffIds.length > 0 ? staffIds : [leadId || 'admin_1'],
      steps: validSteps,
      isPriority,
    };

    if (editingWork) {
      updateWork(editingWork.id, payload);
    } else {
      createWork(payload);
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
            {editingWork ? 'Edit Work Schedule' : 'Assign New Work'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <X size={22} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {!editingWork ? (
            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Quick Templates
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipsRow}>
                  {SCHOOL_WORK_TEMPLATES.map((tpl) => (
                    <Pressable
                      key={tpl.id}
                      onPress={() => {
                        setTitle(tpl.title);
                        setDescription(tpl.description);
                        setScheduleType(tpl.scheduleType);
                        setTotalHours(String(tpl.totalHours));
                        setPostEndReminderMinutes(
                          String(tpl.postEndReminderMinutes),
                        );
                        setAutoReminderMinutes(String(tpl.autoReminderMinutes));
                        setSteps(
                          tpl.steps.map((st) => ({
                            title: st,
                            reminderMinutes: tpl.autoReminderMinutes,
                          })),
                        );
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: theme.accentSoft,
                          borderColor: theme.accentBorder,
                        },
                      ]}
                    >
                      <Text style={{ color: theme.accentText, fontSize: 12, fontWeight: '600' }}>
                        {tpl.shortLabel}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          ) : null}

          <Text style={[styles.label, { color: theme.textSecondary }]}>Title *</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. RO Water Plant Daily Check"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Description
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Scope and safety notes..."
            placeholderTextColor={theme.textMuted}
            multiline
            numberOfLines={3}
            style={[
              styles.input,
              styles.multiline,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Schedule Mode
          </Text>
          <View style={styles.chipsRow}>
            {(['instant', 'everyday', 'upcoming'] as WorkScheduleType[]).map(
              (mode) => (
                <Pressable
                  key={mode}
                  onPress={() => setScheduleType(mode)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        scheduleType === mode ? theme.accent : theme.bgSurface,
                      borderColor:
                        scheduleType === mode ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: scheduleType === mode ? '#FFFFFF' : theme.textPrimary,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {mode.toUpperCase()}
                  </Text>
                </Pressable>
              ),
            )}
          </View>

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Total Hours
              </Text>
              <TextInput
                value={totalHours}
                onChangeText={setTotalHours}
                keyboardType="numeric"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Reminder (min)
              </Text>
              <TextInput
                value={autoReminderMinutes}
                onChangeText={setAutoReminderMinutes}
                keyboardType="numeric"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
            </View>
          </View>
          <Text style={[styles.helper, { color: theme.accentText }]}>
            Auto-calculated: {daysPreview.displayLabel}
          </Text>

          <View style={styles.switchRow}>
            <Text style={[styles.label, { color: theme.textPrimary, marginTop: 0 }]}>
              Mark as Priority Work
            </Text>
            <Switch
              value={isPriority}
              onValueChange={setIsPriority}
              trackColor={{ true: theme.accent, false: theme.border }}
            />
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Assign Lead
          </Text>
          <View style={styles.chipsRow}>
            {leads.map((l) => (
              <Pressable
                key={l.uid}
                onPress={() => setLeadId(l.uid)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      leadId === l.uid ? theme.teal : theme.bgSurface,
                    borderColor: leadId === l.uid ? theme.teal : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: leadId === l.uid ? '#FFFFFF' : theme.textPrimary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {l.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Assign Working Staff ({staffIds.length} selected)
          </Text>
          <View style={styles.chipsRow}>
            {users.map((u) => {
              const selected = staffIds.includes(u.uid);
              return (
                <Pressable
                  key={u.uid}
                  onPress={() => toggleStaff(u.uid)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected
                        ? theme.accentSoft
                        : theme.bgSurface,
                      borderColor: selected ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? theme.accentText : theme.textPrimary,
                      fontSize: 12,
                      fontWeight: '600',
                    }}
                  >
                    {u.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.stepsHeader}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Step Instructions
            </Text>
            <Pressable
              onPress={() =>
                setSteps((prev) => [...prev, { title: '', reminderMinutes: 15 }])
              }
              style={styles.addStepBtn}
            >
              <Plus size={15} color={theme.accent} />
              <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 12 }}>
                Add Step
              </Text>
            </Pressable>
          </View>

          {steps.map((step, idx) => (
            <View key={idx} style={styles.stepRow}>
              <TextInput
                value={step.title}
                onChangeText={(val) =>
                  setSteps((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, title: val } : s)),
                  )
                }
                placeholder={`Step ${idx + 1} instruction`}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
              {steps.length > 1 ? (
                <Pressable
                  onPress={() =>
                    setSteps((prev) => prev.filter((_, i) => i !== idx))
                  }
                  hitSlop={8}
                >
                  <Trash2 size={18} color={theme.danger} />
                </Pressable>
              ) : null}
            </View>
          ))}

          {error ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
          ) : null}

          <View style={styles.footerBtns}>
            <AppButton
              title={editingWork ? 'Save Changes' : 'Create & Notify Team'}
              onPress={handleSave}
              size="lg"
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 40 },
  section: { marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  row2: { flexDirection: 'row', gap: 10 },
  helper: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  stepsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  addStepBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  errorText: { fontSize: 13, fontWeight: '600', marginTop: 8 },
  footerBtns: { marginTop: 18 },
});
