import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Timer } from 'lucide-react';
import { WorkItem } from '../types/domain';
import { formatDurationSeconds, getLiveElapsedSeconds } from '../utils/workRules';
import { TABULAR_NUM_STYLE, useAppTheme } from '../theme/rnTheme';

export function LiveTimerDisplay({
  work,
  compact = false,
}: {
  work: WorkItem;
  compact?: boolean;
}) {
  const theme = useAppTheme();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (work.status !== 'ongoing') return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [work.status, work.startedAt]);

  const elapsed = getLiveElapsedSeconds(work, nowMs);
  const formatted = formatDurationSeconds(elapsed);

  const colors =
    work.status === 'ongoing'
      ? { bg: theme.tealSoft, border: theme.tealBorder, text: theme.tealText }
      : work.status === 'completed'
        ? { bg: theme.successSoft, border: theme.successBorder, text: theme.successText }
        : { bg: theme.bgMuted, border: theme.border, text: theme.textSecondary };

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
    >
      <Timer size={compact ? 13 : 15} color={colors.text} />
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          compact && styles.textCompact,
          TABULAR_NUM_STYLE,
          { color: colors.text },
        ]}
      >
        {formatted}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  containerCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
  textCompact: {
    fontSize: 12,
  },
});
