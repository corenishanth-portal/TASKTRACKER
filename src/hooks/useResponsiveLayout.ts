import { Platform, useWindowDimensions } from 'react-native';

export interface ResponsiveLayoutInfo {
  width: number;
  height: number;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWideDesktop: boolean;
  isWeb: boolean;
  columns: 1 | 2 | 3;
  gutter: number;
  maxContentWidth: number;
}

/**
 * React Native cross-platform responsive breakpoint hook with dedicated Desktop tiers.
 */
export function useResponsiveLayout(): ResponsiveLayoutInfo {
  const { width, height } = useWindowDimensions();
  const isPhone = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;
  const isWideDesktop = width >= 1280;

  return {
    width,
    height,
    isPhone,
    isTablet,
    isDesktop,
    isWideDesktop,
    isWeb: Platform.OS === 'web',
    columns: isWideDesktop ? 3 : width >= 768 ? 2 : 1,
    gutter: isPhone ? 12 : isDesktop ? 20 : 16,
    maxContentWidth: isWideDesktop ? 1360 : 1180,
  };
}
