import React, { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, CheckCheck, Trash2 } from 'lucide-react-native';
import { AppButton, AppCard } from '../components/UIPrimitives';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';

export function NotificationsScreen() {
  const theme = useAppTheme();
  const users = useTaskTrackStore((s) => s.users);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const notifications = useTaskTrackStore((s) => s.notifications);
  const markNotificationRead = useTaskTrackStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useTaskTrackStore(
    (s) => s.markAllNotificationsRead,
  );
  const deleteNotification = useTaskTrackStore((s) => s.deleteNotification);
  const clearAllNotifications = useTaskTrackStore(
    (s) => s.clearAllNotifications,
  );

  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];

  const scoped = useMemo(() => {
    if (currentUser.role === 'admin' || currentUser.role === 'superadmin') return notifications;
    return notifications.filter((n) => n.userId === currentUser.uid);
  }, [notifications, currentUser]);

  return (
    <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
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
          onPress={clearAllNotifications}
          icon={<Trash2 size={14} color="#FFFFFF" />}
        />
      </View>

      <FlatList
        data={scoped}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <AppCard
            priority={!item.read}
            onPress={() => markNotificationRead(item.id)}
            style={styles.card}
          >
            <View style={styles.row}>
              <Bell
                size={16}
                color={item.read ? theme.textMuted : theme.accent}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 14 }}>
                  {item.title}
                </Text>
                <Text style={{ color: theme.textSecondary, fontSize: 13, marginTop: 2 }}>
                  {item.body}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 4 }}>
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
              </View>
              <Pressable onPress={() => deleteNotification(item.id)} hitSlop={8}>
                <Trash2 size={15} color={theme.textMuted} />
              </Pressable>
            </View>
          </AppCard>
        )}
        ListEmptyComponent={
          <AppCard>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              You're all caught up — no notifications.
            </Text>
          </AppCard>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  actionsBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 16,
    paddingBottom: 6,
  },
  list: { padding: 16, paddingBottom: 32 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
