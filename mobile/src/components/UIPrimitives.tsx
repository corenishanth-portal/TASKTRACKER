import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { CARD_SHADOW, PRIORITY_SHADOW, useAppTheme } from '../theme/theme';

export function AppCard({
  children,
  style,
  priority = false,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  priority?: boolean;
  onPress?: () => void;
}) {
  const theme = useAppTheme();
  const baseStyle: StyleProp<ViewStyle> = [
    styles.card,
    priority ? PRIORITY_SHADOW : CARD_SHADOW,
    {
      backgroundColor: theme.bgSurface,
      borderColor: priority ? theme.borderAccent : theme.border,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [baseStyle, pressed && { opacity: 0.88 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={baseStyle}>{children}</View>;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppTheme();
  const bg =
    variant === 'primary'
      ? theme.accent
      : variant === 'danger'
        ? theme.danger
        : variant === 'secondary'
          ? theme.bgMuted
          : 'transparent';
  const textColor =
    variant === 'primary' || variant === 'danger' ? '#FFFFFF' : theme.textPrimary;
  const padV = size === 'sm' ? 7 : size === 'lg' ? 14 : 10;
  const padH = size === 'sm' ? 12 : size === 'lg' ? 20 : 15;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          paddingVertical: padV,
          paddingHorizontal: padH,
          borderColor: variant === 'secondary' ? theme.border : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.buttonText,
              { color: textColor, fontSize: size === 'sm' ? 12 : 14 },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function AppBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'amber' | 'success' | 'danger' | 'teal';
}) {
  const theme = useAppTheme();
  const map = {
    neutral: { bg: theme.bgMuted, border: theme.border, text: theme.textSecondary },
    accent: { bg: theme.accentSoft, border: theme.accentBorder, text: theme.accentText },
    amber: { bg: theme.amberSoft, border: theme.amberBorder, text: theme.amberText },
    success: { bg: theme.successSoft, border: theme.successBorder, text: theme.successText },
    danger: { bg: theme.dangerSoft, border: theme.dangerBorder, text: theme.dangerText },
    teal: { bg: theme.tealSoft, border: theme.tealBorder, text: theme.tealText },
  }[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: map.bg, borderColor: map.border },
      ]}
    >
      <Text style={[styles.badgeText, { color: map.text }]}>{label}</Text>
    </View>
  );
}

export function AppAvatar({
  uri,
  size = 40,
}: {
  name?: string;
  uri?: string;
  size?: number;
}) {
  const theme = useAppTheme();
  const source = uri ? { uri } : require('../../assets/icon.png');

  return (
    <Image
      source={source}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: theme.accentBorder,
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  button: {
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    fontWeight: '700',
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
