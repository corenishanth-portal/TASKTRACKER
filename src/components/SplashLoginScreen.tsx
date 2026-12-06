import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import {
  Bell,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppLanguage, UserProfile } from '../types/domain';
import { TRANSLATIONS } from '../config/i18n';
import { FireWavesBackdrop, FlameEmberIcon } from './FireMotion';
import { formatUserFriendlyError } from '../utils/apiResilience';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  PRIORITY_GLOW_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';

interface SplashLoginScreenProps {
  users: UserProfile[];
  language: AppLanguage;
  onSelectDemoUser: (uid: string) => void;
  onGoogleSignIn: () => Promise<UserProfile>;
  onEmailSignIn: (email: string, password: string) => Promise<UserProfile>;
  onToggleLanguage: () => void;
}

function GoogleMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#FFFFFF"
        d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.09v2.57h3.3c1.93-1.78 3.04-4.4 3.04-7.52Z"
      />
      <path
        fill="#FEF3C7"
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.57c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.65A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FDE68A"
        d="M6.28 13.73A6.01 6.01 0 0 1 5.96 12c0-.6.11-1.18.32-1.73V7.62H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.38l3.21-2.65Z"
      />
      <path
        fill="#FFFFFF"
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2A10 10 0 0 0 2.87 7.62l3.41 2.65C7.09 7.86 9.34 6.06 12 6.06Z"
      />
    </svg>
  );
}

export function SplashLoginScreen({
  language,
  onGoogleSignIn,
  onEmailSignIn,
  onToggleLanguage,
}: SplashLoginScreenProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const t = TRANSLATIONS[language];

  const handleGoogleClick = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setAuthError(formatUserFriendlyError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSubmit = async () => {
    setAuthError(null);
    if (!emailInput.trim() || !passwordInput) {
      setAuthError('Enter your registered email and password.');
      return;
    }
    setSigningIn(true);
    try {
      await onEmailSignIn(emailInput, passwordInput);
    } catch (err) {
      setAuthError(formatUserFriendlyError(err));
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bgSplash }]}>
      <FireWavesBackdrop intensity="hero" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: layout.isPhone ? 16 : 36,
            paddingVertical: layout.isPhone ? 16 : 28,
          },
        ]}
      >
        {/* Top Bar */}
        <View style={[styles.topBar, { maxWidth: 1180 }]}>
          <View style={styles.brandRow}>
            <View style={[styles.brandBadge, { backgroundColor: theme.accent }]}>
              <FlameEmberIcon size={22} />
            </View>
            <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>
              {t.appName}
            </Text>
          </View>

          <Pressable
            onPress={onToggleLanguage}
            accessibilityRole="button"
            accessibilityLabel="Switch language"
            style={({ hovered }) => [
              styles.langChip,
              {
                backgroundColor: hovered ? theme.accentSoft : theme.bgSurface,
                borderColor: theme.accentBorder,
              },
              Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
            ]}
          >
            <Text style={[styles.langText, { color: theme.textPrimary }]}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </Text>
          </Pressable>
        </View>

        {/* Balanced 2-Column Layout */}
        <View
          style={[
            styles.mainGrid,
            {
              maxWidth: 1180,
              flexDirection: layout.isDesktop ? 'row' : 'column',
              gap: layout.isDesktop ? 44 : 24,
            },
          ]}
        >
          {/* Left Animated Hero & Live Feature Showcase */}
          <View style={[styles.heroCol, layout.isDesktop && { flex: 1.1 }]}>
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
            >
              <View
                style={[
                  styles.heroKickerPill,
                  {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accentBorder,
                  },
                ]}
              >
                <Sparkles size={13} color={theme.accent} />
                <Text style={[styles.heroKickerText, { color: theme.accentText }]}>
                  Live Team Operations · Permanent Device Session
                </Text>
              </View>

              <Text
                style={[
                  styles.heroTitle,
                  {
                    color: theme.textPrimary,
                    fontSize: layout.isDesktop ? 54 : layout.isTablet ? 42 : 34,
                    lineHeight: layout.isDesktop ? 60 : layout.isTablet ? 48 : 40,
                  },
                ]}
              >
                {t.appName}
              </Text>
              <Text
                style={[
                  styles.heroSubtitle,
                  {
                    color: theme.textSecondary,
                    fontSize: layout.isDesktop ? 17 : 15,
                    lineHeight: layout.isDesktop ? 26 : 22,
                  },
                ]}
              >
                {language === 'ta'
                  ? 'குழு பணிகளை ஒதுக்கி, ஒவ்வொரு நிலையையும் நேரடியாகக் கண்காணித்து நேரத்தில் முடிக்கவும்.'
                  : 'Assign team work, track live step progress with real-time timers, and keep device sessions securely controlled by Admins.'}
              </Text>
            </motion.div>

            {/* Animated Floating Showcase Cards */}
            <View style={styles.showcaseGrid}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: [0, -5, 0] }}
                transition={{
                  opacity: { duration: 0.55, delay: 0.1 },
                  y: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' },
                }}
              >
                <View
                  style={[
                    styles.showcaseCard,
                    PRIORITY_GLOW_SHADOW,
                    {
                      backgroundColor:
                        theme.mode === 'dark'
                          ? 'rgba(15, 23, 42, 0.9)'
                          : 'rgba(255, 255, 255, 0.94)',
                      borderColor: theme.accentBorder,
                    },
                  ]}
                >
                  <View style={styles.showcaseTop}>
                    <View style={styles.showcaseIconRow}>
                      <Clock size={16} color={theme.accent} />
                      <Text style={[styles.showcaseTitle, { color: theme.textPrimary }]}>
                        Live Work Timer &amp; Steps
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.timerBadge,
                        TABULAR_NUM_STYLE,
                        { color: theme.accentText, backgroundColor: theme.accentSoft },
                      ]}
                    >
                      01h 24m 18s
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: theme.bgMuted }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: '75%', backgroundColor: theme.accent },
                      ]}
                    />
                  </View>
                  <Text style={[styles.showcaseSub, { color: theme.textSecondary }]}>
                    3 / 4 steps verified · Gentle auto reminders &amp; end-time alarm active
                  </Text>
                </View>
              </motion.div>

              <View style={styles.showcaseTwoCol}>
                <motion.div
                  style={{ flex: 1 }}
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.2 }}
                >
                  <View
                    style={[
                      styles.showcaseMiniCard,
                      DESKTOP_CARD_SHADOW,
                      {
                        backgroundColor:
                          theme.mode === 'dark'
                            ? 'rgba(15, 23, 42, 0.88)'
                            : 'rgba(255, 255, 255, 0.92)',
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Lock size={16} color={theme.teal} />
                    <Text style={[styles.miniTitle, { color: theme.textPrimary }]}>
                      Permanent Login Lock
                    </Text>
                    <Text style={[styles.miniBody, { color: theme.textMuted }]}>
                      Staff, Leads &amp; Admins stay signed in; Admin approves device logout.
                    </Text>
                  </View>
                </motion.div>

                <motion.div
                  style={{ flex: 1 }}
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.3 }}
                >
                  <View
                    style={[
                      styles.showcaseMiniCard,
                      DESKTOP_CARD_SHADOW,
                      {
                        backgroundColor:
                          theme.mode === 'dark'
                            ? 'rgba(15, 23, 42, 0.88)'
                            : 'rgba(255, 255, 255, 0.92)',
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Bell size={16} color={theme.amber} />
                    <Text style={[styles.miniTitle, { color: theme.textPrimary }]}>
                      Instant Team Alerts
                    </Text>
                    <Text style={[styles.miniBody, { color: theme.textMuted }]}>
                      Real-time step nudges, photo proofs &amp; problem escalation.
                    </Text>
                  </View>
                </motion.div>
              </View>
            </View>
          </View>

          {/* Right Arranged Login Module */}
          <motion.div
            style={{ width: layout.isDesktop ? 440 : '100%', maxWidth: 480 }}
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.12 }}
          >
            <View
              style={[
                styles.loginModuleCard,
                DESKTOP_CARD_SHADOW,
                {
                  backgroundColor:
                    theme.mode === 'dark'
                      ? 'rgba(15, 23, 42, 0.94)'
                      : 'rgba(255, 255, 255, 0.96)',
                  borderColor: theme.accentBorder,
                },
              ]}
            >
              <View style={styles.loginModuleHeader}>
                <View style={[styles.loginModuleIcon, { backgroundColor: theme.accentSoft }]}>
                  <ShieldCheck size={20} color={theme.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.loginModuleTitle, { color: theme.textPrimary }]}>
                    Authorized Sign-In
                  </Text>
                  <Text style={[styles.loginModuleSub, { color: theme.textMuted }]}>
                    Sign in with your approved workspace account
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleGoogleClick}
                disabled={signingIn}
                accessibilityRole="button"
                accessibilityLabel={t.signInGoogle}
                style={({ hovered, pressed }) => [
                  styles.googleBtn,
                  {
                    backgroundColor: hovered ? theme.accentHover : theme.accent,
                    opacity: signingIn ? 0.6 : pressed ? 0.92 : 1,
                  },
                  Platform.OS === 'web' && ({ cursor: signingIn ? 'wait' : 'pointer' } as ViewStyle),
                ]}
              >
                <GoogleMarkIcon />
                <Text style={styles.googleBtnText}>
                  {signingIn ? 'Connecting...' : t.signInGoogle}
                </Text>
              </Pressable>

              <View style={styles.orDivider}>
                <View style={[styles.orLine, { backgroundColor: theme.border }]} />
                <Text style={[styles.orLabel, { color: theme.textMuted }]}>OR</Text>
                <View style={[styles.orLine, { backgroundColor: theme.border }]} />
              </View>

              <View style={styles.emailSection}>
                <Text style={[styles.emailBoxTitle, { color: theme.textPrimary }]}>
                  {language === 'ta' ? 'மின்னஞ்சல் உள்நுழைவு' : 'Registered Email Sign-In'}
                </Text>
                <TextInput
                  value={emailInput}
                  onChangeText={setEmailInput}
                  placeholder="name@school.org"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[
                    styles.emailInput,
                    {
                      backgroundColor: theme.bgCanvas,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
                <TextInput
                  value={passwordInput}
                  onChangeText={setPasswordInput}
                  placeholder="Password"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry
                  style={[
                    styles.emailInput,
                    {
                      backgroundColor: theme.bgCanvas,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
                <Pressable
                  onPress={handleEmailSubmit}
                  disabled={signingIn}
                  accessibilityRole="button"
                  style={({ hovered }) => [
                    styles.emailSubmitBtn,
                    {
                      backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgMuted,
                      borderColor: theme.border,
                      opacity: signingIn ? 0.6 : 1,
                    },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                  ]}
                >
                  <Text style={[styles.emailSubmitText, { color: theme.textPrimary }]}>
                    {signingIn ? 'Signing in...' : 'Sign In with Email'}
                  </Text>
                </Pressable>
              </View>

              {authError ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.authErrorBox,
                    { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
                  ]}
                >
                  <Text style={[styles.authErrorText, { color: theme.amberText }]}>
                    {authError}
                  </Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.policyBox,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <View style={styles.policyHeader}>
                  <CheckCircle2 size={14} color={theme.accentText} />
                  <Text style={[styles.policyTitle, { color: theme.accentText }]}>
                    Role Access &amp; Permanent Session Policy
                  </Text>
                </View>
                <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                  • Superadmin: corenishanth@gmail.com (adds Admins)
                </Text>
                <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                  • Admins: Added by Superadmin (add Leads &amp; Staff)
                </Text>
                <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                  • Logout requires Admin / Superadmin permission
                </Text>
              </View>
            </View>
          </motion.div>
        </View>

        {/* Footer */}
        <View style={[styles.footer, { maxWidth: 1180 }]}>
          <Text style={styles.footerText}>{t.appName}</Text>
          <Text style={styles.footerText}>Work &amp; Step Tracking · Desktop &amp; Mobile</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    minHeight: Platform.OS === 'web' ? ('100%' as unknown as number) : undefined,
    position: 'relative',
  },
  scroll: {
    flex: 1,
    zIndex: 10,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 28,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 21,
    fontWeight: '800',
  },
  langChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  langText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  mainGrid: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroCol: {
    gap: 16,
    width: '100%',
  },
  heroKickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  heroKickerText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    fontFamily: RN_FONTS.display,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontFamily: RN_FONTS.body,
    maxWidth: 520,
  },
  showcaseGrid: {
    gap: 12,
    marginTop: 8,
    maxWidth: 540,
  },
  showcaseCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  showcaseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  showcaseIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  showcaseTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
  },
  timerBadge: {
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  showcaseSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  showcaseTwoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  showcaseMiniCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 5,
  },
  miniTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  miniBody: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  loginModuleCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 22,
    gap: 14,
    width: '100%',
  },
  loginModuleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loginModuleIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginModuleTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 18,
    fontWeight: '800',
  },
  loginModuleSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
  },
  googleBtnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  orDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orLine: {
    flex: 1,
    height: 1,
  },
  orLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  emailSection: {
    gap: 9,
  },
  emailBoxTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  emailInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  emailSubmitBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  emailSubmitText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  authErrorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
  },
  authErrorText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  policyBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  policyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  policyTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
  },
  policyLine: {
    fontFamily: RN_FONTS.body,
    fontSize: 11.5,
    lineHeight: 17,
  },
  footer: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
  },
  footerText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
