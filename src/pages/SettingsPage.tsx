import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AlarmClock,
  Bell,
  CheckCircle2,
  Clock,
  Droplets,
  Globe,
  Layers,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Vibrate,
  XCircle,
} from 'lucide-react';
import {
  AppLanguage,
  DomainPresetKey,
  NotificationSettings,
} from '../types/domain';
import { DOMAIN_PRESETS } from '../config/domains';
import {
  playEndTimeAlarmChime,
  sendTestWebSystemNotification,
  triggerStrongVibration,
} from '../services/notifications';
import { AnimatedSwitch, TactileOptionButton } from '../components/MotionPrimitives';
import { FireWavesBackdrop, FlameEmberIcon } from '../components/FireMotion';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNCard, RNInput } from '../components/RNPrimitives';

interface SettingsPageProps {
  domainPreset: DomainPresetKey;
  onSelectPreset: (preset: DomainPresetKey) => void;
  hoursPerDay: number;
  onSelectHoursPerDay: (hours: number) => void;
  language: AppLanguage;
  onToggleLanguage: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  notificationSettings: NotificationSettings;
  onUpdateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  onResetWorkspace: () => void;
}

const COMPARISON_ROWS: {
  capability: string;
  taskTrack: string;
  genericApps: string;
}[] = [
  {
    capability: 'School Campus Division',
    taskTrack: 'Dedicated Teaching & Non-Teaching staff split + 1-click campus work presets',
    genericApps: 'Generic contact list with no school roles',
  },
  {
    capability: 'Hours to Working Days',
    taskTrack: 'Auto-calculates working days from total hours + configurable 6h / 7h / 8h school day',
    genericApps: 'Manual date guessing only',
  },
  {
    capability: 'End-Time Alarm & Follow-Up',
    taskTrack: '1 exact chime alarm at Fixed End Time + strong vibration gentle reminders every N mins',
    genericApps: 'Static due-date badge or spam alerts',
  },
  {
    capability: 'Inline Work Reminders & Chat',
    taskTrack: 'Team-wide & individual staff reminders + Direct/All messages right inside work cards',
    genericApps: 'Separate chat app required',
  },
  {
    capability: 'Per-Step Incharges & Up-Coming Auto Start',
    taskTrack: 'Assign different incharges per instruction step + auto-stamp Start Time when Up-Coming starts',
    genericApps: 'Flat checklist without per-step owners',
  },
  {
    capability: 'Bilingual & Free Android PWA',
    taskTrack: 'Instant English / தமிழ் (Tamil) switch + zero paid subscriptions + installable Android PWA',
    genericApps: 'Per-seat monthly subscription fees',
  },
];

export function SettingsPage({
  domainPreset,
  onSelectPreset,
  hoursPerDay,
  onSelectHoursPerDay,
  language,
  onToggleLanguage,
  theme: themeMode,
  onToggleTheme,
  notificationSettings,
  onUpdateNotificationSettings,
  onResetWorkspace,
}: SettingsPageProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const [testAlertStatus, setTestAlertStatus] = useState<string | null>(null);
  const [testSystemStatus, setTestSystemStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleTestAlarmAndVibration = () => {
    playEndTimeAlarmChime();
    const vibrated = triggerStrongVibration();
    setTestAlertStatus(
      vibrated
        ? 'Triggered 1 End-Time Chime Alarm + Strong Vibration Pulse!'
        : 'Played 1 End-Time Chime Alarm (vibration triggers on supported mobile hardware).',
    );
  };

  const threeColItemWidth = layout.width >= 640 ? '31.8%' : '100%';
  const twoColItemWidth = layout.width >= 768 ? '48.8%' : '100%';

  return (
    <View style={[styles.page, { maxWidth: 1080 }]}>
      {/* Hero Banner */}
      <View
        style={[
          styles.heroBanner,
          DESKTOP_CARD_SHADOW,
          {
            backgroundColor: theme.mode === 'dark' ? '#7C2D12' : '#EA580C',
            borderColor: theme.accentBorder,
          },
        ]}
      >
        <FireWavesBackdrop intensity="subtle" />
        <View style={styles.heroInner}>
          <View style={{ flex: 1, minWidth: 240, gap: 6 }}>
            <View style={styles.kickerRow}>
              <FlameEmberIcon size={18} />
              <Text style={styles.kickerText}>PROFESSIONAL SCHOOL &amp; CAMPUS CONTROLS</Text>
            </View>
            <Text style={styles.heroTitle}>
              School Workspace Settings, Alarms &amp; App Comparison
            </Text>
            <Text style={styles.heroSubtitle}>
              Configure campus working-day hours, default step presets, tactile haptic &amp; chime tests, Tamil/English mode, and Android PWA setup.
            </Text>
          </View>
          <View style={styles.shiftBadge}>
            <Droplets size={15} color="#FDE68A" />
            <Text style={[styles.shiftBadgeText, TABULAR_NUM_STYLE]}>
              {hoursPerDay}h School Shift Active
            </Text>
          </View>
        </View>
      </View>

      {/* School Working Day Standard */}
      <RNCard theme={theme} style={styles.cardSection}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Clock size={16} color={theme.accent} />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              School Working Day Standard (Auto-Days Calculation)
            </Text>
          </View>
          <Text style={[styles.hoursMeta, TABULAR_NUM_STYLE, { color: theme.accentText }]}>
            1 Working Day = {hoursPerDay} Hours
          </Text>
        </View>

        <View style={styles.gridRow}>
          {[
            { hours: 6, label: '6 Hours / Day', hint: 'Standard School Shift Schedule' },
            { hours: 7, label: '7 Hours / Day', hint: 'Extended Campus & Lab Schedule' },
            { hours: 8, label: '8 Hours / Day', hint: 'Full-Day Maintenance & Utility Shift' },
          ].map((opt) => {
            const active = hoursPerDay === opt.hours;
            return (
              <TactileOptionButton
                key={opt.hours}
                selected={active}
                onClick={() => onSelectHoursPerDay(opt.hours)}
                style={[
                  styles.optionBox,
                  {
                    width: threeColItemWidth as `${number}%`,
                    backgroundColor: active ? theme.accentSoft : theme.bgMuted,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionTitle,
                    TABULAR_NUM_STYLE,
                    { color: active ? theme.accentText : theme.textPrimary },
                  ]}
                >
                  {opt.label}
                </Text>
                <Text style={[styles.optionHint, { color: theme.textMuted }]}>{opt.hint}</Text>
              </TactileOptionButton>
            );
          })}
        </View>
      </RNCard>

      {/* Default Work Preset & Step Blueprint */}
      <RNCard theme={theme} style={styles.cardSection}>
        <View style={styles.cardTitleGroup}>
          <Layers size={16} color={theme.accent} />
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Default Work Preset &amp; Step Blueprint
          </Text>
        </View>

        <View style={styles.gridRow}>
          {Object.values(DOMAIN_PRESETS).map((preset) => {
            const active = domainPreset === preset.key;
            return (
              <TactileOptionButton
                key={preset.key}
                selected={active}
                onClick={() => onSelectPreset(preset.key)}
                style={[
                  styles.optionBox,
                  {
                    width: threeColItemWidth as `${number}%`,
                    backgroundColor: active ? theme.accentSoft : theme.bgMuted,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <View style={styles.presetTopRow}>
                  <Text
                    style={[
                      styles.optionTitle,
                      { color: active ? theme.accentText : theme.textPrimary, flex: 1 },
                    ]}
                  >
                    {language === 'ta' ? preset.labelTa : preset.label}
                  </Text>
                  {active ? <CheckCircle2 size={16} color={theme.accent} /> : null}
                </View>
                <Text style={[styles.optionHint, { color: theme.textMuted }]}>
                  {preset.defaultSteps.length} instruction steps template
                </Text>
              </TactileOptionButton>
            );
          })}
        </View>
      </RNCard>

      {/* Appearance & Language Switch Cards */}
      <View style={styles.gridRow}>
        <TactileOptionButton
          selected={themeMode === 'dark'}
          onClick={onToggleTheme}
          style={[
            styles.toggleCard,
            DESKTOP_CARD_SHADOW,
            {
              width: twoColItemWidth as `${number}%`,
              backgroundColor: theme.bgSurface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.toggleLeft}>
            <View style={[styles.toggleIconBox, { backgroundColor: theme.amberSoft }]}>
              {themeMode === 'dark' ? (
                <Moon size={19} color={theme.accent} />
              ) : (
                <Sun size={19} color={theme.amber} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.toggleTitle, { color: theme.textPrimary }]}>
                Color Theme Mode
              </Text>
              <Text style={[styles.toggleSub, { color: theme.textMuted }]}>
                Active: {themeMode === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
          </View>
          <View style={[styles.switchPillBtn, { borderColor: theme.border }]}>
            <Text style={[styles.switchPillText, { color: theme.textPrimary }]}>
              {themeMode === 'dark' ? 'Light' : 'Dark'}
            </Text>
          </View>
        </TactileOptionButton>

        <TactileOptionButton
          selected={language === 'ta'}
          onClick={onToggleLanguage}
          style={[
            styles.toggleCard,
            DESKTOP_CARD_SHADOW,
            {
              width: twoColItemWidth as `${number}%`,
              backgroundColor: theme.bgSurface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.toggleLeft}>
            <View style={[styles.toggleIconBox, { backgroundColor: theme.accentSoft }]}>
              <Globe size={19} color={theme.accent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.toggleTitle, { color: theme.textPrimary }]}>
                Language / மொழி
              </Text>
              <Text style={[styles.toggleSub, { color: theme.textMuted }]}>
                Active: {language === 'en' ? 'English' : 'தமிழ் (Tamil)'}
              </Text>
            </View>
          </View>
          <View style={[styles.switchPillBtn, { borderColor: theme.border }]}>
            <Text style={[styles.switchPillText, { color: theme.textPrimary }]}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </Text>
          </View>
        </TactileOptionButton>
      </View>

      {/* Working End-Time Alarm & Vibration Controls */}
      <RNCard theme={theme} style={styles.cardSection}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Bell size={16} color={theme.accent} />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Working End-Time Alarm &amp; Strong Vibration Controls
            </Text>
          </View>
          <RNButton
            theme={theme}
            variant="primary"
            compact
            label="Test Alarm & Vibration"
            icon={<Vibrate size={14} color="#FFFFFF" />}
            onPress={handleTestAlarmAndVibration}
          />
        </View>

        {testAlertStatus ? (
          <View
            style={[
              styles.alertNotice,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <AlarmClock size={16} color={theme.accentText} />
            <Text style={[styles.alertNoticeText, { color: theme.accentText }]}>
              {testAlertStatus}
            </Text>
          </View>
        ) : null}

        <View>
          <View style={[styles.switchRow, { borderBottomColor: theme.border }]}>
            <View style={styles.switchCopy}>
              <Text style={[styles.switchHeading, { color: theme.textPrimary }]}>
                Single Fixed End-Time Alarm
              </Text>
              <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                Fires ONE crisp chime alarm when fixed working end time expires
              </Text>
            </View>
            <AnimatedSwitch
              checked={notificationSettings.endTimeAlarmEnabled}
              ariaLabel="Single Fixed End-Time Alarm"
              onChange={(next) => onUpdateNotificationSettings({ endTimeAlarmEnabled: next })}
            />
          </View>

          <View style={[styles.switchRow, { borderBottomColor: theme.border }]}>
            <View style={styles.switchCopy}>
              <Text style={[styles.switchHeading, { color: theme.textPrimary }]}>
                Post-End Automatic Gentle Reminders
              </Text>
              <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                Repeats gentle reminders after end time at Admin-configured minute intervals
              </Text>
            </View>
            <AnimatedSwitch
              checked={notificationSettings.autoRemindersEnabled}
              ariaLabel="Post-End Automatic Gentle Reminders"
              onChange={(next) => onUpdateNotificationSettings({ autoRemindersEnabled: next })}
            />
          </View>

          <View style={[styles.switchRow, { borderBottomColor: theme.border }]}>
            <View style={styles.switchCopy}>
              <Text style={[styles.switchHeading, { color: theme.textPrimary }]}>
                Strong Haptic Vibration Pattern
              </Text>
              <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                Uses strong vibration bursts for gentle reminders &amp; quick staff reminder buttons
              </Text>
            </View>
            <AnimatedSwitch
              checked={notificationSettings.strongVibrationEnabled}
              ariaLabel="Strong Haptic Vibration Pattern"
              onChange={(next) => onUpdateNotificationSettings({ strongVibrationEnabled: next })}
            />
          </View>

          <View style={styles.quietSection}>
            <View style={styles.quietTopRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchHeading, { color: theme.textPrimary }]}>
                  Overnight Quiet Hours
                </Text>
                <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                  Mute non-emergency vibrations outside school campus hours
                </Text>
              </View>
              <AnimatedSwitch
                checked={notificationSettings.quietHoursEnabled}
                ariaLabel="Overnight Quiet Hours"
                onChange={(next) => onUpdateNotificationSettings({ quietHoursEnabled: next })}
              />
            </View>

            {notificationSettings.quietHoursEnabled ? (
              <View style={styles.quietInputsRow}>
                <View style={{ width: 136 }}>
                  <RNInput
                    theme={theme}
                    label="Quiet From"
                    value={notificationSettings.quietStart}
                    onChangeText={(val) => onUpdateNotificationSettings({ quietStart: val })}
                    placeholder="22:00"
                    inputStyle={TABULAR_NUM_STYLE}
                  />
                </View>
                <View style={{ width: 136 }}>
                  <RNInput
                    theme={theme}
                    label="To"
                    value={notificationSettings.quietEnd}
                    onChangeText={(val) => onUpdateNotificationSettings({ quietEnd: val })}
                    placeholder="07:00"
                    inputStyle={TABULAR_NUM_STYLE}
                  />
                </View>
              </View>
            ) : null}
          </View>

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: theme.border,
            }}
          >
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={[styles.switchHeading, { color: theme.textPrimary }]}>
                Test Device System Notification
              </Text>
              <Text
                style={[
                  styles.switchDesc,
                  { color: testSystemStatus ? theme.accentText : theme.textMuted },
                ]}
              >
                {testSystemStatus ||
                  'Send a live test notification to verify lock-screen & system alerts on this installed phone.'}
              </Text>
            </View>
            <RNButton
              theme={theme}
              variant="primary"
              compact
              label="Send Test Notification"
              icon={<Bell size={14} color="#FFFFFF" />}
              onPress={() => {
                onUpdateNotificationSettings({ browserPushEnabled: true });
                void sendTestWebSystemNotification().then((res) =>
                  setTestSystemStatus(res.message),
                );
              }}
            />
          </View>
        </View>
      </RNCard>

      {/* Capability Comparison Matrix */}
      <View
        style={[
          styles.matrixCard,
          DESKTOP_CARD_SHADOW,
          { backgroundColor: theme.bgSurface, borderColor: theme.border },
        ]}
      >
        <View
          style={[
            styles.matrixHeader,
            { backgroundColor: theme.accentSoft, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.cardTitleGroup}>
            <Sparkles size={16} color={theme.accent} />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              TaskTrack School Edition vs Standard Tracker Apps
            </Text>
          </View>
          <View style={styles.cardTitleGroup}>
            <ShieldCheck size={14} color={theme.accentText} />
            <Text style={[styles.advantageLabel, { color: theme.accentText }]}>
              6 Campus Advantages Built-In
            </Text>
          </View>
        </View>

        {layout.width >= 768 ? (
          <View>
            <View
              style={[
                styles.matrixTableHead,
                { backgroundColor: theme.bgMuted, borderBottomColor: theme.border },
              ]}
            >
              <Text style={[styles.th, { flex: 1.1, color: theme.textSecondary }]}>Feature</Text>
              <Text style={[styles.th, { flex: 1.6, color: theme.accentText }]}>
                TaskTrack Campus Pro
              </Text>
              <Text style={[styles.th, { flex: 1.3, color: theme.textSecondary }]}>
                Standard Work / To-Do Apps
              </Text>
            </View>
            {COMPARISON_ROWS.map((row, idx) => (
              <View
                key={row.capability}
                style={[
                  styles.matrixTableRow,
                  idx < COMPARISON_ROWS.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.matrixCap, { flex: 1.1, color: theme.textPrimary }]}>
                  {row.capability}
                </Text>
                <View style={[styles.matrixCellRow, { flex: 1.6 }]}>
                  <CheckCircle2 size={15} color={theme.success} />
                  <Text style={[styles.matrixProText, { color: theme.successText }]}>
                    {row.taskTrack}
                  </Text>
                </View>
                <View style={[styles.matrixCellRow, { flex: 1.3 }]}>
                  <XCircle size={15} color={theme.textMuted} />
                  <Text style={[styles.matrixStdText, { color: theme.textMuted }]}>
                    {row.genericApps}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View>
            {COMPARISON_ROWS.map((row, idx) => (
              <View
                key={row.capability}
                style={[
                  styles.mobileMatrixRow,
                  idx < COMPARISON_ROWS.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.matrixCap, { color: theme.textPrimary }]}>
                  {row.capability}
                </Text>
                <View style={styles.matrixCellRow}>
                  <CheckCircle2 size={15} color={theme.success} />
                  <Text style={[styles.matrixProText, { color: theme.successText }]}>
                    {row.taskTrack}
                  </Text>
                </View>
                <View style={styles.matrixCellRow}>
                  <XCircle size={15} color={theme.textMuted} />
                  <Text style={[styles.matrixStdText, { color: theme.textMuted }]}>
                    {row.genericApps}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Android PWA Install Guide & Safe Reset */}
      <View style={styles.gridRow}>
        <RNCard theme={theme} style={[styles.bottomCard, { width: twoColItemWidth as `${number}%` }]}>
          <View style={styles.cardTitleGroup}>
            <Smartphone size={16} color={theme.accent} />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Install as Android Campus App (PWA)
            </Text>
          </View>
          <Text style={[styles.switchDesc, { color: theme.textMuted, lineHeight: 19 }]}>
            Open TaskTrack in Google Chrome on Android, tap the browser menu (⋮), and choose{' '}
            <Text style={{ fontWeight: '700', color: theme.textPrimary }}>Add to Home screen</Text>{' '}
            or{' '}
            <Text style={{ fontWeight: '700', color: theme.textPrimary }}>Install app</Text>. Runs
            full-screen on faculty &amp; utility phones with haptic reminders.
          </Text>
        </RNCard>

        <RNCard
          theme={theme}
          style={[
            styles.bottomCard,
            { width: twoColItemWidth as `${number}%`, justifyContent: 'space-between' },
          ]}
        >
          <View style={{ gap: 4 }}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Reset Workspace to Superadmin Only
            </Text>
            <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
              Clears added Teaching/Non-Teaching staffs, school works, and logs while keeping Superadmin ready.
            </Text>
          </View>

          <View style={styles.resetActions}>
            {!confirmReset ? (
              <RNButton
                theme={theme}
                variant="secondary"
                compact
                label="Reset Workspace"
                icon={<RotateCcw size={14} color={theme.dangerText} />}
                textStyle={{ color: theme.dangerText }}
                style={{ borderColor: theme.dangerBorder }}
                onPress={() => setConfirmReset(true)}
              />
            ) : (
              <>
                <RNButton
                  theme={theme}
                  variant="danger"
                  compact
                  label="Confirm Clean Reset"
                  onPress={() => {
                    onResetWorkspace();
                    setConfirmReset(false);
                  }}
                />
                <RNButton
                  theme={theme}
                  variant="secondary"
                  compact
                  label="Cancel"
                  onPress={() => setConfirmReset(false)}
                />
              </>
            )}
          </View>
        </RNCard>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 18,
    width: '100%',
  },
  heroBanner: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  heroInner: {
    position: 'relative',
    zIndex: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kickerText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FEF3C7',
  },
  heroTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    color: 'rgba(255, 247, 237, 0.92)',
    maxWidth: 640,
  },
  shiftBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(2, 6, 23, 0.30)',
  },
  shiftBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardSection: {
    gap: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  hoursMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  optionTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  optionHint: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  presetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  toggleCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  toggleIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
  },
  toggleSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  switchPillBtn: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  switchPillText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  alertNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  alertNoticeText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  switchCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  switchHeading: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  switchDesc: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  quietSection: {
    paddingTop: 12,
    gap: 12,
  },
  quietTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  quietInputsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  matrixCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  matrixHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  advantageLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  matrixTableHead: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  th: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  matrixTableRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  matrixCap: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  matrixCellRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  matrixProText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  matrixStdText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  mobileMatrixRow: {
    padding: 16,
    gap: 8,
  },
  bottomCard: {
    gap: 10,
  },
  resetActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
