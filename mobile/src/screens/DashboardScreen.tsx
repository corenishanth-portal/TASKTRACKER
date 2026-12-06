import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Star,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { CreateStaffModal } from '../components/CreateStaffModal';
import { CreateWorkModal } from '../components/CreateWorkModal';
import { AppAvatar, AppBadge, AppButton, AppCard } from '../components/UIPrimitives';
import { WorkCard } from '../components/WorkCard';
import { TRANSLATIONS } from '../config/i18n';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { TABULAR_NUM_STYLE, useAppTheme } from '../theme/theme';
import { scopeWorksForUser } from '../utils/workRules';

export function DashboardScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const users = useTaskTrackStore((s) => s.users);
  const works = useTaskTrackStore((s) => s.works);
  const notifications = useTaskTrackStore((s) => s.notifications);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const language = useTaskTrackStore((s) => s.language);
  const isSyncing = useTaskTrackStore((s) => s.isSyncing);
  const refreshFromSupabase = useTaskTrackStore((s) => s.refreshFromSupabase);
  const startWork = useTaskTrackStore((s) => s.startWork);
  const completeWork = useTaskTrackStore((s) => s.completeWork);
  const togglePriority = useTaskTrackStore((s) => s.togglePriority);

  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);

  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];
  const scopedWorks = useMemo(
    () => scopeWorksForUser(works, currentUser),
    [works, currentUser],
  );
  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          !n.read &&
          ((currentUser.role === 'admin' || currentUser.role === 'superadmin') || n.userId === currentUser.uid),
      ).length,
    [notifications, currentUser],
  );

  const pendingWorks = scopedWorks.filter((w) => w.status === 'pending');
  const ongoingWorks = scopedWorks.filter((w) => w.status === 'ongoing');
  const completedWorks = scopedWorks.filter((w) => w.status === 'completed');
  const priorityWorks = scopedWorks.filter(
    (w) => w.isPriority && w.status !== 'completed',
  );
  const activeStaffCount = users.filter(
    (u) => u.staffStatus === 'active' || u.staffStatus === 'on_duty',
  ).length;
  const t = TRANSLATIONS[language];
  const canManage = (currentUser.role === 'admin' || currentUser.role === 'superadmin') || currentUser.role === 'lead';

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgCanvas }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.brandRow}>
          <AppAvatar
            name={currentUser.name}
            uri={currentUser.avatarUrl}
            size={36}
          />
          <View>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              {t.appName}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>
              {currentUser.name} · {currentUser.role.toUpperCase()}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          style={[
            styles.bellBtn,
            { backgroundColor: theme.bgSurface, borderColor: theme.border },
          ]}
        >
          <Bell size={19} color={theme.textPrimary} />
          {unreadCount > 0 ? (
            <View style={[styles.badgeDot, { backgroundColor: theme.accent }]}>
              <Text style={styles.badgeDotText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={() => void refreshFromSupabase()}
            tintColor={theme.accent}
          />
        }
      >
        <View style={styles.kpiGrid}>
          <AppCard style={styles.kpiCard}>
            <Clock size={18} color={theme.amber} />
            <Text
              style={[
                styles.kpiVal,
                TABULAR_NUM_STYLE,
                { color: theme.textPrimary },
              ]}
            >
              {pendingWorks.length}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              {t.pendingWorks}
            </Text>
          </AppCard>

          <AppCard style={styles.kpiCard}>
            <Flame size={18} color={theme.accent} />
            <Text
              style={[
                styles.kpiVal,
                TABULAR_NUM_STYLE,
                { color: theme.textPrimary },
              ]}
            >
              {ongoingWorks.length}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              {t.ongoingWorks}
            </Text>
          </AppCard>

          <AppCard style={styles.kpiCard}>
            <CheckCircle2 size={18} color={theme.success} />
            <Text
              style={[
                styles.kpiVal,
                TABULAR_NUM_STYLE,
                { color: theme.textPrimary },
              ]}
            >
              {completedWorks.length}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              {t.completedWorks}
            </Text>
          </AppCard>

          <AppCard style={styles.kpiCard}>
            <Users size={18} color={theme.teal} />
            <Text
              style={[
                styles.kpiVal,
                TABULAR_NUM_STYLE,
                { color: theme.textPrimary },
              ]}
            >
              {activeStaffCount}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              Active Staff
            </Text>
          </AppCard>
        </View>

        {canManage ? (
          <View style={styles.quickRow}>
            <AppButton
              title="Assign Work"
              onPress={() => setWorkModalOpen(true)}
              icon={<Plus size={16} color="#FFFFFF" />}
              style={{ flex: 1 }}
            />
            {(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? (
              <AppButton
                title="Add Staff"
                variant="secondary"
                onPress={() => setStaffModalOpen(true)}
                icon={<UserPlus size={16} color={theme.textPrimary} />}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        ) : null}

        {priorityWorks.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Star size={16} color={theme.amber} fill={theme.amber} />
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  Priority Spotlight
                </Text>
              </View>
              <AppBadge label={`${priorityWorks.length} urgent`} tone="amber" />
            </View>
            {priorityWorks.slice(0, 3).map((w) => (
              <WorkCard
                key={w.id}
                work={w}
                users={users}
                onPress={() =>
                  navigation.navigate('WorkDetail', { workId: w.id })
                }
                onStart={() => startWork(w.id)}
                onComplete={() => completeWork(w.id)}
                onTogglePriority={() => togglePriority(w.id)}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Live & Recent Works
            </Text>
            <Pressable onPress={() => navigation.navigate('WorkTracker')}>
              <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 13 }}>
                View All
              </Text>
            </Pressable>
          </View>

          {scopedWorks.length === 0 ? (
            <AppCard>
              <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
                No works assigned yet. Tap "Assign Work" to create your first schedule.
              </Text>
            </AppCard>
          ) : (
            scopedWorks.slice(0, 5).map((w) => (
              <WorkCard
                key={w.id}
                work={w}
                users={users}
                onPress={() =>
                  navigation.navigate('WorkDetail', { workId: w.id })
                }
                onStart={() => startWork(w.id)}
                onComplete={() => completeWork(w.id)}
                onTogglePriority={() => togglePriority(w.id)}
              />
            ))
          )}
        </View>
      </ScrollView>

      <CreateWorkModal
        visible={workModalOpen}
        onClose={() => setWorkModalOpen(false)}
      />
      <CreateStaffModal
        visible={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  scroll: { padding: 16, paddingBottom: 32 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: { width: '48%', gap: 4 },
  kpiVal: { fontSize: 24, fontWeight: '800', marginTop: 4 },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  quickRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  section: { marginBottom: 18 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
});
