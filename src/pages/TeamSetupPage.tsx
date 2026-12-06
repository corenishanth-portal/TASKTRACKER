import React, { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  BookOpen,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { StaffCategory, StaffStatus, UserProfile, UserRole } from '../types/domain';
import { filterUsersByStaffCategory } from '../utils/workRules';
import { FlameEmberIcon } from '../components/FireMotion';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  DESKTOP_CARD_SHADOW,
  PRIORITY_GLOW_SHADOW,
  RN_FONTS,
  TABULAR_NUM_STYLE,
  useAppTheme,
} from '../theme/rnTheme';
import { RNButton, RNCard, RNSelect, RNSegmentedControl } from '../components/RNPrimitives';
import { UserPhotoAvatar } from '../components/UserPhotoAvatar';

interface TeamSetupPageProps {
  currentUser: UserProfile;
  users: UserProfile[];
  onOpenCreateStaff: () => void;
  onEditMember: (member: UserProfile) => void;
  onDeleteMember: (uid: string) => void;
  onUpdateMember: (
    uid: string,
    patch: {
      role?: UserRole;
      staffStatus?: StaffStatus;
      staffCategory?: StaffCategory;
      isNextImportantLead?: boolean;
    },
  ) => void;
  onChangeNextImportantLead: (uid: string | null) => void;
  onSetLogoutPermission?: (uid: string, allowed: boolean) => void;
}

export function TeamSetupPage({
  currentUser,
  users,
  onOpenCreateStaff,
  onEditMember,
  onDeleteMember,
  onUpdateMember,
  onChangeNextImportantLead,
  onSetLogoutPermission,
}: TeamSetupPageProps) {
  const theme = useAppTheme();
  const layout = useResponsiveLayout();
  const [categoryFilter, setCategoryFilter] = useState<'all' | StaffCategory>('all');
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';
  const eligibleLeads = users.filter((u) => u.role !== 'admin');
  const activePriorityLead = users.find((u) => u.isNextImportantLead);

  const teachingCount = useMemo(
    () => filterUsersByStaffCategory(users, 'teaching').length,
    [users],
  );
  const nonTeachingCount = useMemo(
    () => filterUsersByStaffCategory(users, 'non_teaching').length,
    [users],
  );
  const visibleUsers = useMemo(
    () => filterUsersByStaffCategory(users, categoryFilter),
    [users, categoryFilter],
  );

  const filterOptions: {
    value: 'all' | StaffCategory;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      value: 'all',
      label: layout.isPhone ? 'All' : 'All Staffs',
      count: users.length,
      icon: <Users size={14} color={categoryFilter === 'all' ? '#FFFFFF' : theme.textSecondary} />,
    },
    {
      value: 'teaching',
      label: layout.isPhone ? 'Teaching' : 'Teaching Staff',
      count: teachingCount,
      icon: <BookOpen size={14} color={categoryFilter === 'teaching' ? '#FFFFFF' : theme.textSecondary} />,
    },
    {
      value: 'non_teaching',
      label: layout.isPhone ? 'Non-Teach' : 'Non-Teaching Staff',
      count: nonTeachingCount,
      icon: <Wrench size={14} color={categoryFilter === 'non_teaching' ? '#FFFFFF' : theme.textSecondary} />,
    },
  ];

  const leadSwitcherOptions = [
    {
      value: '',
      label: eligibleLeads.length === 0 ? 'Add a Staff/Lead First' : '-- None / Clear Selection --',
    },
    ...eligibleLeads.map((m) => ({
      value: m.uid,
      label: `${m.name} (${m.role.toUpperCase()})`,
      subtitle: m.department,
    })),
  ];

  const roleOptions = [
    { value: 'staff', label: 'Staff' },
    { value: 'lead', label: 'Lead' },
    { value: 'admin', label: 'Admin' },
  ];

  const divisionOptions = [
    { value: 'teaching', label: 'Teaching' },
    { value: 'non_teaching', label: 'Non-Teach' },
  ];

  const statusOptions = [
    { value: 'active', label: 'Active' },
    { value: 'on_duty', label: 'On Duty' },
    { value: 'busy', label: 'Busy' },
    { value: 'offline', label: 'Offline' },
  ];

  const cardWidth =
    layout.columns === 3 ? '32.2%' : layout.columns === 2 ? '48.8%' : '100%';

  return (
    <View style={styles.page}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Teaching &amp; Non-Teaching Staffs, Leads &amp; Controls
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Add Teaching &amp; Non-Teaching staffs with Google Mail ID, switch Next-Important Lead, or delete any staff anytime
          </Text>
        </View>

        {isAdmin ? (
          <RNButton
            theme={theme}
            variant="primary"
            label="Create Staff"
            icon={<UserPlus size={15} color="#FFFFFF" />}
            onPress={onOpenCreateStaff}
          />
        ) : null}
      </View>

      {/* Filter Row */}
      <View style={styles.filterRow}>
        <RNSegmentedControl
          theme={theme}
          options={filterOptions}
          value={categoryFilter}
          onChange={setCategoryFilter}
          accessibilityLabel="Staff division filter"
        />
        <Text style={[styles.showingText, TABULAR_NUM_STYLE, { color: theme.accentText }]}>
          Showing {visibleUsers.length} of {users.length}
        </Text>
      </View>

      {/* Admin Next-Important Lead Switcher */}
      {isAdmin ? (
        <View
          style={[
            styles.leadSwitcherCard,
            PRIORITY_GLOW_SHADOW,
            { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
          ]}
        >
          <View style={styles.leadInfoGroup}>
            <View style={[styles.emberBox, { backgroundColor: theme.accent }]}>
              <FlameEmberIcon size={22} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.starTitleRow}>
                <Star size={14} color={theme.amber} />
                <Text style={[styles.leadKicker, { color: theme.amberText }]}>
                  Next-Important Lead Switcher
                </Text>
              </View>
              <Text style={[styles.leadSub, { color: theme.textSecondary }]}>
                {activePriorityLead
                  ? `Currently: ${activePriorityLead.name} (${activePriorityLead.email})`
                  : 'Select any staff or lead below to designate or change the Next-Important Lead.'}
              </Text>
            </View>
          </View>

          <View style={{ width: layout.isPhone ? '100%' : 250 }}>
            <RNSelect
              theme={theme}
              value={activePriorityLead?.uid || ''}
              options={leadSwitcherOptions}
              disabled={eligibleLeads.length === 0}
              onValueChange={(val) => onChangeNextImportantLead(val || null)}
              accessibilityLabel="Change Next-Important Lead in Team"
            />
          </View>
        </View>
      ) : null}

      {/* Campus Roster Banner */}
      <RNCard theme={theme} style={styles.rosterBanner}>
        <View style={styles.bannerLeft}>
          <View style={[styles.bannerIcon, { backgroundColor: theme.accentSoft }]}>
            <Smartphone size={18} color={theme.accentText} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={[styles.bannerHeading, { color: theme.textPrimary }]}>
              Always-Active School Roster &amp; Instant Status Updates
            </Text>
            <Text style={[styles.bannerBody, { color: theme.textMuted }]}>
              Teaching faculty and Non-Teaching plant/utility staffs remain Ready and shift automatically to On Duty when scheduled.
            </Text>
          </View>
        </View>
        <Text style={[styles.countsText, TABULAR_NUM_STYLE, { color: theme.accentText }]}>
          {teachingCount} Teaching · {nonTeachingCount} Non-Teaching
        </Text>
      </RNCard>

      {/* Roster Grid */}
      <View style={styles.rosterGrid}>
        {visibleUsers.map((member) => {
          const canEditStatus = isAdmin || member.uid === currentUser.uid;
          const isSuperadmin =
            member.uid === 'admin_1' ||
            member.email.toLowerCase() === 'corenishanth@gmail.com';
          const staffCat: StaffCategory = member.staffCategory || 'non_teaching';
          const isTeaching = staffCat === 'teaching';
          const Icon =
            member.role === 'admin' || member.role === 'superadmin'
              ? ShieldCheck
              : member.role === 'lead'
                ? UserCheck
                : isTeaching
                  ? BookOpen
                  : Wrench;

          return (
            <RNCard
              key={member.uid}
              theme={theme}
              highlighted={Boolean(member.isNextImportantLead)}
              style={[
                styles.memberCard,
                member.isNextImportantLead && PRIORITY_GLOW_SHADOW,
                DESKTOP_CARD_SHADOW,
                { width: cardWidth as `${number}%` },
              ]}
            >
              <View style={styles.memberTopRow}>
                <View style={styles.memberIdentity}>
                  <UserPhotoAvatar user={member} size={40} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text numberOfLines={1} style={[styles.memberName, { color: theme.textPrimary }]}>
                      {member.name}
                    </Text>
                    <Text numberOfLines={1} style={[styles.memberDept, { color: theme.textMuted }]}>
                      <Text
                        style={{
                          color: isTeaching ? theme.tealText : theme.accentText,
                          fontWeight: '700',
                        }}
                      >
                        {isTeaching ? 'Teaching' : 'Non-Teaching'}
                      </Text>
                      {' · '}
                      {member.department || 'School Campus'}
                    </Text>
                  </View>
                </View>

                <View style={styles.memberActions}>
                  {member.isNextImportantLead ? (
                    <View style={styles.leadBadgeInline}>
                      <Star size={13} color={theme.amber} />
                      <Text style={[styles.leadBadgeText, { color: theme.amberText }]}>Lead</Text>
                    </View>
                  ) : null}
                  {isAdmin ? (
                    <Pressable
                      onPress={() => onEditMember(member)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${member.name}`}
                      style={({ hovered }) => [
                        styles.iconActionBtn,
                        { backgroundColor: hovered ? theme.accentSoft : 'transparent' },
                        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                      ]}
                    >
                      <Pencil size={14} color={theme.textMuted} />
                    </Pressable>
                  ) : null}
                  {isAdmin && !isSuperadmin ? (
                    <Pressable
                      onPress={() => onDeleteMember(member.uid)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${member.name}`}
                      style={({ hovered }) => [
                        styles.iconActionBtn,
                        { backgroundColor: hovered ? theme.dangerSoft : 'transparent' },
                        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                      ]}
                    >
                      <Trash2 size={14} color={theme.dangerText} />
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View style={styles.contactList}>
                <View style={styles.contactRow}>
                  <Mail size={13} color={theme.textMuted} />
                  <Text numberOfLines={1} style={[styles.contactText, { color: theme.textSecondary }]}>
                    {member.email}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    void Linking.openURL(`tel:${member.phone}`).catch(() => undefined);
                  }}
                  accessibilityRole="link"
                  accessibilityLabel={`Call ${member.name}`}
                  style={styles.contactRow}
                >
                  <Phone size={13} color={theme.textMuted} />
                  <Text style={[styles.contactText, TABULAR_NUM_STYLE, { color: theme.accentText }]}>
                    {member.phone}
                  </Text>
                </Pressable>
              </View>

              {/* Role, Division & Status Selectors */}
              <View style={[styles.selectorsGrid, { borderTopColor: theme.border }]}>
                <View style={{ flex: 1, minWidth: 92 }}>
                  <RNSelect
                    theme={theme}
                    label="Role"
                    value={member.role}
                    options={roleOptions}
                    disabled={!isAdmin || isSuperadmin}
                    compact
                    onValueChange={(val) => onUpdateMember(member.uid, { role: val as UserRole })}
                    accessibilityLabel={`Role for ${member.name}`}
                  />
                </View>

                <View style={{ flex: 1, minWidth: 100 }}>
                  <RNSelect
                    theme={theme}
                    label="Division"
                    value={staffCat}
                    options={divisionOptions}
                    disabled={!canEditStatus}
                    compact
                    onValueChange={(val) =>
                      onUpdateMember(member.uid, { staffCategory: val as StaffCategory })
                    }
                    accessibilityLabel={`Division for ${member.name}`}
                  />
                </View>

                <View style={{ flex: 1, minWidth: 96 }}>
                  <RNSelect
                    theme={theme}
                    label="Status"
                    value={member.staffStatus}
                    options={statusOptions}
                    disabled={!canEditStatus}
                    compact
                    onValueChange={(val) =>
                      onUpdateMember(member.uid, { staffStatus: val as StaffStatus })
                    }
                    accessibilityLabel={`Status for ${member.name}`}
                  />
                </View>
              </View>

              {isAdmin && !isSuperadmin && !member.isNextImportantLead ? (
                <RNButton
                  theme={theme}
                  variant="amber"
                  compact
                  fullWidth
                  label="Make Next-Important Lead"
                  icon={<Star size={14} color={theme.amberText} />}
                  onPress={() => onChangeNextImportantLead(member.uid)}
                />
              ) : null}

              {isAdmin && !isSuperadmin && onSetLogoutPermission ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: theme.borderSubtle,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: RN_FONTS.body,
                      fontSize: 11,
                      fontWeight: '700',
                      color: member.logoutRequested
                        ? theme.amberText
                        : member.logoutAllowed
                          ? theme.successText
                          : theme.textMuted,
                    }}
                  >
                    {member.logoutRequested
                      ? 'Logout Requested'
                      : member.logoutAllowed
                        ? 'Logout Allowed'
                        : 'Device Locked'}
                  </Text>
                  <RNButton
                    theme={theme}
                    variant={member.logoutAllowed ? 'secondary' : 'primary'}
                    compact
                    label={member.logoutAllowed ? 'Lock Session' : 'Allow Logout'}
                    onPress={() =>
                      onSetLogoutPermission(member.uid, !member.logoutAllowed)
                    }
                  />
                </View>
              ) : null}
            </RNCard>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 16,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontFamily: RN_FONTS.display,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  showingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  leadSwitcherCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  leadInfoGroup: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emberBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  leadKicker: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  leadSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  rosterBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerLeft: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerHeading: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  bannerBody: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  countsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rosterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  memberCard: {
    gap: 14,
    justifyContent: 'space-between',
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  memberIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  memberDept: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  leadBadgeInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginRight: 2,
  },
  leadBadgeText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactList: {
    gap: 6,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  contactText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    flex: 1,
    minWidth: 0,
  },
  selectorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
