import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Paperclip,
  Play,
  Send,
  Square,
  Trash2,
} from 'lucide-react-native';
import { CreateWorkModal } from '../components/CreateWorkModal';
import { LiveTimerDisplay } from '../components/LiveTimerDisplay';
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
} from '../components/UIPrimitives';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';

export function WorkDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const workId: string = route.params?.workId;

  const works = useTaskTrackStore((s) => s.works);
  const users = useTaskTrackStore((s) => s.users);
  const messages = useTaskTrackStore((s) => s.messages);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const startWork = useTaskTrackStore((s) => s.startWork);
  const acceptWork = useTaskTrackStore((s) => s.acceptWork);
  const completeWork = useTaskTrackStore((s) => s.completeWork);
  const reopenWork = useTaskTrackStore((s) => s.reopenWork);
  const requestDeadlineExtension = useTaskTrackStore(
    (s) => s.requestDeadlineExtension,
  );
  const deleteWork = useTaskTrackStore((s) => s.deleteWork);
  const toggleWorkStep = useTaskTrackStore((s) => s.toggleWorkStep);
  const sendManualReminder = useTaskTrackStore((s) => s.sendManualReminder);
  const postWorkMessage = useTaskTrackStore((s) => s.postWorkMessage);
  const addWorkAttachment = useTaskTrackStore((s) => s.addWorkAttachment);

  const [msgBody, setMsgBody] = useState('');
  const [isProblem, setIsProblem] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const work = works.find((w) => w.id === workId);
  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];
  const canManage = currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead';

  const workMessages = useMemo(
    () => messages.filter((m) => m.workId === workId),
    [messages, workId],
  );

  if (!work) {
    return (
      <View
        style={[
          styles.emptyWrap,
          { backgroundColor: theme.bgCanvas },
        ]}
      >
        <Text style={{ color: theme.textSecondary }}>Work item not found.</Text>
      </View>
    );
  }

  const assignedStaff = users.filter((u) => work.staffIds.includes(u.uid));

  const handleAttachPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    try {
      const asset = res.assets[0];
      await addWorkAttachment(
        work.id,
        asset.fileName || `proof_${Date.now()}.jpg`,
        asset.uri,
        asset.mimeType || 'image/jpeg',
      );
    } catch (err) {
      Alert.alert(
        'Upload Error',
        err instanceof Error ? err.message : 'Unable to upload attachment.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bgCanvas }}
      contentContainerStyle={styles.scroll}
    >
      <AppCard priority={work.isPriority} style={styles.section}>
        <View style={styles.topRow}>
          <AppBadge
            label={work.status.toUpperCase()}
            tone={
              work.status === 'completed'
                ? 'success'
                : work.status === 'ongoing'
                  ? 'accent'
                  : 'amber'
            }
          />
          <LiveTimerDisplay work={work} />
        </View>

        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {work.title}
        </Text>
        {work.description ? (
          <Text style={[styles.desc, { color: theme.textSecondary }]}>
            {work.description}
          </Text>
        ) : null}

        <View style={styles.actionsRow}>
          {work.status === 'pending' ? (
            <>
              <AppButton
                title="Accept"
                variant="secondary"
                onPress={() => {
                  acceptWork(work.id);
                  Alert.alert('Accepted', 'Admin & Lead have been notified.');
                }}
              />
              <AppButton
                title="Start Work"
                onPress={() => startWork(work.id)}
                icon={<Play size={15} color="#FFFFFF" />}
                style={{ flex: 1 }}
              />
            </>
          ) : null}
          {work.status === 'ongoing' ? (
            <>
              <AppButton
                title="Complete Work"
                onPress={() => completeWork(work.id)}
                icon={<CheckCircle2 size={15} color="#FFFFFF" />}
                style={{ flex: 1 }}
              />
              <AppButton
                title="+2h Time"
                variant="secondary"
                onPress={() => {
                  requestDeadlineExtension(
                    work.id,
                    2,
                    'Requested additional 2 hours on site.',
                  );
                  Alert.alert(
                    'Extension Requested',
                    'Admin & Lead have been notified.',
                  );
                }}
              />
            </>
          ) : null}
          {work.status === 'completed' && canManage ? (
            <AppButton
              title="Reopen Work"
              variant="secondary"
              onPress={() => reopenWork(work.id, 'Reopened for review')}
              style={{ flex: 1 }}
            />
          ) : null}
          {canManage ? (
            <>
              <AppButton
                title="Edit"
                variant="secondary"
                onPress={() => setEditOpen(true)}
              />
              <AppButton
                title="Delete"
                variant="danger"
                onPress={() => {
                  Alert.alert('Delete Work', 'Remove this work schedule?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => {
                        deleteWork(work.id);
                        navigation.goBack();
                      },
                    },
                  ]);
                }}
                icon={<Trash2 size={14} color="#FFFFFF" />}
              />
            </>
          ) : null}
        </View>
      </AppCard>

      <AppCard style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Step Checklist ({work.steps.filter((s) => s.completed).length}/
          {work.steps.length})
        </Text>
        {work.steps.map((step) => (
          <Pressable
            key={step.id}
            onPress={() => toggleWorkStep(work.id, step.id)}
            style={[
              styles.stepRow,
              {
                borderColor: step.completed ? theme.successBorder : theme.border,
                backgroundColor: step.completed
                  ? theme.successSoft
                  : theme.bgCanvas,
              },
            ]}
          >
            {step.completed ? (
              <CheckCircle2 size={18} color={theme.success} />
            ) : (
              <Square size={18} color={theme.textMuted} />
            )}
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: theme.textPrimary,
                  fontWeight: '600',
                  textDecorationLine: step.completed ? 'line-through' : 'none',
                }}
              >
                {step.title}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                Reminder every {step.reminderMinutes}m
                {step.completedBy ? ` · Done by ${step.completedBy}` : ''}
              </Text>
            </View>
          </Pressable>
        ))}
      </AppCard>

      <AppCard style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Working Staff ({assignedStaff.length})
        </Text>
        {assignedStaff.map((staff) => (
          <View
            key={staff.uid}
            style={[styles.staffRow, { borderColor: theme.border }]}
          >
            <AppAvatar name={staff.name} uri={staff.avatarUrl} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                {staff.name}
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
                {staff.staffStatus} · {staff.phone}
              </Text>
            </View>
            {canManage ? (
              <Pressable
                onPress={() => {
                  sendManualReminder(work.id, staff.uid);
                  Alert.alert('Sent', `Reminder sent to ${staff.name}`);
                }}
                style={[
                  styles.bellBtn,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <Bell size={16} color={theme.accent} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </AppCard>

      <AppCard style={styles.section}>
        <View style={styles.attachHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary, marginBottom: 0 }]}>
            Proof & Attachments ({work.attachments?.length || 0})
          </Text>
          <AppButton
            title="Attach Photo"
            size="sm"
            variant="secondary"
            loading={uploading}
            onPress={handleAttachPhoto}
            icon={<Paperclip size={14} color={theme.textPrimary} />}
          />
        </View>
        {(work.attachments || []).map((att) => (
          <Pressable
            key={att.id}
            onPress={() => void Linking.openURL(att.url)}
            style={[styles.attRow, { borderColor: theme.border }]}
          >
            <Paperclip size={14} color={theme.accent} />
            <Text style={{ color: theme.textPrimary, flex: 1, fontSize: 13 }}>
              {att.name}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>
              {att.uploadedBy}
            </Text>
          </Pressable>
        ))}
      </AppCard>

      <AppCard style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Work Messages & Problem Reports
        </Text>

        {workMessages.map((msg) => (
          <View
            key={msg.id}
            style={[
              styles.msgBubble,
              {
                backgroundColor: msg.isProblem
                  ? theme.dangerSoft
                  : theme.bgCanvas,
                borderColor: msg.isProblem
                  ? theme.dangerBorder
                  : theme.border,
              },
            ]}
          >
            <View style={styles.msgHeader}>
              <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 12 }}>
                {msg.senderName} ({msg.senderRole})
              </Text>
              {msg.isProblem ? (
                <AlertTriangle size={14} color={theme.danger} />
              ) : null}
            </View>
            <Text style={{ color: theme.textPrimary, fontSize: 13 }}>
              {msg.body}
            </Text>
          </View>
        ))}

        <View style={styles.problemToggle}>
          <Text style={{ color: theme.dangerText, fontWeight: '600', fontSize: 12 }}>
            Flag as Problem Report
          </Text>
          <Switch
            value={isProblem}
            onValueChange={setIsProblem}
            trackColor={{ true: theme.danger, false: theme.border }}
          />
        </View>

        <View style={styles.composerRow}>
          <TextInput
            value={msgBody}
            onChangeText={setMsgBody}
            placeholder="Write an update or problem report..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.msgInput,
              {
                backgroundColor: theme.bgCanvas,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />
          <AppButton
            title="Send"
            size="sm"
            onPress={() => {
              postWorkMessage(work.id, msgBody, isProblem);
              setMsgBody('');
              setIsProblem(false);
            }}
            icon={<Send size={14} color="#FFFFFF" />}
          />
        </View>
      </AppCard>

      <CreateWorkModal
        visible={editOpen}
        editingWork={work}
        onClose={() => setEditOpen(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 40 },
  section: { marginBottom: 14, gap: 10 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 20, fontWeight: '800' },
  desc: { fontSize: 14, lineHeight: 20 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 9,
  },
  msgBubble: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  msgHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  problemToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  composerRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  msgInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
});
