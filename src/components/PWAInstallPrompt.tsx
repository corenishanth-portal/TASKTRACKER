import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { DESKTOP_CARD_SHADOW, RN_FONTS, useAppTheme } from '../theme/rnTheme';
import { RNButton } from './RNPrimitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function PWAInstallPrompt() {
  const theme = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const isIos = detectIos();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (isStandaloneMode()) return;

    // Show install pop-up on every refresh/load when not yet installed
    const timer = setTimeout(() => {
      setVisible(true);
    }, 600);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (Platform.OS !== 'web' || !visible) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setVisible(false);
        }
        setDeferredPrompt(null);
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowManualSteps((prev) => !prev);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => setVisible(false)}
    >
      <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
        <View
          accessibilityRole="dialog"
          accessibilityLabel="Install TaskTrack App"
          style={[
            styles.dialog,
            DESKTOP_CARD_SHADOW,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.accent }]}>
                <Smartphone size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  Install TaskTrack App
                </Text>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Install on Android, iPhone, or Desktop
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => setVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Close install prompt"
              style={styles.closeBtn}
            >
              <X size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
            Install TaskTrack directly onto your home screen for full-screen access, instant launch, and live notifications.
          </Text>

          {isIos ? (
            <View
              style={[
                styles.stepsBox,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <View style={styles.stepTitleRow}>
                <Share2 size={14} color={theme.accentText} />
                <Text style={[styles.stepsTitle, { color: theme.accentText }]}>
                  iPhone / iPad Safari Steps
                </Text>
              </View>
              <Text style={[styles.stepLine, { color: theme.textSecondary }]}>
                1. Tap the Share button (□↑) at the bottom of Safari.
              </Text>
              <Text style={[styles.stepLine, { color: theme.textSecondary }]}>
                2. Scroll down and tap &quot;Add to Home Screen&quot;.
              </Text>
              <Text style={[styles.stepLine, { color: theme.textSecondary }]}>
                3. Tap &quot;Add&quot; in the top-right corner.
              </Text>
            </View>
          ) : showManualSteps || !deferredPrompt ? (
            <View
              style={[
                styles.stepsBox,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Text style={[styles.stepsTitle, { color: theme.accentText }]}>
                How to Install on Android / Desktop
              </Text>
              <Text style={[styles.stepLine, { color: theme.textSecondary }]}>
                • Android Chrome: Tap Menu (⋮) → &quot;Install app&quot; or &quot;Add to Home screen&quot;.
              </Text>
              <Text style={[styles.stepLine, { color: theme.textSecondary }]}>
                • Desktop Chrome / Edge: Click the Install icon in the right side of the address bar.
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <RNButton
              theme={theme}
              variant="secondary"
              label="Not Now"
              onPress={() => setVisible(false)}
              style={{ flex: 1 }}
            />
            {!isIos ? (
              <RNButton
                theme={theme}
                variant="primary"
                label={
                  installing
                    ? 'Installing...'
                    : deferredPrompt
                      ? 'Install App'
                      : 'Install Steps'
                }
                icon={<Download size={15} color="#FFFFFF" />}
                onPress={() => void handleInstallClick()}
                style={{ flex: 1.4 }}
              />
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: RN_FONTS.display,
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  closeBtn: {
    padding: 4,
  },
  bodyText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  stepsBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  stepsTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
  },
  stepLine: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
});
