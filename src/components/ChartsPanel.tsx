import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { UserProfile, WorkItem } from '../types/domain';
import { buildStaffPerformanceStats, categorizeWorks } from '../utils/workRules';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';

interface ChartsPanelProps {
  works: WorkItem[];
  users: UserProfile[];
}

export function ChartsPanel({ works, users }: ChartsPanelProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);
  const [hoveredStaff, setHoveredStaff] = useState<string | null>(null);

  const { pending, ongoing, completed } = categorizeWorks(works);
  const totalWorks = Math.max(1, pending.length + ongoing.length + completed.length);

  const statusSegments = [
    { key: 'pending', label: 'Pending', value: pending.length, color: theme.amber },
    { key: 'ongoing', label: 'On-Going', value: ongoing.length, color: theme.accent },
    { key: 'completed', label: 'Completed', value: completed.length, color: theme.success },
  ];

  // SVG Donut math
  const ringRadius = 56;
  const circumference = 2 * Math.PI * ringRadius;
  let runningOffset = 0;
  const activeSegments = statusSegments.filter((s) => s.value > 0);

  const staffPerf = buildStaffPerformanceStats(users, works).slice(0, 6);
  const maxMinutes = Math.max(
    1,
    ...staffPerf.map((s) => Math.max(1, Math.round(s.totalTrackedSeconds / 60))),
  );

  return (
    <View style={[styles.grid, { flexDirection: layout.isDesktop ? 'row' : 'column' }]}>
      {/* Left Donut Card */}
      <View
        style={[
          styles.panelCard,
          DESKTOP_CARD_SHADOW,
          layout.isDesktop && { flex: 5 },
          { backgroundColor: theme.bgSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.panelHeader}>
          <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
            Work Status Breakdown
          </Text>
          <Text style={[styles.panelSubtitle, { color: theme.textMuted }]}>
            Pending vs On-Going vs Completed works
          </Text>
        </View>

        <View style={styles.donutWrap}>
          <View style={styles.donutGraphic}>
            <svg width="152" height="152" viewBox="0 0 152 152" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="76"
                cy="76"
                r={ringRadius}
                fill="transparent"
                stroke={theme.bgMuted}
                strokeWidth="22"
              />
              {activeSegments.map((seg) => {
                const dashLen = (seg.value / totalWorks) * circumference;
                const offset = -runningOffset;
                runningOffset += dashLen;
                const dimmed = hoveredStatus && hoveredStatus !== seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx="76"
                    cy="76"
                    r={ringRadius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={hoveredStatus === seg.key ? '25' : '22'}
                    strokeOpacity={dimmed ? 0.35 : 1}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={offset}
                  />
                );
              })}
            </svg>
            <View style={styles.donutCenter}>
              <Text style={[styles.donutTotal, TABULAR_NUM_STYLE, { color: theme.textPrimary }]}>
                {works.length}
              </Text>
              <Text style={[styles.donutTotalLabel, { color: theme.textMuted }]}>Total</Text>
            </View>
          </View>

          <View style={styles.legendRow}>
            {statusSegments.map((item) => (
              <Pressable
                key={item.key}
                onHoverIn={() => setHoveredStatus(item.key)}
                onHoverOut={() => setHoveredStatus(null)}
                style={[
                  styles.legendItem,
                  {
                    backgroundColor: hoveredStatus === item.key ? theme.bgMuted : 'transparent',
                  },
                ]}
              >
                <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                  {item.label}:{' '}
                  <Text style={[TABULAR_NUM_STYLE, { color: theme.textPrimary, fontWeight: '700' }]}>
                    {item.value}
                  </Text>
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* Right Team Workload Card */}
      <View
        style={[
          styles.panelCard,
          DESKTOP_CARD_SHADOW,
          layout.isDesktop && { flex: 7 },
          { backgroundColor: theme.bgSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.panelHeader}>
          <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
            Team Work Load &amp; Tracked Time (Minutes)
          </Text>
          <Text style={[styles.panelSubtitle, { color: theme.textMuted }]}>
            Active &amp; completed works tracked per Lead / Staff member
          </Text>
        </View>

        {staffPerf.length === 0 ? (
          <View
            style={[
              styles.emptyChartBox,
              { borderColor: theme.border, backgroundColor: theme.bgMuted },
            ]}
          >
            <Text style={[styles.emptyChartTitle, { color: theme.textPrimary }]}>
              No staff metrics yet
            </Text>
            <Text style={[styles.emptyChartDesc, { color: theme.textMuted }]}>
              Create your staff members and schedule a work to inspect live tracked durations and completions here.
            </Text>
          </View>
        ) : (
          <View style={styles.barsList}>
            {staffPerf.map((row) => {
              const minutes = Math.round(row.totalTrackedSeconds / 60);
              const pct = Math.max(minutes > 0 ? 8 : 0, Math.round((minutes / maxMinutes) * 100));
              const isHovered = hoveredStaff === row.uid;
              return (
                <Pressable
                  key={row.uid}
                  onHoverIn={() => setHoveredStaff(row.uid)}
                  onHoverOut={() => setHoveredStaff(null)}
                  style={[
                    styles.barRowCard,
                    {
                      backgroundColor: isHovered ? theme.bgMuted : 'transparent',
                      borderColor: isHovered ? theme.border : 'transparent',
                    },
                    Platform.OS === 'web' && ({ cursor: 'default' } as ViewStyle),
                  ]}
                >
                  <View style={styles.barHeader}>
                    <Text numberOfLines={1} style={[styles.staffLabel, { color: theme.textPrimary }]}>
                      {row.name}
                    </Text>
                    <Text style={[styles.staffStats, TABULAR_NUM_STYLE, { color: theme.textSecondary }]}>
                      {minutes}m · {row.ongoingCount} live · {row.completedCount} done
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: theme.bgMuted }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: theme.accent,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 14,
    width: '100%',
  },
  panelCard: {
    minWidth: 0,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  panelHeader: {
    gap: 2,
  },
  panelTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 15,
    fontWeight: '700',
  },
  panelSubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  donutWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  donutGraphic: {
    width: 152,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutTotal: {
    fontSize: 22,
    fontWeight: '800',
  },
  donutTotalLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  emptyChartBox: {
    height: 210,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 4,
  },
  emptyChartTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyChartDesc: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 18,
  },
  barsList: {
    gap: 8,
  },
  barRowCard: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 5,
  },
  barHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  staffLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
    minWidth: 0,
  },
  staffStats: {
    fontSize: 11,
    fontWeight: '600',
  },
  barTrack: {
    height: 10,
    borderRadius: 6,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 6,
  },
});
