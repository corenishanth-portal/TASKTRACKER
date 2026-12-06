import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Play, Star, Users } from 'lucide-react-native';
import { UserProfile, WorkItem } from '../types/domain';
import { useAppTheme } from '../theme/theme';
import { formatScheduleTypeLabel, getWorkStepProgress } from '../utils/workRules';
import { LiveTimerDisplay } from './LiveTimerDisplay';
import { AppBadge, AppButton, AppCard } from './UIPrimitives';

export function WorkCard({
  work,
  users,
  onPress,
  onStart,
  onComplete,
  onTogglePriority,
}: {
  work: WorkItem;
  users: UserProfile[];
  onPress: () => void;
  onStart?: () => void;
  onComplete?: () => void;
  onTogglePriority?: () => void;
}) {
  const theme = useAppTheme();
  const progress = getWorkStepProgress(work);
  const lead = users.find((u) => u.uid === work.leadId);
  const statusTone =
    work.status === 'completed'
      ? 'success'
      : work.status === 'ongoing'
        ? 'accent'
        : 'amber';

  return (
    <AppCard priority={work.isPriority} onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.badgesRow}>
          <AppBadge
            label={work.status.toUpperCase()}
            tone={statusTone}
          />
          <AppBadge label={formatScheduleTypeLabel(work.scheduleType)} tone="teal" />
        </View>
        <View style={styles.topRight}>
          <LiveTimerDisplay work={work} />
          {onTogglePriority ? (
            <Pressable onPress={onTogglePriority} hitSlop={8}>
              <Star
                size={18}
                color={work.isPriority ? theme.amber : theme.textMuted}
                fill={work.isPriority ? theme.amber : 'transparent'}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={2}>
        {work.title}
      </Text>
      {work.description ? (
        <Text
          style={[styles.desc, { color: theme.textSecondary }]}
          numberOfLines={2}
        >
          {work.description}
        </Text>
      ) : null}

      <View style={styles.progressWrap}>
        <View style={[styles.progressTrack, { backgroundColor: theme.bgMuted }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress.pct}%`,
                backgroundColor:
                  work.status === 'completed' ? theme.success : theme.accent,
              },
            ]}
          />
        </View>
        <Text style={[styles.progressText, { color: theme.textMuted }]}>
          {progress.completedSteps}/{progress.totalSteps} steps ({progress.pct}%)
        </Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.metaRow}>
          <Users size={14} color={theme.textMuted} />
          <Text style={[styles.metaText, { color: theme.textSecondary }]}>
            {work.staffIds.length} staff · Lead: {lead?.name || 'Unassigned'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {work.status === 'pending' && onStart ? (
            <AppButton
              title="Start"
              size="sm"
              onPress={onStart}
              icon={<Play size={13} color="#FFFFFF" />}
            />
          ) : null}
          {work.status === 'ongoing' && onComplete ? (
            <AppButton
              title="Complete"
              size="sm"
              onPress={onComplete}
              icon={<CheckCircle2 size={13} color="#FFFFFF" />}
            />
          ) : null}
        </View>
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  progressWrap: {
    marginBottom: 10,
    gap: 4,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
});
