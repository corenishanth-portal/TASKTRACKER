import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Crown, Edit3, Trash2, UserPlus } from 'lucide-react-native';
import { CreateStaffModal } from '../components/CreateStaffModal';
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
} from '../components/UIPrimitives';
import { TRANSLATIONS } from '../config/i18n';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { StaffCategory, UserProfile } from '../types/domain';

export function TeamSetupScreen() {
  const theme = useAppTheme();
  const users = useTaskTrackStore((s) => s.users);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const language = useTaskTrackStore((s) => s.language);
  const isSyncing = useTaskTrackStore((s) => s.isSyncing);
  const refreshFromSupabase = useTaskTrackStore((s) => s.refreshFromSupabase);
  const deleteTeamMember = useTaskTrackStore((s) => s.deleteTeamMember);
  const setNextImportantLead = useTaskTrackStore((s) => s.setNextImportantLead);
  const setLogoutPermission = useTaskTrackStore((s) => s.setLogoutPermission);

  const [categoryFilter, setCategoryFilter] = useState<'all' | StaffCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<UserProfile | null>(null);

  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';
  const t = TRANSLATIONS[language];

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return users;
    return users.filter(
      (u) => (u.staffCategory || 'non_teaching') === categoryFilter,
    );
  }, [users, categoryFilter]);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgCanvas }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {t.navTeamSetup}
        </Text>
        {isAdmin ? (
          <AppButton
            title="Add Member"
            size="sm"
            onPress={() => {
              setEditingMember(null);
              setModalOpen(true);
            }}
            icon={<UserPlus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <View style={styles.filterRow}>
        {(['all', 'teaching', 'non_teaching'] as const).map((cat) => (
          <Pressable
            key={cat}
            onPress={() => setCategoryFilter(cat)}
            style={[
              styles.chip,
              {
                backgroundColor:
                  categoryFilter === cat ? theme.accent : theme.bgSurface,
                borderColor:
                  categoryFilter === cat ? theme.accent : theme.border,
              },
            ]}
          >
            <Text
              style={{
                color: categoryFilter === cat ? '#FFFFFF' : theme.textSecondary,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {cat === 'all'
                ? `All (${users.length})`
                : cat === 'teaching'
                  ? 'Teaching'
                  : 'Non-Teaching'}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.uid}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={() => void refreshFromSupabase()}
            tintColor={theme.accent}
          />
        }
        renderItem={({ item }) => (
          <AppCard priority={Boolean(item.isNextImportantLead)} style={styles.card}>
            <View style={styles.row}>
              <AppAvatar name={item.name} uri={item.avatarUrl} size={44} />
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: theme.textPrimary }]}>
                    {item.name}
                  </Text>
                  {item.isNextImportantLead ? (
                    <Crown size={15} color={theme.amber} />
                  ) : null}
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
                  {item.email} · {item.phone}
                </Text>
                <View style={styles.badgesRow}>
                  <AppBadge
                    label={item.role.toUpperCase()}
                    tone={
                      item.role === 'admin' || item.role === 'superadmin'
                        ? 'accent'
                        : item.role === 'lead'
                          ? 'teal'
                          : 'neutral'
                    }
                  />
                  <AppBadge
                    label={item.staffStatus.replace('_', ' ').toUpperCase()}
                    tone={item.staffStatus === 'active' ? 'success' : 'amber'}
                  />
                  {item.email.toLowerCase() !== 'corenishanth@gmail.com' ? (
                    <AppBadge
                      label={
                        item.logoutRequested
                          ? 'LOGOUT REQ'
                          : item.logoutAllowed
                            ? 'LOGOUT OK'
                            : 'LOCKED'
                      }
                      tone={
                        item.logoutRequested
                          ? 'amber'
                          : item.logoutAllowed
                            ? 'success'
                            : 'neutral'
                      }
                    />
                  ) : null}
                </View>

                {isAdmin && item.email.toLowerCase() !== 'corenishanth@gmail.com' ? (
                  <View style={{ marginTop: 8 }}>
                    <AppButton
                      title={
                        item.logoutAllowed ? 'Lock Phone Logout' : 'Allow Logout'
                      }
                      size="sm"
                      variant={item.logoutAllowed ? 'secondary' : 'primary'}
                      onPress={() =>
                        setLogoutPermission(item.uid, !item.logoutAllowed)
                      }
                    />
                  </View>
                ) : null}
              </View>

              {isAdmin ? (
                <View style={styles.actionsCol}>
                  <Pressable
                    onPress={() => {
                      setEditingMember(item);
                      setModalOpen(true);
                    }}
                    hitSlop={8}
                  >
                    <Edit3 size={17} color={theme.textSecondary} />
                  </Pressable>
                  {item.role === 'lead' && !item.isNextImportantLead ? (
                    <Pressable
                      onPress={() => setNextImportantLead(item.uid)}
                      hitSlop={8}
                    >
                      <Crown size={17} color={theme.amber} />
                    </Pressable>
                  ) : null}
                  {item.uid !== 'admin_1' &&
                  item.email.toLowerCase() !== 'corenishanth@gmail.com' ? (
                    <Pressable
                      onPress={() =>
                        Alert.alert(
                          'Delete Member',
                          `Remove ${item.name} from team?`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => deleteTeamMember(item.uid),
                            },
                          ],
                        )
                      }
                      hitSlop={8}
                    >
                      <Trash2 size={17} color={theme.danger} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          </AppCard>
        )}
      />

      <CreateStaffModal
        visible={modalOpen}
        editingMember={editingMember}
        onClose={() => setModalOpen(false)}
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
  title: { fontSize: 20, fontWeight: '800' },
  filterRow: { flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  list: { padding: 16, paddingTop: 6, paddingBottom: 32 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '700' },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  actionsCol: { gap: 12, alignItems: 'center' },
});
