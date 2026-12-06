import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Download, History } from 'lucide-react-native';
import { AppBadge, AppButton, AppCard } from '../components/UIPrimitives';
import { TRANSLATIONS } from '../config/i18n';
import { exportWorksToCsv } from '../services/exportService';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { formatDurationSeconds } from '../utils/workRules';

export function HistoryExportScreen() {
  const theme = useAppTheme();
  const works = useTaskTrackStore((s) => s.works);
  const users = useTaskTrackStore((s) => s.users);
  const activities = useTaskTrackStore((s) => s.activities);
  const language = useTaskTrackStore((s) => s.language);
  const [exporting, setExporting] = useState(false);

  const completedWorks = useMemo(
    () => works.filter((w) => w.status === 'completed'),
    [works],
  );
  const t = TRANSLATIONS[language];

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportWorksToCsv(works, users);
    } catch (err) {
      Alert.alert(
        'Export Failed',
        err instanceof Error ? err.message : 'Unable to export CSV.',
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgCanvas }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {t.navHistory}
        </Text>
        <AppButton
          title={t.exportCsv}
          size="sm"
          loading={exporting}
          onPress={handleExport}
          icon={<Download size={14} color="#FFFFFF" />}
        />
      </View>

      <FlatList
        data={activities}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <AppCard style={styles.summaryCard}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Completed Works ({completedWorks.length})
              </Text>
              {completedWorks.length === 0 ? (
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                  No completed works yet.
                </Text>
              ) : (
                completedWorks.slice(0, 6).map((w) => (
                  <View
                    key={w.id}
                    style={[styles.completedRow, { borderColor: theme.border }]}
                  >
                    <Text
                      style={{
                        color: theme.textPrimary,
                        fontWeight: '600',
                        flex: 1,
                      }}
                    >
                      {w.title}
                    </Text>
                    <AppBadge
                      label={formatDurationSeconds(w.totalDurationSeconds)}
                      tone="success"
                    />
                  </View>
                ))
              )}
            </AppCard>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Activity Timeline
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <AppCard style={styles.actCard}>
            <View style={styles.actRow}>
              <History size={15} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.textPrimary, fontWeight: '600', fontSize: 13 }}>
                  {item.summary}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                  {item.actorName} · {new Date(item.createdAt).toLocaleString()}
                </Text>
              </View>
            </View>
          </AppCard>
        )}
        ListEmptyComponent={
          <AppCard>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              No activity recorded yet.
            </Text>
          </AppCard>
        }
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
  list: { padding: 16, paddingBottom: 32 },
  headerBlock: { gap: 14, marginBottom: 10 },
  summaryCard: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  actCard: { marginBottom: 8 },
  actRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
