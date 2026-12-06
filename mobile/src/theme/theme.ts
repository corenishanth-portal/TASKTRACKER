import React, { createContext, useContext } from 'react';
import { Platform, TextStyle, ViewStyle } from 'react-native';

export interface AppThemePalette {
  mode: 'light' | 'dark';
  bgCanvas: string;
  bgSplash: string;
  bgSurface: string;
  bgSurfaceHover: string;
  bgMuted: string;
  bgHeader: string;
  border: string;
  borderSubtle: string;
  borderAccent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  amber: string;
  amberSoft: string;
  amberBorder: string;
  amberText: string;
  success: string;
  successSoft: string;
  successBorder: string;
  successText: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  dangerText: string;
  teal: string;
  tealSoft: string;
  tealBorder: string;
  tealText: string;
  backdrop: string;
}

export const LIGHT_THEME: AppThemePalette = {
  mode: 'light',
  bgCanvas: '#F8FAFC',
  bgSplash: '#FFFAF5',
  bgSurface: '#FFFFFF',
  bgSurfaceHover: '#F1F5F9',
  bgMuted: '#F1F5F9',
  bgHeader: '#FFFFFF',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  borderAccent: '#FDBA74',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  accent: '#EA580C',
  accentHover: '#C2410C',
  accentSoft: '#FFF7ED',
  accentBorder: '#FED7AA',
  accentText: '#C2410C',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  amberBorder: '#FDE68A',
  amberText: '#B45309',
  success: '#16A34A',
  successSoft: '#ECFDF5',
  successBorder: '#A7F3D0',
  successText: '#047857',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#B91C1C',
  teal: '#0F766E',
  tealSoft: '#F0FDFA',
  tealBorder: '#99F6E4',
  tealText: '#0F766E',
  backdrop: 'rgba(2, 6, 23, 0.56)',
};

export const DARK_THEME: AppThemePalette = {
  mode: 'dark',
  bgCanvas: '#020617',
  bgSplash: '#0D0705',
  bgSurface: '#0F172A',
  bgSurfaceHover: '#1E293B',
  bgMuted: '#1E293B',
  bgHeader: '#020617',
  border: '#1E293B',
  borderSubtle: '#1E293B',
  borderAccent: '#9A3412',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: '#EA580C',
  accentHover: '#F97316',
  accentSoft: 'rgba(124, 45, 18, 0.42)',
  accentBorder: '#9A3412',
  accentText: '#FDBA74',
  amber: '#F59E0B',
  amberSoft: 'rgba(120, 53, 15, 0.36)',
  amberBorder: '#B45309',
  amberText: '#FCD34D',
  success: '#22C55E',
  successSoft: 'rgba(6, 78, 59, 0.4)',
  successBorder: '#065F46',
  successText: '#6EE7B7',
  danger: '#EF4444',
  dangerSoft: 'rgba(127, 29, 29, 0.38)',
  dangerBorder: '#991B1B',
  dangerText: '#FCA5A5',
  teal: '#14B8A6',
  tealSoft: 'rgba(19, 78, 74, 0.45)',
  tealBorder: '#115E59',
  tealText: '#5EEAD4',
  backdrop: 'rgba(2, 6, 23, 0.72)',
};

export const CARD_SHADOW: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  android: {
    elevation: 2,
  },
  default: {},
}) as ViewStyle;

export const PRIORITY_SHADOW: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  android: {
    elevation: 4,
  },
  default: {},
}) as ViewStyle;

export const TABULAR_NUM_STYLE: TextStyle = {
  fontVariant: ['tabular-nums'],
};

const ThemeContext = createContext<AppThemePalette>(LIGHT_THEME);

export function AppThemeProvider({
  mode,
  children,
}: {
  mode: 'light' | 'dark';
  children: React.ReactNode;
}) {
  const palette = mode === 'dark' ? DARK_THEME : LIGHT_THEME;
  return React.createElement(ThemeContext.Provider, { value: palette }, children);
}

export function useAppTheme(): AppThemePalette {
  return useContext(ThemeContext);
}
