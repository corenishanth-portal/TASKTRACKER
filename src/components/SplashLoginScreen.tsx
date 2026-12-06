import React, { useState } from 'react';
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
  ArrowRight,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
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

const ROLE_ORDER: Record<UserProfile['role'], number> = {
  admin: 0,
  lead: 1,
  staff: 2,
};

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
  users,
  language,
  onSelectDemoUser,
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

  const sortedUsers = [...users].sort(
    (a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
      Number(Boolean(b.isNextImportantLead)) - Number(Boolean(a.isNextImportantLead)),
  );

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

  return (
    <View style={[styles.screen, { backgroundColor: theme.bgSplash }]}>
      <FireWavesBackdrop intensity="hero" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: layout.isPhone ? 16 : 36, paddingVertical: layout.isPhone ? 16 : 28 },
        ]}
      >
        {/* Top Bar */}
        <View style={[styles.topBar, { maxWidth: 1180 }]}>
          <View style={styles.brandRow}>
            <View style={[styles.brandBadge, { backgroundColor: theme.accent }]}>
              <FlameEmberIcon size={22} />
            </View>
            <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>{t.appName}</Text>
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

        {/* Main Split Layout (Desktop side-by-side, Mobile stacked) */}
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
          {/* Left Hero */}
          <View style={[styles.heroCol, layout.isDesktop && { flex: 1 }]}>
            <Text
              style={[
                styles.heroTitle,
                {
                  color: theme.textPrimary,
                  fontSize: layout.isDesktop ? 56 : layout.isTablet ? 44 : 34,
                  lineHeight: layout.isDesktop ? 62 : layout.isTablet ? 50 : 40,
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
                  fontSize: layout.isDesktop ? 18 : 15,
                  lineHeight: layout.isDesktop ? 27 : 22,
                },
              ]}
            >
              {language === 'ta'
                ? 'குழு பணிகளை ஒதுக்கி, ஒவ்வொரு நிலையையும் நேரடியாகக் கண்காணித்து நேரத்தில் முடிக்கவும்.'
                : 'Assign team work, track live progress step by step, and finish schedules on time.'}
            </Text>

            <View style={styles.ctaRow}>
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
                    width: layout.isPhone ? '100%' : undefined,
                  },
                  Platform.OS === 'web' && ({ cursor: signingIn ? 'wait' : 'pointer' } as ViewStyle),
                ]}
              >
                <GoogleMarkIcon />
                <Text style={styles.googleBtnText}>
                  {signingIn ? 'Connecting...' : t.signInGoogle}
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
                <Text style={[styles.authErrorText, { color: theme.amberText }]}>{authError}</Text>
              </View>
            ) : null}

            {/* Email & Password Sign-In */}
            <View
              style={[
                styles.emailBox,
                {
                  backgroundColor:
                    theme.mode === 'dark' ? 'rgba(15, 23, 42, 0.86)' : 'rgba(255, 255, 255, 0.9)',
                  borderColor: theme.border,
                },
              ]}
            >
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

            {/* Role Hierarchy Policy */}
            <View
              style={[
                styles.policyBox,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Text style={[styles.policyTitle, { color: theme.accentText }]}>
                Role Access Policy
              </Text>
              <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                • Superadmin: corenishanth@gmail.com (adds Admins)
              </Text>
              <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                • Admins: Added by Superadmin (add Leads & Staff)
              </Text>
              <Text style={[styles.policyLine, { color: theme.textSecondary }]}>
                • Leads & Staff: Stored in "user" table by Admins
              </Text>
            </View>
          </View>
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
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  langChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  mainGrid: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 'auto',
  },
  heroCol: {
    width: '100%',
    gap: 14,
  },
  heroTitle: {
    fontFamily: RN_FONTS.display,
    fontWeight: '800',
    letterSpacing: -1,
  },
  heroSubtitle: {
    fontFamily: RN_FONTS.body,
    maxWidth: 460,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 13,
  },
  googleBtnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  orText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '500',
  },
  authErrorBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: 440,
  },
  authErrorText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 18,
  },
  accessCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  accessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  accessTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 17,
    fontWeight: '700',
  },
  memberCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  profileListScroll: {
    maxHeight: 370,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  userNameLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
  },
  starInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  starLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  userMeta: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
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
  emailBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    maxWidth: 440,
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
    paddingVertical: 9,
    fontSize: 13,
  },
  emailSubmitBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  emailSubmitText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  policyBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 3,
    maxWidth: 440,
  },
  policyTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 2,
  },
  policyLine: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
});
