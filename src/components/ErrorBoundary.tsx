import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { formatUserFriendlyError } from '../utils/apiResilience';
import { DARK_RN_THEME, DESKTOP_CARD_SHADOW, LIGHT_RN_THEME, RN_FONTS } from '../theme/rnTheme';
import { RNButton } from './RNPrimitives';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatUserFriendlyError(error),
    };
  }

  private handleWindowError = (event: ErrorEvent) => {
    const rawMsg = event.message || '';
    if (rawMsg.includes('ResizeObserver loop')) {
      return;
    }
    const source = event.error ?? event.message;
    if (!source) return;
    this.setState({
      hasError: true,
      message: formatUserFriendlyError(source),
    });
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    if (!reason) return;
    event.preventDefault();
    this.setState({
      hasError: true,
      message: formatUserFriendlyError(reason),
    });
  };

  componentDidMount() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('error', this.handleWindowError);
      window.addEventListener('unhandledrejection', this.handleUnhandledRejection);
    }
  }

  componentWillUnmount() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.removeEventListener('error', this.handleWindowError);
      window.removeEventListener('unhandledrejection', this.handleUnhandledRejection);
    }
  }

  private handleResetCacheAndReload = () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('tasktrack_work_tracker_v4');
      }
    } catch {
      // Ignore storage access failures
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.setState({ hasError: false, message: '' });
    }
  };

  render() {
    if (this.state.hasError) {
      const isDark =
        Platform.OS === 'web' &&
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');
      const theme = isDark ? DARK_RN_THEME : LIGHT_RN_THEME;

      return (
        <View
          accessibilityRole="alert"
          style={[styles.screen, { backgroundColor: theme.bgCanvas }]}
        >
          <View
            style={[
              styles.card,
              DESKTOP_CARD_SHADOW,
              { backgroundColor: theme.bgSurface, borderColor: theme.border },
            ]}
          >
            <View style={styles.titleRow}>
              <AlertTriangle size={22} color={theme.amber} />
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Workspace Interrupted
              </Text>
            </View>
            <Text style={[styles.message, { color: theme.textSecondary }]}>
              {this.state.message ||
                'Something unexpected happened. Your workspace can be recovered below.'}
            </Text>
            <View style={styles.actions}>
              <RNButton
                theme={theme}
                variant="primary"
                label="Recover Workspace"
                icon={<RotateCcw size={15} color="#FFFFFF" />}
                onPress={() => this.setState({ hasError: false, message: '' })}
              />
              <RNButton
                theme={theme}
                variant="secondary"
                label="Reload App"
                icon={<RefreshCw size={15} color={theme.textPrimary} />}
                onPress={this.handleResetCacheAndReload}
              />
            </View>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: Platform.OS === 'web' ? ('100%' as unknown as number) : undefined,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: RN_FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  message: {
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
});
