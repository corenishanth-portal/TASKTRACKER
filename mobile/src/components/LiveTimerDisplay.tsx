import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { WorkItem } from '../types/domain';
import { TABULAR_NUM_STYLE, useAppTheme } from '../theme/theme';
import { formatDurationSeconds, getLiveElapsedSeconds } from '../utils/workRules';

export function LiveTimerDisplay({ work }: { work: WorkItem }) {
  const theme = useAppTheme();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (work.status !== 'ongoing') return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [work.status]);

  const elapsed = getLiveElapsedSeconds(work, nowMs);
  const isOngoing = work.status === 'ongoing';

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: isOngoing ? theme.accentSoft : theme.bgMuted,
          borderColor: isOngoing ? theme.accentBorder : theme.border,
        },
      ]}
    >
      <Clock size={13} color={isOngoing ? theme.accent : theme.textMuted} />
      <Text
        style={[
          styles.text,
          TABULAR_NUM_STYLE,
          { color: isOngoing ? theme.accentText : theme.textSecondary },
        ]}
      >
        {formatDurationSeconds(elapsed)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
