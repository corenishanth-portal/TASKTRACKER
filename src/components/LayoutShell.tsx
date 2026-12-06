import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInputHandle,
  View,
  ViewStyle,
} from 'react-native';
import {
  ClipboardList,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import { AppLanguage, UserProfile } from '../types/domain';
import { TRANSLATIONS } from '../config/i18n';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { DESKTOP_CARD_SHADOW, RN_FONTS, useAppTheme } from '../theme/rnTheme';
import { BellRingButton } from './MotionPrimitives';
import { FlameEmberIcon } from './FireMotion';
import { RNButton, RNInput, RNSelect } from './RNPrimitives';
import { UserPhotoAvatar } from './UserPhotoAvatar';

export type NavTabKey =
  | 'dashboard'
  | 'works'
  | 'team'
  | 'history'
  | 'settings';

interface LayoutShellProps {
  currentUser: UserProfile;
  users: UserProfile[];
  activeTab: NavTabKey;
  onTabChange: (tab: NavTabKey) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  language: AppLanguage;
  onToggleLanguage: () => void;
  unreadNotifications: number;
  bellRingTrigger: number;
  onOpenNotifications: () => void;
  onOpenCreateStaff: () => void;
  onOpenCreateWork: () => void;
  onSwitchUser: (uid: string) => void;
  onSignOutToSplash: () => void;
  children: React.ReactNode;
}

export function LayoutShell({
  currentUser,
  users,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  theme: themeMode,
  onToggleTheme,
  language,
  onToggleLanguage,
  unreadNotifications,
  bellRingTrigger,
  onOpenNotifications,
  onOpenCreateStaff,
  onOpenCreateWork,
  onSwitchUser,
  onSignOutToSplash,
  children,
}: LayoutShellProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const t = TRANSLATIONS[language];
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const searchInputRef = useRef<TextInputHandle>(null);

  const navItems: {
    key: NavTabKey;
    label: string;
    shortLabel: string;
    shortcut: string;
    icon: React.ComponentType<{ size?: number; color?: string }>;
  }[] = [
    { key: 'dashboard', label: t.navDashboard, shortLabel: t.navDashboard, shortcut: 'Alt+1', icon: LayoutDashboard },
    { key: 'works', label: t.navWorkTracker, shortLabel: 'Works', shortcut: 'Alt+2', icon: ClipboardList },
    { key: 'team', label: t.navTeamSetup, shortLabel: 'Staff', shortcut: 'Alt+3', icon: Users },
    { key: 'history', label: t.navHistory, shortLabel: 'History', shortcut: 'Alt+4', icon: History },
    { key: 'settings', label: t.navSettings, shortLabel: t.navSettings, shortcut: 'Alt+5', icon: Settings },
  ];

  // Desktop keyboard shortcuts: Ctrl/Cmd+K for search focus, Alt+1..5 for section navigation
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        const idx = Number(event.key) - 1;
        const matched = navItems[idx];
        if (matched) {
          event.preventDefault();
          onTabChange(matched.key);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTabChange, language]);

  const roleText =
    (currentUser.role === 'admin' || currentUser.role === 'superadmin')
      ? t.roleAdmin
      : currentUser.role === 'lead'
        ? currentUser.isNextImportantLead
          ? 'Next-Important Lead'
          : t.roleLead
        : t.roleStaff;

  const userOptions = users.map((u) => ({
    value: u.uid,
    label: `${u.name} (${u.role === 'admin' ? 'Admin' : u.role === 'lead' ? 'Lead' : 'Staff'})`,
    subtitle: u.department,
  }));

  const compactUserOptions = users.map((u) => ({
    value: u.uid,
    label: u.name.split(' ')[0] || u.name,
    subtitle: `${u.role.toUpperCase()} · ${u.department}`,
  }));

  return (
    <View style={[styles.shellRoot, { backgroundColor: theme.bgCanvas }]}>
      {/* Desktop Sidebar Rail */}
      {layout.isDesktop ? (
        <View
          style={[
            styles.sidebar,
            {
              width: sidebarCollapsed ? 80 : 254,
              backgroundColor: theme.bgSidebar,
              borderRightColor: theme.border,
            },
          ]}
        >
          <View style={styles.sidebarTop}>
            <View
              style={[
                styles.brandRow,
                sidebarCollapsed && { justifyContent: 'center', paddingHorizontal: 0 },
              ]}
            >
              <View style={[styles.brandMark, { backgroundColor: theme.accent }]}>
                <FlameEmberIcon size={22} />
              </View>
              {!sidebarCollapsed ? (
                <View style={styles.brandTextWrap}>
                  <Text numberOfLines={1} style={[styles.brandTitle, { color: theme.textPrimary }]}>
                    {t.appName}
                  </Text>
                  <Text numberOfLines={1} style={[styles.brandSubtitle, { color: theme.accentText }]}>
                    Desktop &amp; Mobile Live
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={() => setSidebarCollapsed((c) => !c)}
              accessibilityRole="button"
              accessibilityLabel={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={({ hovered }) => [
                styles.collapseBtn,
                {
                  backgroundColor: hovered ? theme.bgMuted : 'transparent',
                  borderColor: theme.border,
                  alignSelf: sidebarCollapsed ? 'center' : 'flex-end',
                },
                Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              ]}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen size={16} color={theme.textSecondary} />
              ) : (
                <PanelLeftClose size={16} color={theme.textSecondary} />
              )}
            </Pressable>

            <View accessibilityRole="navigation" accessibilityLabel="Main navigation" style={styles.navStack}>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => onTabChange(item.key)}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: active }}
                    title={sidebarCollapsed ? `${item.label} (${item.shortcut})` : item.shortcut}
                    style={({ hovered, pressed }) => [
                      styles.navButton,
                      sidebarCollapsed && { justifyContent: 'center', paddingHorizontal: 0 },
                      {
                        backgroundColor: active
                          ? theme.accentSoft
                          : hovered
                            ? theme.bgMuted
                            : 'transparent',
                        borderColor: active ? theme.accentBorder : 'transparent',
                        opacity: pressed ? 0.92 : 1,
                      },
                      Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                    ]}
                  >
                    <Icon size={18} color={active ? theme.accentText : theme.textSecondary} />
                    {!sidebarCollapsed ? (
                      <>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.navLabel,
                            {
                              color: active ? theme.accentText : theme.textPrimary,
                              fontWeight: active ? '700' : '600',
                            },
                          ]}
                        >
                          {item.label}
                        </Text>
                        <Text style={[styles.shortcutHint, { color: theme.textMuted }]}>
                          {item.shortcut}
                        </Text>
                      </>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {((currentUser.role === 'admin' || currentUser.role === 'superadmin') || currentUser.role === 'lead') && !sidebarCollapsed ? (
              <View style={[styles.quickActionsBox, { borderTopColor: theme.border }]}>
                {(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? (
                  <RNButton
                    theme={theme}
                    variant="primary"
                    label="Create Staff"
                    icon={<UserPlus size={15} color="#FFFFFF" />}
                    onPress={onOpenCreateStaff}
                    fullWidth
                  />
                ) : null}
                <RNButton
                  theme={theme}
                  variant="secondary"
                  label="Schedule Work"
                  icon={<Plus size={15} color={theme.accentText} />}
                  onPress={onOpenCreateWork}
                  fullWidth
                />
              </View>
            ) : null}
          </View>

          <View style={[styles.sidebarFooter, { borderTopColor: theme.border }]}>
            {!sidebarCollapsed ? (
              <RNSelect
                theme={theme}
                label={t.switchAccount}
                value={currentUser.uid}
                options={userOptions}
                onValueChange={onSwitchUser}
                compact
                accessibilityLabel="Switch active workspace member"
              />
            ) : null}

            <View
              style={[
                styles.profileCard,
                { backgroundColor: theme.bgMuted, borderColor: theme.border },
                sidebarCollapsed && { justifyContent: 'center', paddingHorizontal: 6 },
              ]}
            >
              <UserPhotoAvatar user={currentUser} size={34} />
              {!sidebarCollapsed ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={[styles.profileName, { color: theme.textPrimary }]}>
                    {currentUser.name}
                  </Text>
                  <Text numberOfLines={1} style={[styles.profileRole, { color: theme.textSecondary }]}>
                    {roleText}
                  </Text>
                </View>
              ) : null}
              <Pressable
                onPress={onSignOutToSplash}
                accessibilityRole="button"
                accessibilityLabel="Back to login screen"
                title="Back to Home"
                style={({ hovered }) => [
                  styles.iconChip,
                  {
                    backgroundColor: hovered ? theme.bgSurface : 'transparent',
                    borderColor: theme.border,
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <LogOut size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Main Content Shell */}
      <View style={styles.mainColumn}>
        {/* Top Command Header */}
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: theme.bgHeader,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.topBarInner,
              { maxWidth: layout.maxContentWidth, paddingHorizontal: layout.gutter },
            ]}
          >
            {!layout.isDesktop ? (
              <View style={styles.mobileBrandRow}>
                <View style={[styles.mobileBrandMark, { backgroundColor: theme.accent }]}>
                  <FlameEmberIcon size={18} />
                </View>
                <Text numberOfLines={1} style={[styles.mobileBrandTitle, { color: theme.textPrimary }]}>
                  {t.appName}
                </Text>
              </View>
            ) : (
              <View style={styles.desktopSearchWrap}>
                <RNInput
                  theme={theme}
                  inputRef={searchInputRef}
                  value={searchQuery}
                  onChangeText={onSearchChange}
                  placeholder={`${t.searchPlaceholder} (Ctrl+K)`}
                  accessibilityLabel="Search works and staff"
                  leftIcon={<Search size={15} color={theme.textMuted} />}
                  containerStyle={{ width: '100%' }}
                />
              </View>
            )}

            {layout.isTablet ? (
              <View style={styles.tabletSearchWrap}>
                <RNInput
                  theme={theme}
                  inputRef={searchInputRef}
                  value={searchQuery}
                  onChangeText={onSearchChange}
                  placeholder={t.searchPlaceholder}
                  accessibilityLabel="Search works and staff"
                  leftIcon={<Search size={15} color={theme.textMuted} />}
                  containerStyle={{ width: '100%' }}
                />
              </View>
            ) : null}

            <View style={styles.topControls}>
              {layout.isTablet ? (
                <View style={{ width: 120 }}>
                  <RNSelect
                    theme={theme}
                    value={currentUser.uid}
                    options={compactUserOptions}
                    onValueChange={onSwitchUser}
                    compact
                    accessibilityLabel="Quick role switch"
                  />
                </View>
              ) : null}

              <Pressable
                onPress={onToggleLanguage}
                accessibilityRole="button"
                accessibilityLabel="Switch language"
                style={({ hovered }) => [
                  styles.langBtn,
                  {
                    backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
                    borderColor: theme.border,
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                <Text style={[styles.langBtnText, { color: theme.textPrimary }]}>
                  {language === 'en' ? 'தமிழ்' : 'EN'}
                </Text>
              </Pressable>

              <Pressable
                onPress={onToggleTheme}
                accessibilityRole="button"
                accessibilityLabel="Toggle color theme"
                style={({ hovered }) => [
                  styles.iconActionBtn,
                  {
                    backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
                    borderColor: theme.border,
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                ]}
              >
                {themeMode === 'dark' ? (
                  <Sun size={17} color="#FBBF24" />
                ) : (
                  <Moon size={17} color={theme.textPrimary} />
                )}
              </Pressable>

              <BellRingButton
                unreadCount={unreadNotifications}
                ringTrigger={bellRingTrigger}
                onClick={onOpenNotifications}
                ariaLabel="Open notifications"
              />

              {!layout.isDesktop ? (
                <Pressable
                  onPress={onSignOutToSplash}
                  accessibilityRole="button"
                  accessibilityLabel="Back to home login screen"
                  style={({ hovered }) => [
                    styles.iconActionBtn,
                    {
                      backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
                      borderColor: theme.border,
                    },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                  ]}
                >
                  <LogOut size={16} color={theme.textSecondary} />
                </Pressable>
              ) : null}

              {((currentUser.role === 'admin' || currentUser.role === 'superadmin') || currentUser.role === 'lead') && !layout.isPhone ? (
                <RNButton
                  theme={theme}
                  variant="primary"
                  compact
                  label={(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? 'Create Staff' : 'Schedule Work'}
                  icon={
                    (currentUser.role === 'admin' || currentUser.role === 'superadmin') ? (
                      <UserPlus size={14} color="#FFFFFF" />
                    ) : (
                      <Clock size={14} color="#FFFFFF" />
                    )
                  }
                  onPress={(currentUser.role === 'admin' || currentUser.role === 'superadmin') ? onOpenCreateStaff : onOpenCreateWork}
                />
              ) : null}
            </View>
          </View>
        </View>

        {/* Scrollable Workspace Content */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            {
              maxWidth: layout.maxContentWidth,
              paddingHorizontal: layout.gutter,
              paddingBottom: layout.isDesktop ? 32 : 96,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {layout.isPhone ? (
            <View style={styles.mobileSearchRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <RNInput
                  theme={theme}
                  inputRef={searchInputRef}
                  value={searchQuery}
                  onChangeText={onSearchChange}
                  placeholder={t.searchPlaceholder}
                  accessibilityLabel="Search works and staff on mobile"
                  leftIcon={<Search size={15} color={theme.textMuted} />}
                />
              </View>
              <View style={{ width: 108 }}>
                <RNSelect
                  theme={theme}
                  value={currentUser.uid}
                  options={compactUserOptions}
                  onValueChange={onSwitchUser}
                  compact
                  accessibilityLabel="Quick role switch mobile"
                />
              </View>
            </View>
          ) : null}

          {children}
        </ScrollView>

        {/* Mobile/Tablet Bottom Navigation */}
        {!layout.isDesktop ? (
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Mobile navigation"
            style={[
              styles.bottomNav,
              DESKTOP_CARD_SHADOW,
              {
                backgroundColor: theme.bgHeader,
                borderTopColor: theme.border,
              },
            ]}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => onTabChange(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [
                    styles.bottomNavBtn,
                    {
                      backgroundColor: active ? theme.accentSoft : 'transparent',
                      opacity: pressed ? 0.85 : 1,
                    },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                  ]}
                >
                  <Icon size={17} color={active ? theme.accentText : theme.textMuted} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.bottomNavLabel,
                      {
                        color: active ? theme.accentText : theme.textMuted,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {item.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shellRoot: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
    minHeight: Platform.OS === 'web' ? ('100%' as unknown as number) : undefined,
  },
  sidebar: {
    borderRightWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 16,
    justifyContent: 'space-between',
    gap: 16,
  },
  sidebarTop: {
    gap: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  collapseBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navStack: {
    gap: 4,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  navLabel: {
    flex: 1,
    fontFamily: RN_FONTS.body,
    fontSize: 13,
  },
  shortcutHint: {
    fontFamily: RN_FONTS.mono,
    fontSize: 10,
  },
  quickActionsBox: {
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 8,
  },
  sidebarFooter: {
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  profileName: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  profileRole: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  iconChip: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
  },
  topBar: {
    borderBottomWidth: 1,
    paddingVertical: 10,
    zIndex: 20,
  },
  topBarInner: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mobileBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  mobileBrandMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBrandTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 15,
    fontWeight: '800',
  },
  desktopSearchWrap: {
    flex: 1,
    maxWidth: 440,
  },
  tabletSearchWrap: {
    flex: 1,
    maxWidth: 300,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langBtn: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 16,
    gap: 16,
  },
  mobileSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
  },
  bottomNavBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  bottomNavLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 10,
  },
});
