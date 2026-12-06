import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import confetti from 'canvas-confetti';
import { Bell, Check } from 'lucide-react';
import { useReducedMotionRN } from '../hooks/useReducedMotionRN';
import { RN_FONTS, TABULAR_NUM_STYLE, useAppTheme } from '../theme/rnTheme';
import { RNButton } from './RNPrimitives';

export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  style,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  style?: StyleProp<TextStyle>;
}) {
  const prefersReduced = useReducedMotionRN();
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (prefersReduced || Platform.OS !== 'web' || typeof requestAnimationFrame === 'undefined') {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = currentRef.current;
    const delta = value - startVal;
    if (delta === 0) {
      setDisplay(value);
      return;
    }

    const duration = 500;
    const startTs = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + delta * eased);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, prefersReduced]);

  return (
    <Text style={[TABULAR_NUM_STYLE, style]}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </Text>
  );
}

export function ProgressRing({
  percentage,
  size = 64,
  strokeWidth = 6,
  status = 'normal',
  label,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  status?: 'normal' | 'warning' | 'over';
  label?: string;
}) {
  const theme = useAppTheme();
  const clamped = Math.min(100, Math.max(0, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    status === 'over'
      ? theme.danger
      : status === 'warning'
        ? theme.amber
        : theme.teal;

  return (
    <View style={[styles.ringContainer, { width: size, height: size }]}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={theme.border}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <Text style={[styles.ringLabel, TABULAR_NUM_STYLE, { color: theme.textPrimary }]}>
        {label ?? `${percentage}%`}
      </Text>
    </View>
  );
}

export function triggerCompletionConfetti() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    void confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.65 },
      colors: ['#F97316', '#EF4444', '#F59E0B', '#FBBF24', '#16A34A'],
    });
  } catch {
    // Ignore environments without canvas
  }
}

export function AnimatedCheckmark({ size = 44 }: { size?: number }) {
  const theme = useAppTheme();
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: 1,
      tension: 120,
      friction: 8,
      useNativeDriver: false,
    }).start();
  }, [scale]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: theme.successSoft,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: scale as unknown as number }],
      }}
    >
      <Check size={size * 0.5} color={theme.successText} strokeWidth={2.8} />
    </Animated.View>
  );
}

export function BellRingButton({
  unreadCount,
  ringTrigger,
  onClick,
  ariaLabel,
}: {
  unreadCount: number;
  ringTrigger: number;
  onClick: () => void;
  ariaLabel: string;
}) {
  const theme = useAppTheme();
  const prefersReduced = useReducedMotionRN();
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (prefersReduced || ringTrigger === 0) return;
    Animated.sequence([
      Animated.timing(shake, { toValue: -1, duration: 80, useNativeDriver: false }),
      Animated.timing(shake, { toValue: 1, duration: 100, useNativeDriver: false }),
      Animated.timing(shake, { toValue: -0.6, duration: 80, useNativeDriver: false }),
      Animated.timing(shake, { toValue: 0, duration: 80, useNativeDriver: false }),
    ]).start();
  }, [prefersReduced, ringTrigger, shake]);

  const rotate = shake.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-16deg', '16deg'],
  });

  return (
    <Pressable
      onPress={onClick}
      accessibilityRole="button"
      accessibilityLabel={ariaLabel}
      style={({ hovered, pressed }) => [
        styles.bellButton,
        {
          backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
          borderColor: theme.border,
          transform: pressed ? [{ scale: 0.94 }] : undefined,
        },
        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
      ]}
    >
      <Animated.View style={{ transform: [{ rotate: rotate as unknown as string }] }}>
        <Bell size={17} color={theme.textPrimary} />
      </Animated.View>
      {unreadCount > 0 && (
        <View style={[styles.bellBadge, { backgroundColor: theme.danger }]}>
          <Text style={[styles.bellBadgeText, TABULAR_NUM_STYLE]}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function EmptyStateIllustration({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useAppTheme();
  const prefersReduced = useReducedMotionRN();
  const floatY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (prefersReduced) {
      floatY.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -5,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [floatY, prefersReduced]);

  return (
    <View
      style={[
        styles.emptyCard,
        {
          borderColor: theme.border,
          backgroundColor: theme.bgSurface,
        },
      ]}
    >
      <Animated.View
        style={{
          marginBottom: 14,
          transform: prefersReduced ? undefined : [{ translateY: floatY as unknown as number }],
        }}
      >
        <svg width="72" height="72" viewBox="0 0 80 80" fill="none">
          <rect
            x="14"
            y="16"
            width="52"
            height="48"
            rx="12"
            stroke={theme.teal}
            strokeWidth="2.2"
            strokeOpacity="0.35"
          />
          <path d="M26 36h28M26 46h18" stroke={theme.teal} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="56" cy="50" r="9" fill={theme.teal} fillOpacity="0.16" />
          <path
            d="M52.5 50l2.5 2.5 4.5-4.5"
            stroke={theme.teal}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Animated.View>
      <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
      {actionLabel && onAction ? (
        <RNButton theme={theme} variant="primary" label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

export function AnimatedSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  const theme = useAppTheme();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="switch"
      accessibilityLabel={ariaLabel}
      accessibilityState={{ checked }}
      style={({ pressed }) => [
        styles.switchTrack,
        {
          backgroundColor: checked ? theme.accent : theme.bgMuted,
          borderColor: checked ? theme.accent : theme.border,
          justifyContent: checked ? 'flex-end' : 'flex-start',
          opacity: pressed ? 0.9 : 1,
        },
        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
      ]}
    >
      <View style={styles.switchThumb}>
        {checked ? <Check size={12} color={theme.accent} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

export function TactileOptionButton({
  selected,
  onClick,
  children,
  style,
  ariaLabel,
  ariaPressed,
}: {
  selected?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  ariaLabel?: string;
  ariaPressed?: boolean;
}) {
  return (
    <Pressable
      onPress={onClick}
      accessibilityRole="button"
      accessibilityLabel={ariaLabel}
      accessibilityState={{ selected: Boolean(ariaPressed ?? selected) }}
      style={({ pressed }) => [
        pressed ? { transform: [{ scale: 0.96 }], opacity: 0.92 } : undefined,
        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ringContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '700',
  },
  bellButton: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 38,
    paddingHorizontal: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  emptyTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 340,
    marginBottom: 16,
    lineHeight: 19,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
