import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  AlarmClock,
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { NotificationItem, NotificationSettings } from '../types/domain';
import { requestBrowserPushPermission } from '../services/notifications';
import { AnimatedSwitch } from './MotionPrimitives';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton } from './RNPrimitives';

interface NotificationCenterDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  settings: NotificationSettings;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAllNotifications: () => void;
  onUpdateSettings: (patch: Partial<NotificationSettings>) => void;
  onTriggerAutoStepCheck: () => number;
  onOpenWork: (workId: string) => void;
}

export function NotificationCenterDrawer({
  open,
  notifications,
  settings,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onClearAllNotifications,
  onUpdateSettings,
  onTriggerAutoStepCheck,
  onOpenWork,
}: NotificationCenterDrawerProps) {
  const theme = useAppTheme();
  const [pushStatus, setPushStatus] = useState<string>('');
  const [checkFeedback, setCheckFeedback] = useState<string>('');

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleEnableBrowserPush = async () => {
    const perm = await requestBrowserPushPermission();
    setPushStatus(
      perm === 'granted'
        ? 'Push & vibration alerts enabled.'
        : `Permission status: ${perm}`,
    );
  };

  const handleManualStepCheck = () => {
    const count = onTriggerAutoStepCheck();
    setCheckFeedback(
      count > 0
        ? `Sent ${count} automatic reminder / end-time check(s).`
        : 'All active work schedules are within their timer & reminder windows.',
    );
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          accessibilityRole="dialog"
          accessibilityLabel="Automatic Notifications and Vibration Center"
          style={[
            styles.drawerSheet,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderLeftColor: theme.border },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.rowCenter}>
                <Bell size={16} color={theme.accent} />
                <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                  Schedule &amp; Vibration Alerts
                </Text>
              </View>
              <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                Delete individual alerts, clear feed, or toggle live vibration alarms
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
              style={[styles.closeBtn, { borderColor: theme.border }]}
            >
              <X size={16} color={theme.textPrimary} />
            </Pressable>
          </View>

          <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.bodyContent}>
            {/* Controls Card */}
            <View
              style={[
                styles.controlsCard,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: theme.textPrimary }]}>
                  Auto &amp; Post-End Reminders
                </Text>
                <AnimatedSwitch
                  checked={settings.autoRemindersEnabled}
                  ariaLabel="Toggle auto and post-end reminders"
                  onChange={(next) => onUpdateSettings({ autoRemindersEnabled: next })}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: theme.textPrimary }]}>
                  Strong Vibration Alerts
                </Text>
                <AnimatedSwitch
                  checked={settings.strongVibrationEnabled}
                  ariaLabel="Toggle strong vibration alerts"
                  onChange={(next) => onUpdateSettings({ strongVibrationEnabled: next })}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: theme.textPrimary }]}>
                  Single End-Time Alarm
                </Text>
                <AnimatedSwitch
                  checked={settings.endTimeAlarmEnabled}
                  ariaLabel="Toggle single end-time alarm"
                  onChange={(next) => onUpdateSettings({ endTimeAlarmEnabled: next })}
                />
              </View>

              <View style={styles.actionsRow}>
                <RNButton
                  theme={theme}
                  variant="primary"
                  compact
                  label="Run Schedule Check"
                  icon={<Sparkles size={13} color="#FFFFFF" />}
                  onPress={handleManualStepCheck}
                />
                <RNButton
                  theme={theme}
                  variant="secondary"
                  compact
                  label="Enable Push"
                  icon={<Bell size={13} color={theme.textPrimary} />}
                  onPress={() => {
                    void handleEnableBrowserPush();
                  }}
                />
              </View>

              {(checkFeedback || pushStatus) ? (
                <Text style={[styles.feedbackText, { color: theme.accentText }]}>
                  {checkFeedback || pushStatus}
                </Text>
              ) : null}
            </View>

            {/* Feed Toolbar */}
            <View style={styles.feedToolbar}>
              <Text style={[styles.feedCount, { color: theme.textSecondary }]}>
                Recent Updates ({notifications.length})
              </Text>
              <View style={styles.feedToolbarRight}>
                <Pressable
                  onPress={onMarkAllRead}
                  style={[styles.rowCenter, Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle)]}
                >
                  <CheckCheck size={14} color={theme.accentText} />
                  <Text style={[styles.markAllText, { color: theme.accentText }]}>
                    Mark all read
                  </Text>
                </Pressable>
                {notifications.length > 0 ? (
                  <Pressable
                    onPress={onClearAllNotifications}
                    style={[
                      styles.clearAllBtn,
                      { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                      Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                    ]}
                  >
                    <Trash2 size={13} color={theme.dangerText} />
                    <Text style={[styles.clearAllText, { color: theme.dangerText }]}>
                      Clear all
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Notifications List */}
            {notifications.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No notifications yet.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {notifications.map((n) => {
                  const isProblem = n.type === 'problem_reported';
                  const isAlarm = n.type === 'end_alarm';
                  const isManualBell = n.type === 'manual_reminder';
                  return (
                    <View
                      key={n.id}
                      style={[
                        styles.notifCard,
                        {
                          opacity: n.read ? 0.72 : 1,
                          backgroundColor: n.read
                            ? theme.bgSurface
                            : isProblem || isAlarm
                              ? theme.dangerSoft
                              : theme.accentSoft,
                          borderColor: n.read
                            ? theme.border
                            : isProblem || isAlarm
                              ? theme.dangerBorder
                              : theme.accentBorder,
                        },
                      ]}
                    >
                      <View style={styles.notifTopRow}>
                        <Pressable
                          onPress={() => {
                            onMarkRead(n.id);
                            if (n.workId) {
                              onOpenWork(n.workId);
                              onClose();
                            }
                          }}
                          style={styles.notifTitleArea}
                        >
                          {isProblem ? (
                            <AlertTriangle size={14} color={theme.dangerText} />
                          ) : isAlarm ? (
                            <AlarmClock size={14} color={theme.dangerText} />
                          ) : isManualBell ? (
                            <BellRing size={14} color={theme.accentText} />
                          ) : (
                            <Clock size={14} color={theme.accentText} />
                          )}
                          <Text numberOfLines={1} style={[styles.notifTitle, { color: theme.textPrimary }]}>
                            {n.title}
                          </Text>
                        </Pressable>

                        <View style={styles.notifRightActions}>
                          {!n.read ? (
                            <View style={[styles.unreadDot, { backgroundColor: theme.accent }]} />
                          ) : null}
                          <Pressable
                            onPress={() => onDeleteNotification(n.id)}
                            accessibilityRole="button"
                            accessibilityLabel="Delete notification"
                            style={[styles.deleteItemBtn, { backgroundColor: theme.dangerSoft }]}
                          >
                            <Trash2 size={12} color={theme.dangerText} />
                            <Text style={[styles.deleteItemText, { color: theme.dangerText }]}>
                              Delete
                            </Text>
                          </Pressable>
                        </View>
                      </View>

                      <Text style={[styles.notifBody, { color: theme.textSecondary }]}>
                        {n.body}
                      </Text>
                      <Text style={[styles.notifTime, TABULAR_NUM_STYLE, { color: theme.textMuted }]}>
                        {new Date(n.createdAt).toLocaleString()}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  drawerSheet: {
    width: '100%',
    maxWidth: 440,
    height: '100%',
    borderLeftWidth: 1,
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: 18,
    gap: 16,
  },
  controlsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  switchLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  feedbackText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  feedToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedCount: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  feedToolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markAllText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  clearAllText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  emptyText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 28,
  },
  notifCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 13,
    gap: 6,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitleArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  notifRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  deleteItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
  },
  deleteItemText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  notifBody: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  notifTime: {
    fontSize: 10,
  },
});
