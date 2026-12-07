import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, Lock } from 'lucide-react-native';
import { TRANSLATIONS } from '../config/i18n';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import { formatUserFriendlyError } from '../utils/apiResilience';
import { AppButton, AppCard } from '../components/UIPrimitives';

export function SplashAuthScreen() {
  const theme = useAppTheme();
  const language = useTaskTrackStore((s) => s.language);
  const toggleLanguage = useTaskTrackStore((s) => s.toggleLanguage);
  const handleEmailSignIn = useTaskTrackStore((s) => s.handleEmailSignIn);
  const handleGoogleSignIn = useTaskTrackStore((s) => s.handleGoogleSignIn);

  const t = TRANSLATIONS[language];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.07,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const onEmailSubmit = async () => {
    setNotice(null);
    if (!email.trim() || !password) {
      setNotice('Please enter your registered email and password.');
      return;
    }
    setLoading(true);
    try {
      await handleEmailSignIn(email, password);
    } catch (err) {
      setNotice(formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    setNotice(null);
    setLoading(true);
    try {
      await handleGoogleSignIn();
    } catch (err) {
      setNotice(formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgSplash }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <Animated.View
                style={[
                  styles.logoBox,
                  {
                    backgroundColor: '#0F172A',
                    overflow: 'hidden',
                    transform: [{ scale: pulseAnim }],
                  },
                ]}
              >
                <Image
                  source={require('../../assets/icon.png')}
                  style={{ width: 38, height: 38, borderRadius: 10 }}
                />
              </Animated.View>
              <Text style={[styles.brandName, { color: theme.textPrimary }]}>
                {t.appName}
              </Text>
            </View>
            <Pressable
              onPress={toggleLanguage}
              style={[
                styles.langBtn,
                { backgroundColor: theme.bgSurface, borderColor: theme.border },
              ]}
            >
              <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 13 }}>
                {language === 'en' ? 'தமிழ்' : 'EN'}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
            {t.appName}
          </Text>
          <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
            {t.tagline}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
            <AppCard style={{ flex: 1, gap: 4 }}>
              <Clock size={16} color={theme.accent} />
              <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 12 }}>
                Live Timers
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                Real-time step progress
              </Text>
            </AppCard>
            <AppCard style={{ flex: 1, gap: 4 }}>
              <Lock size={16} color={theme.teal} />
              <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 12 }}>
                Permanent Login
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                Admin-approved logout
              </Text>
            </AppCard>
          </View>

          <AppCard style={styles.authCard}>
            <Text style={{ color: theme.textPrimary, fontSize: 16, fontWeight: '800' }}>
              Authorized Sign-In
            </Text>
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: theme.accentSoft,
                  borderColor: theme.accentBorder,
                },
              ]}
            >
              <Text style={{ color: theme.accentText, fontSize: 12, fontWeight: '700' }}>
                Role Access Policy
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 11, marginTop: 2 }}>
                • Superadmin: corenishanth@gmail.com (adds Admins){'\n'}
                • Admins: Added by Superadmin (add Leads & Staff){'\n'}
                • Staff &amp; Leads: Added by Admins for workspace access
              </Text>
            </View>

            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Registered Email address"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgCanvas,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />

            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgCanvas,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />

            <AppButton
              title="Sign In with Email"
              onPress={onEmailSubmit}
              loading={loading}
              size="lg"
            />

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.textMuted }]}>OR</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>

            <AppButton
              title={t.signInGoogle}
              variant="secondary"
              onPress={onGoogle}
              loading={loading}
              size="lg"
            />

            {notice ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: theme.amberSoft,
                    borderColor: theme.amberBorder,
                  },
                ]}
              >
                <Text style={{ color: theme.amberText, fontSize: 12, fontWeight: '600' }}>
                  {notice}
                </Text>
              </View>
            ) : null}
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 20, fontWeight: '800' },
  langBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroTitle: { fontSize: 32, fontWeight: '800', marginBottom: 6 },
  heroSub: { fontSize: 15, lineHeight: 22, marginBottom: 20 },
  authCard: { gap: 12, marginBottom: 16 },
  modeTabs: { flexDirection: 'row', gap: 8 },
  modeTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 11, fontWeight: '700' },
  noticeBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  demoCard: { gap: 10 },
  demoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  demoTitle: { fontSize: 15, fontWeight: '700' },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  userNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  userName: { fontSize: 14, fontWeight: '700' },
});
