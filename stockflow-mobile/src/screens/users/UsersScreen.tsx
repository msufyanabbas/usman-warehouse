import React, { useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useDeactivateUser, useResetPassword } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';
import { BottomSheet, Input, Select, EmptyState, Loading, statusBadge } from '../../components/UI';
import { User } from '../../types';

const ROLES = [
  { label: 'Admin', value: 'admin' },
  { label: 'Manager', value: 'manager' },
  { label: 'Worker', value: 'worker' },
];
const DEPARTMENTS = ['Warehouse', 'Logistics', 'Safety', 'Maintenance', 'Operations', 'Management']
  .map(d => ({ label: d, value: d }));

function getRoleColors(role: string, colors: any) {
  if (role === 'admin') return { bg: colors.purpleDim, text: colors.purple };
  if (role === 'manager') return { bg: colors.yellowDim, text: colors.yellow };
  return { bg: colors.greenDim, text: colors.green };
}

// ── Form defined OUTSIDE component to prevent remount on every keystroke ──
function UserForm({
  isCreate,
  fEmail, setFEmail,
  fPassword, setFPassword,
  fFirst, setFFirst,
  fLast, setFLast,
  fRole, setFRole,
  fDept, setFDept,
  fPhone, setFPhone,
}: {
  isCreate?: boolean;
  fEmail: string; setFEmail: (v: string) => void;
  fPassword: string; setFPassword: (v: string) => void;
  fFirst: string; setFFirst: (v: string) => void;
  fLast: string; setFLast: (v: string) => void;
  fRole: string; setFRole: (v: string) => void;
  fDept: string; setFDept: (v: string) => void;
  fPhone: string; setFPhone: (v: string) => void;
}) {
  return (
    <>
      {isCreate && (
        <>
          <Input
            label="Email"
            value={fEmail}
            onChangeText={setFEmail}
            keyboardType="email-address"
            placeholder="user@company.com"
            required
          />
          <Input
            label="Password"
            value={fPassword}
            onChangeText={setFPassword}
            secureTextEntry
            placeholder="Min 6 characters"
            required
          />
        </>
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Input label="First Name" value={fFirst} onChangeText={setFFirst} placeholder="First" required />
        </View>
        <View style={{ flex: 1 }}>
          <Input label="Last Name" value={fLast} onChangeText={setFLast} placeholder="Last" required />
        </View>
      </View>
      <Select label="Role" value={fRole} onChange={setFRole} options={ROLES} />
      <Select label="Department" value={fDept} onChange={setFDept} placeholder="Select department" options={DEPARTMENTS} />
      <Input
        label="Phone (optional)"
        value={fPhone}
        onChangeText={setFPhone}
        keyboardType="phone-pad"
        placeholder="+966 50 000 0000"
      />
    </>
  );
}

export default function UsersScreen() {
  const { colors } = useTheme();
  const { user: currentUser } = useAuth();
  const { data: users = [], isLoading, refetch } = useUsers();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();
  const deactivateUser = useDeactivateUser();
  const resetPassword = useResetPassword();

  const isAdmin = currentUser?.role === 'admin';
  const isManager = currentUser?.role === 'manager';

  // Same rule the server enforces: a manager may only reset a worker, an admin
  // anyone but a fellow admin — their own account excepted.
  const canResetPassword = (u: User) => {
    if (isAdmin) return u.role !== 'admin' || u.id === currentUser?.id;
    if (isManager) return u.role === 'worker';
    return false;
  };

  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);

  // Separate state for create and edit forms to avoid cross-contamination
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cFirst, setCFirst] = useState('');
  const [cLast, setCLast] = useState('');
  const [cRole, setCRole] = useState('worker');
  const [cDept, setCDept] = useState('');
  const [cPhone, setCPhone] = useState('');

  const [eFirst, setEFirst] = useState('');
  const [eLast, setELast] = useState('');
  const [eRole, setERole] = useState('worker');
  const [eDept, setEDept] = useState('');
  const [ePhone, setEPhone] = useState('');

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [rPassword, setRPassword] = useState('');
  const [rConfirm, setRConfirm] = useState('');

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const openCreate = () => {
    setCEmail(''); setCPassword(''); setCFirst(''); setCLast('');
    setCRole('worker'); setCDept(''); setCPhone('');
    setShowCreate(true);
  };

  const openEdit = (u: User) => {
    setEFirst(u.firstName);
    setELast(u.lastName);
    setERole(u.role);
    setEDept(u.department || '');
    setEPhone(u.phone || '');
    setEditTarget(u);
  };

  const handleCreate = async () => {
    if (!cEmail || !cPassword || !cFirst || !cLast) {
      Alert.alert('Required Fields', 'Please fill in Email, Password, First Name and Last Name.');
      return;
    }
    await createUser.mutateAsync({
      email: cEmail, password: cPassword,
      firstName: cFirst, lastName: cLast,
      role: cRole,
      department: cDept || undefined,
      phone: cPhone || undefined,
    });
    setShowCreate(false);
  };

  const handleUpdate = async () => {
    if (!editTarget) return;
    if (!eFirst.trim() || !eLast.trim()) {
      Alert.alert('Required Fields', 'Please fill in First Name and Last Name.');
      return;
    }
    await updateUser.mutateAsync({
      id: editTarget.id,
      data: {
        firstName: eFirst, lastName: eLast,
        role: eRole,
        // Sent as '' (not dropped) so clearing these actually clears them — same as web.
        department: eDept ?? '',
        phone: ePhone ?? '',
      },
    });
    setEditTarget(null);
  };

  const handleDeactivate = (u: User) => {
    Alert.alert('Deactivate User', `Deactivate ${u.firstName} ${u.lastName}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Deactivate', style: 'destructive', onPress: () => deactivateUser.mutate(u.id) },
    ]);
  };

  const closeReset = () => {
    setResetTarget(null);
    setRPassword('');
    setRConfirm('');
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    if (rPassword.length < 6) {
      Alert.alert('Password too short', 'Password must be at least 6 characters.');
      return;
    }
    if (rPassword !== rConfirm) {
      Alert.alert('Passwords do not match', 'Both fields must be identical.');
      return;
    }
    try {
      await resetPassword.mutateAsync({ id: resetTarget.id, newPassword: rPassword });
      closeReset();
    } catch {
      // The hook already surfaces the server's message.
    }
  };

  const handleDelete = (u: User) => {
    Alert.alert(
      'Delete User',
      `Permanently delete ${u.firstName} ${u.lastName}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteUser.mutate(u.id) },
      ]
    );
  };

  const renderItem = ({ item: u }: { item: User }) => {
    const rc = getRoleColors(u.role, colors);
    return (
      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <View style={[styles.avatar, { backgroundColor: rc.bg }]}>
            <Text style={[styles.avatarText, { color: rc.text }]}>
              {u.firstName[0]}{u.lastName[0]}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.userName, { color: colors.text }]}>{u.firstName} {u.lastName}</Text>
            <Text style={[styles.userEmail, { color: colors.text3 }]}>{u.email}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {statusBadge(u.role)}
            {statusBadge(u.isActive ? 'active' : 'cancelled')}
          </View>
        </View>

        {u.department && (
          <Text style={[styles.dept, { color: colors.text2 }]}>
            🏢 {u.department}{u.phone ? `  📞 ${u.phone}` : ''}
          </Text>
        )}

        {((isAdmin && u.id !== currentUser?.id) || canResetPassword(u)) && (
          <View style={styles.actions}>
            {isAdmin && u.id !== currentUser?.id && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => openEdit(u)}
            >
              <Text style={[styles.actionBtnText, { color: colors.text2 }]}>✏ Edit</Text>
            </TouchableOpacity>
            )}
            {canResetPassword(u) && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.accentDim, borderColor: colors.accent }]}
                onPress={() => { setRPassword(''); setRConfirm(''); setResetTarget(u); }}
              >
                <Text style={[styles.actionBtnText, { color: colors.accent }]}>🔑 Reset Password</Text>
              </TouchableOpacity>
            )}
            {isAdmin && u.id !== currentUser?.id && (<>
            {u.isActive ? (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.yellowDim, borderColor: 'rgba(245,158,11,0.3)' }]}
                onPress={() => handleDeactivate(u)}
              >
                <Text style={[styles.actionBtnText, { color: colors.yellow }]}>🚫 Deactivate</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.greenDim, borderColor: 'rgba(34,197,94,0.3)' }]}
                onPress={() => updateUser.mutate({ id: u.id, data: { isActive: true } })}
              >
                <Text style={[styles.actionBtnText, { color: colors.green }]}>✓ Activate</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.3)' }]}
              onPress={() => handleDelete(u)}
            >
              <Text style={[styles.actionBtnText, { color: colors.red }]}>🗑 Delete</Text>
            </TouchableOpacity>
            </>)}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {isAdmin && (
        <View style={{ padding: spacing.md }}>
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: colors.accent }]}
            onPress={openCreate}
          >
            <Text style={styles.createBtnText}>+ Add User</Text>
          </TouchableOpacity>
        </View>
      )}

      {isLoading ? <Loading /> : (users as User[]).length === 0 ? (
        <EmptyState message="No users found" />
      ) : (
        <FlatList
          data={users as User[]}
          keyExtractor={u => u.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      {/* Create Modal */}
      <BottomSheet
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        title="Add New User"
        footer={
          <>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={() => setShowCreate(false)}
            >
              <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.accent },
                (createUser.isPending || !cEmail || !cFirst || !cLast || !cPassword) && { opacity: 0.5 }]}
              onPress={handleCreate}
              disabled={createUser.isPending || !cEmail || !cFirst || !cLast || !cPassword}
            >
              <Text style={styles.submitText}>
                {createUser.isPending ? 'Creating…' : 'Create User'}
              </Text>
            </TouchableOpacity>
          </>
        }
      >
        <UserForm
          isCreate
          fEmail={cEmail} setFEmail={setCEmail}
          fPassword={cPassword} setFPassword={setCPassword}
          fFirst={cFirst} setFFirst={setCFirst}
          fLast={cLast} setFLast={setCLast}
          fRole={cRole} setFRole={setCRole}
          fDept={cDept} setFDept={setCDept}
          fPhone={cPhone} setFPhone={setCPhone}
        />
      </BottomSheet>

      {/* Edit Modal */}
      <BottomSheet
        visible={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Edit — ${editTarget?.firstName} ${editTarget?.lastName}`}
        footer={
          <>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={() => setEditTarget(null)}
            >
              <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.accent },
                updateUser.isPending && { opacity: 0.5 }]}
              onPress={handleUpdate}
              disabled={updateUser.isPending}
            >
              <Text style={styles.submitText}>
                {updateUser.isPending ? 'Saving…' : 'Save Changes'}
              </Text>
            </TouchableOpacity>
          </>
        }
      >
        <UserForm
          fEmail='' setFEmail={() => {}}
          fPassword='' setFPassword={() => {}}
          fFirst={eFirst} setFFirst={setEFirst}
          fLast={eLast} setFLast={setELast}
          fRole={eRole} setFRole={setERole}
          fDept={eDept} setFDept={setEDept}
          fPhone={ePhone} setFPhone={setEPhone}
        />
      </BottomSheet>

      {/* Reset Password Modal */}
      <BottomSheet
        visible={!!resetTarget}
        onClose={closeReset}
        title={`Reset Password — ${resetTarget?.firstName ?? ''} ${resetTarget?.lastName ?? ''}`}
        footer={
          <>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={closeReset}
            >
              <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.accent },
                (resetPassword.isPending || !rPassword || !rConfirm) && { opacity: 0.5 }]}
              onPress={handleResetPassword}
              disabled={resetPassword.isPending || !rPassword || !rConfirm}
            >
              <Text style={styles.submitText}>
                {resetPassword.isPending ? 'Resetting…' : 'Reset Password'}
              </Text>
            </TouchableOpacity>
          </>
        }
      >
        <Text style={[styles.resetHint, { color: colors.text2 }]}>
          They will need this password the next time they sign in.
        </Text>
        <Input
          label="New Password"
          value={rPassword}
          onChangeText={setRPassword}
          secureTextEntry
          placeholder="Min 6 characters"
          required
        />
        <Input
          label="Confirm Password"
          value={rConfirm}
          onChangeText={setRConfirm}
          secureTextEntry
          placeholder="Repeat password"
          required
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  createBtn: { borderRadius: radius.md, padding: 12, alignItems: 'center' },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: spacing.md, paddingBottom: 32 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '700', fontSize: 15 },
  userName: { fontSize: 14, fontWeight: '600' },
  userEmail: { fontSize: 12, marginTop: 2 },
  dept: { fontSize: 12, marginBottom: 8 },
  resetHint: { fontSize: 12, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  actionBtn: { borderRadius: radius.sm, padding: 7, paddingHorizontal: 10, borderWidth: 1 },
  actionBtnText: { fontSize: 11, fontWeight: '500' },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});