import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageSquare,
  RotateCcw,
  Trash2,
} from 'lucide-react-native';
import { AppBadge, AppButton, AppCard } from '../components/UIPrimitives';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { NotificationItem, NotificationType } from '../types/domain';

type NotifFilter =
  | 'all'
  | 'unread'
  | 'read'
  | 'assigned'
  | 'updates'
  | 'deadlines'
  | 'completed'
  | 'reopened'
  | 'messages';

function getNotificationIcon(type: NotificationType, color: string) {
  switch (type) {
    case 'work_assigned':
      return <ClipboardList size={17} color={color} />;
    case 'work_completed':
      return <CheckCircle2 size={17} color={color} />;
    case 'task_reopened':
      return <RotateCcw size={17} color={color} />;
    case 'deadline_reminder':
    case 'end_alarm':
    case 'step_reminder':
    case 'auto_nudge':
      return <Clock size={17} color={color} />;
    case 'problem_reported':
      return <AlertTriangle size={17} color={color} />;
    case 'admin_message':
      return <MessageSquare size={17} color={color} />;
    default:
      return <Bell size={17} color={color} />;
  }
}

function getDateGroupLabel(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const ts = date.getTime();
  if (ts >= startToday) return 'Today';
  if (ts >= startYesterday) return 'Yesterday';
  return 'Earlier';
}

export function NotificationsScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const users = useTaskTrackStore((s) => s.users);
  const works = useTaskTrackStore((s) => s.works);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const notifications = useTaskTrackStore((s) => s.notifications);
  const isSyncing = useTaskTrackStore((s) => s.isSyncing);
  const apiError = useTaskTrackStore((s) => s.apiError);
  const refreshFromSupabase = useTaskTrackStore((s) => s.refreshFromSupabase);
  const markNotificationRead = useTaskTrackStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useTaskTrackStore(
    (s) => s.markAllNotificationsRead,
  );
  const deleteNotification = useTaskTrackStore((s) => s.deleteNotification);
  const clearAllNotifications = useTaskTrackStore(
    (s) => s.clearAllNotifications,
  );

  const [filter, setFilter] = useState<NotifFilter>('all');

  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];

  const scoped = useMemo(() => {
    if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
      return notifications;
    }
    return notifications.filter((n) => n.userId === currentUser.uid);
  }, [notifications, currentUser]);

  const unreadCount = useMemo(
    () => scoped.filter((n) => !n.read).length,
    [scoped],
  );

  const filtered = useMemo(() => {
    return scoped.filter((n) => {
      if (filter === 'unread') return !n.read;
      if (filter === 'read') return n.read;
      if (filter === 'assigned') return n.type === 'work_assigned';
      if (filter === 'updates') {
        return (
          n.type === 'task_accepted' ||
          n.type === 'work_started' ||
          n.type === 'task_progress' ||
          n.type === 'evidence_submitted' ||
          n.type === 'extension_requested'
        );
      }
      if (filter === 'deadlines') {
        return (
          n.type === 'deadline_reminder' ||
          n.type === 'end_alarm' ||
          n.type === 'step_reminder' ||
          n.type === 'auto_nudge'
        );
      }
      if (filter === 'completed') return n.type === 'work_completed';
      if (filter === 'reopened') return n.type === 'task_reopened';
      if (filter === 'messages') {
        return n.type === 'admin_message' || n.type === 'problem_reported';
      }
      return true;
    });
  }, [scoped, filter]);

  const sections = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Earlier', NotificationItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const item of filtered) {
      groups[getDateGroupLabel(item.createdAt)].push(item);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .filter((title) => groups[title].length > 0)
      .map((title) => ({ title, data: groups[title] }));
  }, [filtered]);

  const handleOpenNotification = (item: NotificationItem) => {
    if (!item.read) {
      markNotificationRead(item.id);
    }
    if (item.workId) {
      navigation.navigate('WorkDetail', { workId: item.workId });
    }
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Notifications',
      'Remove all notifications from your list?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => clearAllNotifications(),
        },
      ],
    );
  };

  const filterChips: { key: NotifFilter; label: string }[] = [
    { key: 'all', label: `All (${scoped.length})` },
    { key: 'unread', label: `Unread (${unreadCount})` },
    { key: 'read', label: 'Read' },
    { key: 'assigned', label: 'Assigned' },
    { key: 'updates', label: 'Updates' },
    { key: 'deadlines', label: 'Deadlines' },
    { key: 'completed', label: 'Completed' },
    { key: 'reopened', label: 'Reopened' },
    { key: 'messages', label: 'Messages' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topLeft}>
          <AppBadge
            label={`${unreadCount} Unread`}
            tone={unreadCount > 0 ? 'accent' : 'neutral'}
          />
        </View>
        <View style={styles.actionsBar}>
          <AppButton
            title="Mark All Read"
            size="sm"
            variant="secondary"
            onPress={markAllNotificationsRead}
            icon={<CheckCheck size={14} color={theme.textPrimary} />}
          />
          <AppButton
            title="Clear All"
            size="sm"
            variant="danger"
            onPress={handleClearAll}
            icon={<Trash2 size={14} color="#FFFFFF" />}
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsContent}
      >
        {filterChips.map((chip) => {
          const active = filter === chip.key;
          return (
            <Pressable
              key={chip.key}
              onPress={() => setFilter(chip.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.accent : theme.bgSurface,
                  borderColor: active ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? '#FFFFFF' : theme.textSecondary,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {apiError ? (
        <View style={styles.retryWrap}>
          <AppCard style={{ borderColor: theme.amberBorder }}>
            <Text style={{ color: theme.amberText, fontSize: 12, marginBottom: 8 }}>
              {apiError}
            </Text>
            <AppButton
              title="Retry Sync"
              size="sm"
              onPress={() => void refreshFromSupabase()}
            />
          </AppCard>
        </View>
      ) : null}

      {isSyncing && scoped.length === 0 ? (
        <View style={styles.skeletonWrap}>
          {[1, 2, 3].map((idx) => (
            <View
              key={idx}
              style={[
                styles.skeletonCard,
                { backgroundColor: theme.bgSurface, borderColor: theme.border },
              ]}
            />
          ))}
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isSyncing}
              onRefresh={() => void refreshFromSupabase()}
              tintColor={theme.accent}
            />
          }
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[styles.sectionHeader, { color: theme.textMuted }]}>
              {title.toUpperCase()}
            </Text>
          )}
          renderItem={({ item }) => {
            const taskName =
              item.taskTitle ||
              works.find((w) => w.id === item.workId)?.title;
            const iconColor = item.read ? theme.textMuted : theme.accent;
            return (
              <AppCard
                priority={!item.read}
                onPress={() => handleOpenNotification(item)}
                style={styles.card}
              >
                <View style={styles.row}>
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: item.read
                          ? theme.bgMuted
                          : theme.accentSoft,
                      },
                    ]}
                  >
                    {getNotificationIcon(item.type, iconColor)}
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.titleRow}>
                      <Text
                        style={{
                          color: theme.textPrimary,
                          fontWeight: item.read ? '600' : '800',
                          fontSize: 14,
                          flex: 1,
                        }}
                      >
                        {item.title}
                      </Text>
                      {!item.read ? (
                        <View
                          style={[
                            styles.unreadDot,
                            { backgroundColor: theme.accent },
                          ]}
                        />
                      ) : null}
                    </View>
                    {taskName ? (
                      <Text
                        style={{
                          color: theme.accentText,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        Task: {taskName}
                      </Text>
                    ) : null}
                    <Text
                      style={{ color: theme.textSecondary, fontSize: 13 }}
                    >
                      {item.body}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                        {new Date(item.createdAt).toLocaleString()}
                      </Text>
                      {!item.read ? (
                        <Pressable
                          onPress={() => markNotificationRead(item.id)}
                          hitSlop={6}
                        >
                          <Text
                            style={{
                              color: theme.accent,
                              fontSize: 11,
                              fontWeight: '700',
                            }}
                          >
                            Mark Read
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                  <Pressable
                    onPress={() => deleteNotification(item.id)}
                    hitSlop={8}
                  >
                    <Trash2 size={15} color={theme.textMuted} />
                  </Pressable>
                </View>
              </AppCard>
            );
          }}
          ListEmptyComponent={
            <AppCard style={styles.emptyCard}>
              <Bell size={28} color={theme.textMuted} />
              <Text
                style={{
                  color: theme.textPrimary,
                  fontWeight: '700',
                  fontSize: 15,
                }}
              >
                No notifications here
              </Text>
              <Text
                style={{
                  color: theme.textSecondary,
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                New task assignments, progress updates, and alerts will appear automatically in real time.
              </Text>
            </AppCard>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center' },
  actionsBar: { flexDirection: 'row', gap: 8 },
  chipsScroll: { maxHeight: 48 },
  chipsContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  retryWrap: { paddingHorizontal: 16, paddingTop: 8 },
  skeletonWrap: { padding: 16, gap: 10 },
  skeletonCard: { height: 84, borderRadius: 16, borderWidth: 1, opacity: 0.5 },
  list: { padding: 16, paddingBottom: 32 },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 8,
    letterSpacing: 0.6,
  },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  emptyCard: { alignItems: 'center', paddingVertical: 28, gap: 8 },
});
