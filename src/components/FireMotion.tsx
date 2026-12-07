import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Animated, Easing, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import confetti from 'canvas-confetti';
import { useReducedMotionRN } from '../hooks/useReducedMotionRN';
import { useAppTheme } from '../theme/rnTheme';

const SPARK_POSITIONS = [
  { leftPct: '6%', delay: 0, duration: 3100, size: 6 },
  { leftPct: '16%', delay: 750, duration: 3400, size: 4 },
  { leftPct: '27%', delay: 350, duration: 2800, size: 5 },
  { leftPct: '39%', delay: 1100, duration: 3300, size: 7 },
  { leftPct: '52%', delay: 200, duration: 2900, size: 5 },
  { leftPct: '66%', delay: 900, duration: 3500, size: 6 },
  { leftPct: '79%', delay: 500, duration: 2700, size: 5 },
  { leftPct: '90%', delay: 1200, duration: 3100, size: 4 },
];

export function FlameEmberIcon({
  size = 24,
}: {
  size?: number;
}) {
  const prefersReduced = useReducedMotionRN();
  const uid = React.useId().replace(/:/g, '');
  const outerId = `tt-flame-outer-${uid}`;
  const innerId = `tt-flame-inner-${uid}`;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (prefersReduced) {
      pulse.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [prefersReduced, pulse]);

  const scaleY = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  const rotate = pulse.interpolate({ inputRange: [0, 1], outputRange: ['-1.8deg', '1.8deg'] });

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        transform: prefersReduced ? undefined : [{ scaleY: scaleY as number }, { rotate: rotate as string }],
      }}
    >
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={outerId} x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="50%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
          <linearGradient id={innerId} x1="16" y1="12" x2="16" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <path
          d="M16.5 3.5C16.5 3.5 24 9.5 24 17.5C24 22.8 20.4 27.5 16 27.5C11.6 27.5 8 23.2 8 18C8 14.3 10 11.4 11.4 9.7C11.4 12.1 12.9 13.4 13.7 13.4C12.7 9.8 14.5 6 16.5 3.5Z"
          fill={`url(#${outerId})`}
        />
        <path
          d="M16 14C16 14 20 17.3 20 21C20 23.6 18.2 26 16 26C13.8 26 12 23.8 12 21.2C12 18.4 14 16 16 14Z"
          fill={`url(#${innerId})`}
        />
      </svg>
    </Animated.View>
  );
}

function RisingSpark({
  leftPct,
  delay,
  duration,
  size,
  travelY,
}: {
  leftPct: string;
  delay: number;
  duration: number;
  size: number;
  travelY: number;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration,
          delay,
          easing: Easing.out(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [delay, duration, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, travelY] });
  const opacity = progress.interpolate({ inputRange: [0, 0.25, 0.85, 1], outputRange: [0, 0.85, 0.45, 0] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        bottom: 24,
        left: leftPct as `${number}%`,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#FDBA74',
        opacity: opacity as number,
        transform: [{ translateY: translateY as number }],
      }}
    />
  );
}

export function FireWavesBackdrop({
  intensity = 'hero',
  style,
}: {
  intensity?: 'hero' | 'subtle';
  style?: StyleProp<ViewStyle>;
}) {
  const prefersReduced = useReducedMotionRN();
  const uid = React.useId().replace(/:/g, '');
  const gradDeep = `fw-deep-${uid}`;
  const gradMid = `fw-mid-${uid}`;
  const gradBright = `fw-bright-${uid}`;
  const isSubtle = intensity === 'subtle';

  const waveDriftA = useRef(new Animated.Value(0)).current;
  const waveDriftB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (prefersReduced) {
      waveDriftA.setValue(0);
      waveDriftB.setValue(0);
      return;
    }
    const animA = Animated.loop(
      Animated.sequence([
        Animated.timing(waveDriftA, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(waveDriftA, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    const animB = Animated.loop(
      Animated.sequence([
        Animated.timing(waveDriftB, {
          toValue: 1,
          duration: 6500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(waveDriftB, {
          toValue: 0,
          duration: 6500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    animA.start();
    animB.start();
    return () => {
      animA.stop();
      animB.stop();
    };
  }, [prefersReduced, waveDriftA, waveDriftB]);

  const shiftA = waveDriftA.interpolate({ inputRange: [0, 1], outputRange: ['0%', '-18%'] });
  const shiftB = waveDriftB.interpolate({ inputRange: [0, 1], outputRange: ['-16%', '0%'] });

  const wavePathDeep =
    'M0,150 C240,65 480,235 720,150 C960,65 1200,235 1440,150 C1680,65 1920,235 2160,150 C2400,65 2640,235 2880,150 L2880,360 L0,360 Z';
  const wavePathMid =
    'M0,185 C240,255 480,105 720,185 C960,255 1200,105 1440,185 C1680,255 1920,105 2160,185 C2400,255 2640,105 2880,185 L2880,360 L0,360 Z';
  const wavePathBright =
    'M0,215 C240,145 480,275 720,215 C960,145 1200,275 1440,215 C1680,145 1920,275 2160,215 C2400,145 2640,275 2880,215 L2880,360 L0,360 Z';

  return (
    <View pointerEvents="none" style={[styles.backdropContainer, style]}>
      <View
        style={[
          styles.waveShell,
          { height: isSubtle ? 190 : 360, opacity: isSubtle ? 0.55 : 0.92 },
        ]}
      >
        <Animated.View
          style={[
            styles.waveBand,
            { transform: prefersReduced ? undefined : [{ translateX: shiftA as unknown as number }] },
          ]}
        >
          <svg viewBox="0 0 2880 360" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
            <defs>
              <linearGradient id={gradDeep} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DC2626" stopOpacity={isSubtle ? '0.24' : '0.42'} />
                <stop offset="100%" stopColor="#9A3412" stopOpacity={isSubtle ? '0.38' : '0.75'} />
              </linearGradient>
            </defs>
            <path d={wavePathDeep} fill={`url(#${gradDeep})`} />
          </svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.waveBand,
            { height: '90%', transform: prefersReduced ? undefined : [{ translateX: shiftB as unknown as number }] },
          ]}
        >
          <svg viewBox="0 0 2880 360" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
            <defs>
              <linearGradient id={gradMid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F97316" stopOpacity={isSubtle ? '0.28' : '0.52'} />
                <stop offset="100%" stopColor="#C2410C" stopOpacity={isSubtle ? '0.46' : '0.88'} />
              </linearGradient>
            </defs>
            <path d={wavePathMid} fill={`url(#${gradMid})`} />
          </svg>
        </Animated.View>

        <View style={[styles.waveBand, { height: '78%' }]}>
          <svg viewBox="0 0 2880 360" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
            <defs>
              <linearGradient id={gradBright} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FBBF24" stopOpacity={isSubtle ? '0.24' : '0.48'} />
                <stop offset="100%" stopColor="#EA580C" stopOpacity={isSubtle ? '0.48' : '0.92'} />
              </linearGradient>
            </defs>
            <path d={wavePathBright} fill={`url(#${gradBright})`} />
          </svg>
        </View>
      </View>

      {!prefersReduced &&
        SPARK_POSITIONS.map((spark, idx) => (
          <RisingSpark
            key={idx}
            leftPct={spark.leftPct}
            delay={spark.delay}
            duration={spark.duration}
            size={spark.size}
            travelY={isSubtle ? -110 : -210}
          />
        ))}
    </View>
  );
}

export function FireProgressBar({
  pct,
  completed = false,
}: {
  pct: number;
  completed?: boolean;
}) {
  const theme = useAppTheme();
  const prefersReduced = useReducedMotionRN();
  const clamped = Math.min(100, Math.max(0, pct));
  const widthAnim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    if (prefersReduced) {
      widthAnim.setValue(clamped);
      return;
    }
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 420,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [clamped, prefersReduced, widthAnim]);

  const widthPct = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.progressTrack, { backgroundColor: theme.bgMuted }]}>
      <Animated.View
        style={[
          styles.progressFill,
          {
            width: widthPct as unknown as `${number}%`,
            backgroundColor: completed ? theme.success : theme.accent,
          },
        ]}
      />
    </View>
  );
}

export function triggerFireBurst() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    void confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.65 },
      colors: ['#F97316', '#EF4444', '#F59E0B', '#FBBF24', '#EA580C'],
    });
  } catch {
    // Ignore headless environments without canvas
  }
}

export function TaskTrackAppIcon({
  size = 42,
  glow = true,
}: {
  size?: number;
  glow?: boolean;
}) {
  const prefersReduced = useReducedMotionRN();

  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={
        prefersReduced
          ? { scale: 1, opacity: 1 }
          : {
              scale: [1, 1.05, 1],
              opacity: 1,
            }
      }
      transition={{
        opacity: { duration: 0.35 },
        scale: prefersReduced
          ? { duration: 0.2 }
          : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
      }}
      whileHover={prefersReduced ? undefined : { scale: 1.1, rotate: -3 }}
      whileTap={prefersReduced ? undefined : { scale: 0.94 }}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.26),
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: glow
          ? '0 0 18px rgba(234, 88, 12, 0.45), 0 4px 12px rgba(0, 0, 0, 0.3)'
          : '0 2px 8px rgba(0, 0, 0, 0.25)',
        border: '1px solid rgba(251, 146, 60, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0F172A',
      }}
    >
      <img
        src="/assets/tasktrack-icon-192.png"
        alt="TaskTrack Icon"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
    </motion.div>
  );
}

const styles = StyleSheet.create({
  backdropContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  waveShell: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  waveBand: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '145%',
    height: '100%',
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
});
