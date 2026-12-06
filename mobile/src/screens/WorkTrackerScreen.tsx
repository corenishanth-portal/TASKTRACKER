import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Plus, Search } from 'lucide-react-native';
import { CreateWorkModal } from '../components/CreateWorkModal';
import { AppButton, AppCard } from '../components/UIPrimitives';
import { WorkCard } from '../components/WorkCard';
import { TRANSLATIONS } from '../config/i18n';
import { SEED_USERS } from '../data/seedData';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { scopeWorksForUser } from '../utils/workRules';

type FilterTab = 'all' | 'pending' | 'ongoing' | 'completed' | 'priority';

export function WorkTrackerScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const users = useTaskTrackStore((s) => s.users);
  const works = useTaskTrackStore((s) => s.works);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const language = useTaskTrackStore((s) => s.language);
  const isSyncing = useTaskTrackStore((s) => s.isSyncing);
  const refreshFromSupabase = useTaskTrackStore((s) => s.refreshFromSupabase);
  const startWork = useTaskTrackStore((s) => s.startWork);
  const completeWork = useTaskTrackStore((s) => s.completeWork);
  const togglePriority = useTaskTrackStore((s) => s.togglePriority);

  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const currentUser =
    users.find((u) => u.uid === activeDemoUid) || users[0] || SEED_USERS[0];
  const canManage = currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.role === 'lead';
  const t = TRANSLATIONS[language];

  const filtered = useMemo(() => {
    const scoped = scopeWorksForUser(works, currentUser);
    const q = query.trim().toLowerCase();
    return scoped.filter((w) => {
      if (filter === 'priority' && !w.isPriority) return false;
      if (
        filter !== 'all' &&
        filter !== 'priority' &&
        w.status !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q)
      );
    });
  }, [works, currentUser, filter, query]);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgCanvas }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {t.navWorkTracker}
        </Text>
        {canManage ? (
          <AppButton
            title="New Work"
            size="sm"
            onPress={() => setModalOpen(true)}
            icon={<Plus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <View style={styles.controls}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.bgSurface, borderColor: theme.border },
          ]}
        >
          <Search size={16} color={theme.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.searchPlaceholder}
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.textPrimary }]}
          />
        </View>

        <View style={styles.tabsRow}>
          {(['all', 'pending', 'ongoing', 'completed', 'priority'] as FilterTab[]).map(
            (tab) => (
              <Pressable
                key={tab}
                onPress={() => setFilter(tab)}
                style={[
                  styles.tab,
                  {
                    backgroundColor:
                      filter === tab ? theme.accent : theme.bgSurface,
                    borderColor:
                      filter === tab ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: filter === tab ? '#FFFFFF' : theme.textSecondary,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {tab.toUpperCase()}
                </Text>
              </Pressable>
            ),
          )}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={() => void refreshFromSupabase()}
            tintColor={theme.accent}
          />
        }
        renderItem={({ item }) => (
          <WorkCard
            work={item}
            users={users}
            onPress={() =>
              navigation.navigate('WorkDetail', { workId: item.id })
            }
            onStart={() => startWork(item.id)}
            onComplete={() => completeWork(item.id)}
            onTogglePriority={() => togglePriority(item.id)}
          />
        )}
        ListEmptyComponent={
          <AppCard>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              No matching works found.
            </Text>
          </AppCard>
        }
      />

      <CreateWorkModal
        visible={modalOpen}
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
  controls: { padding: 16, paddingBottom: 8, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 2 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  list: { padding: 16, paddingTop: 6, paddingBottom: 32 },
});
