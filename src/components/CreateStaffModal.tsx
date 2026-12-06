import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  BookOpen,
  Building2,
  Check,
  Mail,
  Phone,
  Star,
  UserCog,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { StaffCategory, StaffStatus, UserProfile, UserRole } from '../types/domain';
import { CAMPUS_DEPARTMENT_SUGGESTIONS } from '../config/domains';
import { TactileOptionButton } from './MotionPrimitives';
import { DESKTOP_CARD_SHADOW, RN_FONTS, useAppTheme } from '../theme/rnTheme';
import { RNButton, RNInput, RNSelect } from './RNPrimitives';

interface CreateStaffModalProps {
  open: boolean;
  leads: UserProfile[];
  editingMember?: UserProfile | null;
  isCallerSuperadmin?: boolean;
  onClose: () => void;
  onCreateMember: (input: {
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    staffStatus: StaffStatus;
    staffCategory: StaffCategory;
    department?: string;
    leadId?: string;
    avatarUrl?: string;
    isNextImportantLead?: boolean;
  }) => { ok: boolean; member?: UserProfile; error?: string };
  onUpdateMember: (
    uid: string,
    patch: {
      name?: string;
      email?: string;
      phone?: string;
      role?: UserRole;
      staffStatus?: StaffStatus;
      staffCategory?: StaffCategory;
      department?: string;
      leadId?: string;
      avatarUrl?: string;
      isNextImportantLead?: boolean;
    },
  ) => { ok: boolean; error?: string };
}

export function CreateStaffModal({
  open,
  leads,
  editingMember,
  isCallerSuperadmin = false,
  onClose,
  onCreateMember,
  onUpdateMember,
}: CreateStaffModalProps) {
  const theme = useAppTheme();
  const isEditing = Boolean(editingMember);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [staffStatus, setStaffStatus] = useState<StaffStatus>('active');
  const [staffCategory, setStaffCategory] = useState<StaffCategory>('teaching');
  const [department, setDepartment] = useState('Primary & High Faculty');
  const [leadId, setLeadId] = useState(leads[0]?.uid || '');
  const [isNextImportantLead, setIsNextImportantLead] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingMember) {
      const cat: StaffCategory = editingMember.staffCategory || 'non_teaching';
      setName(editingMember.name);
      setPhone(editingMember.phone);
      setEmail(editingMember.email);
      setRole(editingMember.role);
      setStaffStatus(editingMember.staffStatus);
      setStaffCategory(cat);
      setDepartment(
        editingMember.department ||
          (cat === 'teaching' ? 'Primary & High Faculty' : 'Campus Utility & Maintenance'),
      );
      setLeadId(editingMember.leadId || leads[0]?.uid || '');
      setIsNextImportantLead(Boolean(editingMember.isNextImportantLead));
      setAvatarUrl(editingMember.avatarUrl);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setRole(isCallerSuperadmin ? 'admin' : 'staff');
      setAvatarUrl(undefined);
      setStaffStatus('active');
      setStaffCategory('teaching');
      setDepartment('Primary & High Faculty');
      setLeadId(leads[0]?.uid || '');
      setIsNextImportantLead(false);
    }
  }, [open, editingMember, leads]);

  // Desktop Escape key support
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSelectCategory = (cat: StaffCategory) => {
    setStaffCategory(cat);
    const allDefaults = [
      ...CAMPUS_DEPARTMENT_SUGGESTIONS.teaching,
      ...CAMPUS_DEPARTMENT_SUGGESTIONS.non_teaching,
      'Operations',
    ];
    if (!department.trim() || allDefaults.includes(department.trim())) {
      setDepartment(CAMPUS_DEPARTMENT_SUGGESTIONS[cat][0]);
    }
  };

  const handleSubmit = () => {
    setError(null);

    if (isEditing && editingMember) {
      const result = onUpdateMember(editingMember.uid, {
        name,
        phone,
        email,
        role:
          editingMember.uid === 'admin_1' ||
          editingMember.email.toLowerCase() === 'corenishanth@gmail.com'
            ? 'superadmin'
            : role,
        staffStatus,
        staffCategory,
        department,
        leadId: role === 'staff' ? leadId || leads[0]?.uid : undefined,
        avatarUrl,
        isNextImportantLead: role === 'lead' ? isNextImportantLead : false,
      });
      if (!result.ok) {
        setError(result.error || 'Could not update member details.');
        return;
      }
      onClose();
      return;
    }

    const result = onCreateMember({
      name,
      email,
      phone,
      role,
      staffStatus,
      staffCategory,
      department,
      leadId: role === 'staff' ? leadId || leads[0]?.uid : undefined,
      avatarUrl,
      isNextImportantLead: role === 'lead' ? isNextImportantLead : false,
    });
    if (!result.ok) {
      setError(
        result.error || 'Please enter a valid Name, Phone Number, and Google Sign-In Mail ID.',
      );
      return;
    }
    onClose();
  };

  const deptSuggestions = CAMPUS_DEPARTMENT_SUGGESTIONS[staffCategory];
  const isProtectedAdmin =
    editingMember?.uid === 'admin_1' ||
    editingMember?.email.toLowerCase() === 'corenishanth@gmail.com';

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
        <View
          accessibilityRole="dialog"
          accessibilityLabel={isEditing ? 'Edit Staff Member' : 'Create Staff Member'}
          style={[
            styles.dialog,
            DESKTOP_CARD_SHADOW,
            { backgroundColor: theme.bgSurface, borderColor: theme.accentBorder },
          ]}
        >
          {/* Modal Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerBadge, { backgroundColor: theme.accent }]}>
                {isEditing ? (
                  <UserCog size={17} color="#FFFFFF" />
                ) : (
                  <UserPlus size={17} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={[styles.headerTitle, { color: theme.textPrimary }]}>
                  {isEditing ? `Edit ${editingMember?.name}` : 'Create School Staff / Lead'}
                </Text>
                <Text numberOfLines={1} style={[styles.headerSub, { color: theme.textMuted }]}>
                  Teaching or Non-Teaching · Active &amp; ready for campus schedules
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close Staff dialog"
              style={({ hovered }) => [
                styles.closeBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: hovered ? theme.bgMuted : 'transparent',
                },
                Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
              ]}
            >
              <X size={16} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Member Photo Upload */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  overflow: 'hidden',
                  backgroundColor: theme.accentSoft,
                  borderWidth: 1,
                  borderColor: theme.accentBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name || 'Avatar'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Text style={{ color: theme.accentText, fontWeight: '700', fontSize: 16 }}>
                    {(name || 'M').slice(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Profile Photo
                </Text>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setAvatarUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  style={{ fontSize: 12, color: theme.textSecondary }}
                />
              </View>
            </View>

            {/* Teaching vs Non-Teaching Division */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                School Staff Division
              </Text>
              <View style={styles.twoColRow}>
                <TactileOptionButton
                  selected={staffCategory === 'teaching'}
                  onClick={() => handleSelectCategory('teaching')}
                  style={[
                    styles.divCard,
                    {
                      backgroundColor: staffCategory === 'teaching' ? theme.accentSoft : theme.bgMuted,
                      borderColor: staffCategory === 'teaching' ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <View style={styles.divHead}>
                    <BookOpen size={15} color={theme.accent} />
                    <Text style={[styles.divTitle, { color: theme.textPrimary }]}>
                      Teaching Staff
                    </Text>
                  </View>
                  <Text style={[styles.divSub, { color: theme.textMuted }]}>
                    Faculty, Lab Teachers, Exam Cell
                  </Text>
                </TactileOptionButton>

                <TactileOptionButton
                  selected={staffCategory === 'non_teaching'}
                  onClick={() => handleSelectCategory('non_teaching')}
                  style={[
                    styles.divCard,
                    {
                      backgroundColor: staffCategory === 'non_teaching' ? theme.accentSoft : theme.bgMuted,
                      borderColor: staffCategory === 'non_teaching' ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <View style={styles.divHead}>
                    <Wrench size={15} color={theme.accent} />
                    <Text style={[styles.divTitle, { color: theme.textPrimary }]}>
                      Non-Teaching Staff
                    </Text>
                  </View>
                  <Text style={[styles.divSub, { color: theme.textMuted }]}>
                    Utility, Transport, Electrical, Office
                  </Text>
                </TactileOptionButton>
              </View>
            </View>

            <RNInput
              theme={theme}
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="e.g., Meena Sundaram"
              accessibilityLabel="Name"
            />

            <View style={styles.twoColRow}>
              <View style={{ flex: 1, minWidth: 180 }}>
                <RNInput
                  theme={theme}
                  label="Phone Number"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="+91 98400 11223"
                  accessibilityLabel="Phone Number"
                  leftIcon={<Phone size={15} color={theme.textMuted} />}
                />
              </View>
              <View style={{ flex: 1, minWidth: 180 }}>
                <RNInput
                  theme={theme}
                  label="Google Sign-In Mail ID"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="staff@gmail.com"
                  accessibilityLabel="Google Sign-In Mail ID"
                  leftIcon={<Mail size={15} color={theme.textMuted} />}
                />
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1, minWidth: 180 }}>
                <RNSelect
                  theme={theme}
                  label="Access Mode / Role"
                  value={role}
                  disabled={isProtectedAdmin}
                  options={
                    isCallerSuperadmin
                      ? [
                          { value: 'admin', label: 'Admin (Manage Staff & Works)' },
                          { value: 'lead', label: 'Lead (Assign & Monitor Works)' },
                          { value: 'staff', label: 'Staff (Teaching / Field Work)' },
                          { value: 'non_staff', label: 'Non-Staff (Utility / Support)' },
                        ]
                      : [
                          { value: 'staff', label: 'Staff (Teaching / Field Work)' },
                          { value: 'non_staff', label: 'Non-Staff (Utility / Support)' },
                          { value: 'lead', label: 'Lead (Assign & Monitor Works)' },
                        ]
                  }
                  onValueChange={(val) => setRole(val as UserRole)}
                  accessibilityLabel="Access Mode / Role"
                />
              </View>

              <View style={{ flex: 1, minWidth: 180 }}>
                <RNSelect
                  theme={theme}
                  label="Staff Status"
                  value={staffStatus}
                  options={[
                    { value: 'active', label: 'Active (Always Ready)' },
                    { value: 'on_duty', label: 'On Duty (Scheduled Work)' },
                    { value: 'busy', label: 'Busy' },
                    { value: 'offline', label: 'Offline' },
                  ]}
                  onValueChange={(val) => setStaffStatus(val as StaffStatus)}
                  accessibilityLabel="Staff Status"
                />
              </View>
            </View>

            {/* Department + Suggestions */}
            <View style={{ gap: 8 }}>
              <RNInput
                theme={theme}
                label="School Wing / Department"
                value={department}
                onChangeText={setDepartment}
                placeholder="e.g., Campus Utility & Maintenance"
                accessibilityLabel="School Wing / Department"
                leftIcon={<Building2 size={15} color={theme.textMuted} />}
              />
              <View style={styles.suggestionsWrap}>
                {deptSuggestions.map((sug) => {
                  const active = department.trim() === sug;
                  return (
                    <Pressable
                      key={sug}
                      onPress={() => setDepartment(sug)}
                      style={[
                        styles.suggestionChip,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.bgMuted,
                          borderColor: active ? theme.accent : theme.border,
                        },
                        Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                      ]}
                    >
                      <Text
                        style={[
                          styles.suggestionText,
                          { color: active ? theme.accentText : theme.textSecondary },
                        ]}
                      >
                        {sug}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {role === 'staff' && leads.length > 0 ? (
              <RNSelect
                theme={theme}
                label="Reporting Lead"
                value={leadId}
                options={leads.map((l) => ({ value: l.uid, label: l.name }))}
                onValueChange={setLeadId}
                accessibilityLabel="Reporting Lead"
              />
            ) : null}

            {role === 'lead' ? (
              <Pressable
                onPress={() => setIsNextImportantLead((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isNextImportantLead }}
                style={[
                  styles.checkboxBanner,
                  { backgroundColor: theme.amberSoft, borderColor: theme.amberBorder },
                ]}
              >
                <View
                  style={[
                    styles.checkBoxSquare,
                    {
                      backgroundColor: isNextImportantLead ? theme.amber : theme.bgSurface,
                      borderColor: theme.amber,
                    },
                  ]}
                >
                  {isNextImportantLead ? <Check size={12} color="#FFFFFF" /> : null}
                </View>
                <Star size={15} color={theme.amber} />
                <Text style={[styles.checkboxLabel, { color: theme.amberText }]}>
                  Set as Next-Important Lead (highlighted across all dashboards)
                </Text>
              </Pressable>
            ) : null}

            {error ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                ]}
              >
                <Text style={[styles.errorText, { color: theme.dangerText }]}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.footerActions,
              { borderTopColor: theme.border, backgroundColor: theme.bgSurface },
            ]}
          >
            <RNButton theme={theme} variant="secondary" label="Cancel" onPress={onClose} />
            <RNButton
              theme={theme}
              variant="primary"
              label={isEditing ? 'Save Changes' : 'Create Staff'}
              onPress={handleSubmit}
            />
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
    padding: 14,
  },
  dialog: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '92%',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: 18,
    gap: 14,
  },
  fieldLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  divCard: {
    flex: 1,
    minWidth: 165,
    borderRadius: 15,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  divHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  divTitle: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
  },
  divSub: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  suggestionText: {
    fontFamily: RN_FONTS.body,
    fontSize: 11,
    fontWeight: '600',
  },
  checkboxBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
  },
  checkBoxSquare: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxLabel: {
    flex: 1,
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '700',
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
