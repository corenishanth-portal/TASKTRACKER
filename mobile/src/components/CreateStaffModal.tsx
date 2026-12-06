import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, X } from 'lucide-react-native';
import { useTaskTrackStore } from '../store/useTaskTrackStore';
import { useAppTheme } from '../theme/theme';
import {
  StaffCategory,
  StaffStatus,
  UserProfile,
  UserRole,
} from '../types/domain';
import { AppAvatar, AppButton } from './UIPrimitives';

export function CreateStaffModal({
  visible,
  editingMember,
  onClose,
}: {
  visible: boolean;
  editingMember?: UserProfile | null;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const addTeamMember = useTaskTrackStore((s) => s.addTeamMember);
  const updateTeamMember = useTaskTrackStore((s) => s.updateTeamMember);
  const uploadAvatar = useTaskTrackStore((s) => s.uploadAvatar);
  const users = useTaskTrackStore((s) => s.users);
  const activeDemoUid = useTaskTrackStore((s) => s.activeDemoUid);
  const currentUser = users.find((u) => u.uid === activeDemoUid) || users[0];
  const isCallerSuperadmin =
    currentUser?.email.toLowerCase() === 'corenishanth@gmail.com';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('School Campus');
  const [role, setRole] = useState<UserRole>('staff');
  const [staffCategory, setStaffCategory] = useState<StaffCategory>('non_teaching');
  const [staffStatus, setStaffStatus] = useState<StaffStatus>('active');
  const [isNextImportantLead, setIsNextImportantLead] = useState(false);
  const [localAvatarUri, setLocalAvatarUri] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editingMember) {
      setName(editingMember.name);
      setEmail(editingMember.email);
      setPhone(editingMember.phone);
      setDepartment(editingMember.department || 'School Campus');
      setRole(editingMember.role);
      setStaffCategory(editingMember.staffCategory || 'non_teaching');
      setStaffStatus(editingMember.staffStatus);
      setIsNextImportantLead(Boolean(editingMember.isNextImportantLead));
      setLocalAvatarUri(editingMember.avatarUrl);
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setDepartment('School Campus');
      setRole(isCallerSuperadmin ? 'admin' : 'staff');
      setStaffCategory('non_teaching');
      setStaffStatus('active');
      setIsNextImportantLead(false);
      setLocalAvatarUri(undefined);
    }
  }, [visible, editingMember]);

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      setLocalAvatarUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      if (editingMember) {
        const res = updateTeamMember(editingMember.uid, {
          name,
          email,
          phone,
          department,
          role,
          staffCategory,
          staffStatus,
          isNextImportantLead,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to update member.');
          return;
        }
        if (localAvatarUri && localAvatarUri !== editingMember.avatarUrl) {
          await uploadAvatar(editingMember.uid, localAvatarUri).catch(() => undefined);
        }
      } else {
        const res = addTeamMember({
          name,
          email,
          phone,
          department,
          role,
          staffCategory,
          staffStatus,
          isNextImportantLead,
        });
        if (!res.ok || !res.member) {
          setError(res.error || 'Failed to add member.');
          return;
        }
        if (localAvatarUri) {
          await uploadAvatar(res.member.uid, localAvatarUri).catch(() => undefined);
        }
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
            {editingMember ? 'Edit Team Member' : 'Add Staff / Lead'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <X size={22} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.avatarSection}>
            <AppAvatar name={name || 'Member'} uri={localAvatarUri} size={72} />
            <AppButton
              title="Upload Photo"
              variant="secondary"
              size="sm"
              onPress={pickAvatar}
              icon={<Camera size={14} color={theme.textPrimary} />}
            />
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Full Name *</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Karthik S"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>Email ID *</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="member@school.org"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>Phone *</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+91 98400 00000"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>Department</Text>
          <TextInput
            value={department}
            onChangeText={setDepartment}
            placeholder="Campus Utility & Maintenance"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>Role</Text>
          <View style={styles.chipsRow}>
            {(isCallerSuperadmin && !editingMember
              ? (['admin'] as UserRole[])
              : isCallerSuperadmin
                ? (['staff', 'lead', 'admin'] as UserRole[])
                : (['staff', 'lead'] as UserRole[])
            ).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: role === r ? theme.accent : theme.bgSurface,
                    borderColor: role === r ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: role === r ? '#FFFFFF' : theme.textPrimary,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  {r.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Category</Text>
          <View style={styles.chipsRow}>
            {(['teaching', 'non_teaching'] as StaffCategory[]).map((c) => (
              <Pressable
                key={c}
                onPress={() => setStaffCategory(c)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      staffCategory === c ? theme.teal : theme.bgSurface,
                    borderColor:
                      staffCategory === c ? theme.teal : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: staffCategory === c ? '#FFFFFF' : theme.textPrimary,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  {c === 'teaching' ? 'Teaching' : 'Non-Teaching'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Status</Text>
          <View style={styles.chipsRow}>
            {(['active', 'on_duty', 'busy', 'offline'] as StaffStatus[]).map((st) => (
              <Pressable
                key={st}
                onPress={() => setStaffStatus(st)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      staffStatus === st ? theme.accentSoft : theme.bgSurface,
                    borderColor:
                      staffStatus === st ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      staffStatus === st ? theme.accentText : theme.textPrimary,
                    fontWeight: '600',
                    fontSize: 12,
                  }}
                >
                  {st.replace('_', ' ').toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          {role === 'lead' ? (
            <View style={styles.switchRow}>
              <Text style={[styles.label, { color: theme.textPrimary, marginTop: 0 }]}>
                Set as Next-Important Lead
              </Text>
              <Switch
                value={isNextImportantLead}
                onValueChange={setIsNextImportantLead}
                trackColor={{ true: theme.accent, false: theme.border }}
              />
            </View>
          ) : null}

          {error ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
          ) : null}

          <View style={styles.footerBtns}>
            <AppButton
              title={editingMember ? 'Save Member' : 'Create Member'}
              onPress={handleSave}
              loading={saving}
              size="lg"
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 40 },
  avatarSection: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  errorText: { fontSize: 13, fontWeight: '600', marginTop: 8 },
  footerBtns: { marginTop: 20 },
});
