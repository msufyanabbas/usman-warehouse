import React, { useLayoutEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Plus, RotateCcw, Activity, Undo2, Download } from 'lucide-react-native';
import { useAssignments, useCreateReturnRequest, useCreateUsage, useWorkers, useInventory, useCreateAssignment, useReturnAssignment } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useExcelExport } from '../../hooks/useExcelExport';
import SerialNumberBadges from '../../components/SerialNumberBadges';
import { useTheme, spacing, radius } from '../../theme';
import { BottomSheet, Input, Select, Badge, EmptyState, Loading, HeaderButton } from '../../components/UI';
import { Assignment } from '../../types';
import { format, formatDistanceToNow } from 'date-fns';

export default function AssignmentsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: assignments = [], isLoading, refetch } = useAssignments();
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  const { data: inventory = [] } = useInventory();
  const createReturn = useCreateReturnRequest();
  const createUsage = useCreateUsage();
  const createAssignment = useCreateAssignment();
  const returnAssignment = useReturnAssignment();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const navigation = useNavigation<any>();
  const { exportToExcel, exporting } = useExcelExport();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [workerFilter, setWorkerFilter] = useState('');
  const [returnTarget, setReturnTarget] = useState<Assignment | null>(null);
  const [directTarget, setDirectTarget] = useState<Assignment | null>(null);
  const [directQty, setDirectQty] = useState('1');
  const [directNote, setDirectNote] = useState('');
  const [usageTarget, setUsageTarget] = useState<Assignment | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [returnQty, setReturnQty] = useState('1');
  const [returnNote, setReturnNote] = useState('');
  const [taskNo, setTaskNo] = useState('');
  const [usageQty, setUsageQty] = useState('1');
  const [usageProject, setUsageProject] = useState('');
  const [usageNote, setUsageNote] = useState('');
  const [usageDate, setUsageDate] = useState('');
  const [assignWorker, setAssignWorker] = useState('');
  const [assignItem, setAssignItem] = useState('');
  const [assignQty, setAssignQty] = useState('1');
  const [assignNote, setAssignNote] = useState('');

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };
  // Same filters as the web Assignments page (defaults to active, like web).
  const allAssignments = assignments as Assignment[];
  const list = allAssignments.filter(a => {
    const q = search.toLowerCase();
    const matchSearch = !q || a.item?.name?.toLowerCase().includes(q) ||
      a.assignedTo?.firstName?.toLowerCase().includes(q) || a.item?.sku?.toLowerCase().includes(q);
    return matchSearch &&
      (!statusFilter || a.status === statusFilter) &&
      (!workerFilter || a.assignedToId === workerFilter);
  });
  const availableItems = (inventory as any[]).filter((i: any) => i.availableQuantity > 0);

  const handleReturn = async () => {
    if (!returnTarget) return;
    await createReturn.mutateAsync({ assignmentId: returnTarget.id, itemId: returnTarget.itemId, quantity: parseInt(returnQty) || 1, notes: returnNote });
    setReturnTarget(null);
  };

  /**
   * A manager books stock straight back in — no approval step, because the
   * person who would approve it is the one doing it. Workers keep the request
   * flow above.
   */
  const handleDirectReturn = async () => {
    if (!directTarget) return;
    try {
      await returnAssignment.mutateAsync({
        id: directTarget.id,
        quantity: parseInt(directQty) || 1,
        notes: directNote || undefined,
      });
      setDirectTarget(null);
    } catch {
      // The mutation hook has already surfaced the message.
    }
  };

  const handleUsage = async () => {
    if (!usageTarget) return;
    await createUsage.mutateAsync({ itemId: usageTarget.itemId, assignmentId: usageTarget.id, quantityUsed: parseInt(usageQty) || 1, taskNo, projectName: usageProject, notes: usageNote, usedAt: usageDate || undefined });
    setUsageTarget(null);
    setTaskNo(''); setUsageQty('1'); setUsageProject(''); setUsageNote(''); setUsageDate('');
  };

  const handleAssign = async () => {
    await createAssignment.mutateAsync({ assignedToId: assignWorker, itemId: assignItem, quantity: parseInt(assignQty) || 1, notes: assignNote });
    setShowAssign(false);
    setAssignWorker(''); setAssignItem(''); setAssignQty('1'); setAssignNote('');
  };

  const handleExport = () => exportToExcel(
    list.map(a => ({
      'Item': a.item?.name || '',
      'SKU': a.item?.sku || '',
      'Serial No.': a.item?.serialNumber || '',
      'Assigned To': [a.assignedTo?.firstName, a.assignedTo?.lastName].filter(Boolean).join(' '),
      'Quantity': a.quantity,
      'Status': a.status,
      'Date': a.createdAt ? format(new Date(a.createdAt), 'yyyy-MM-dd') : '',
    })),
    'assignments.xlsx',
    'Assignments',
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          Icon={Download}
          onPress={handleExport}
          disabled={exporting || list.length === 0}
          accessibilityLabel="Export assignments to Excel"
        />
      ),
    });
  }, [navigation, list, exporting]);

  const renderItem = ({ item: a }: { item: Assignment }) => {
    const canAct = isManager || a.assignedToId === user?.id;
    return (
      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemName, { color: colors.text }]}>{a.item?.name}</Text>
            <Text style={[styles.itemSku, { color: colors.text3 }]}>{a.item?.sku}</Text>
          </View>
          <Badge label={`${a.quantity}×`} variant="blue" />
        </View>
        <View style={styles.workerRow}>
          <Text style={[styles.workerLabel, { color: colors.text3 }]}>Assigned to</Text>
          <Text style={[styles.workerName, { color: colors.text2 }]}>{a.assignedTo?.firstName} {a.assignedTo?.lastName}</Text>
          <Text style={[styles.timeAgo, { color: colors.text3 }]}>{formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}</Text>
        </View>
        {!!a.item?.serialNumber && <SerialNumberBadges value={a.item.serialNumber} maxShow={6} />}
        {canAct && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => { setUsageTarget(a); setUsageProject((a.item as any)?.projectName || ''); setUsageQty('1'); setTaskNo(''); setUsageNote(''); setUsageDate(''); }}
            >
              <Activity size={14} color={colors.accent} />
              <Text style={[styles.actionText, { color: colors.accent }]}>Log Use</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => { setReturnTarget(a); setReturnQty('1'); setReturnNote(''); }}
            >
              <RotateCcw size={14} color={colors.text2} />
              <Text style={[styles.actionText, { color: colors.text2 }]}>Request Return</Text>
            </TouchableOpacity>
            {isManager && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.greenDim, borderColor: 'rgba(34,197,94,0.2)' }]}
                onPress={() => { setDirectTarget(a); setDirectQty(String(a.quantity)); setDirectNote(''); }}
              >
                <Undo2 size={14} color={colors.green} />
                <Text style={[styles.actionText, { color: colors.green }]}>Return Now</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {isManager && (
        <View style={styles.topBar}>
          <TouchableOpacity style={[styles.assignBtn, { backgroundColor: colors.accent }]} onPress={() => setShowAssign(true)}>
            <Plus size={16} color="#fff" />
            <Text style={styles.assignBtnText}>Assign Items</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Input value={search} onChangeText={setSearch} placeholder="Search item, SKU, worker…" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Select value={statusFilter} onChange={setStatusFilter} placeholder="All Statuses" options={[
              { label: 'All Statuses', value: '' },
              { label: 'Active', value: 'active' },
              { label: 'Returned', value: 'returned' },
              { label: 'Transferred', value: 'transferred' },
            ]} />
          </View>
          {isManager && (
            <View style={{ flex: 1 }}>
              <Select value={workerFilter} onChange={setWorkerFilter} placeholder="All Workers" options={[
                { label: 'All Workers', value: '' },
                ...(workers as any[]).map((w: any) => ({ label: `${w.firstName} ${w.lastName}`, value: w.id })),
              ]} />
            </View>
          )}
        </View>
      </View>

      {isLoading ? <Loading /> : list.length === 0 ? (
        <EmptyState message="No assignments found" sub={allAssignments.length ? 'Try adjusting your filters' : 'Assign items to workers to get started'} />
      ) : (
        <FlatList
          data={list} keyExtractor={a => a.id} renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}

      <BottomSheet visible={!!returnTarget} onClose={() => setReturnTarget(null)} title="Request Return"
        footer={<>
          <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setReturnTarget(null)}>
            <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, createReturn.isPending && { opacity: 0.5 }]} onPress={handleReturn} disabled={createReturn.isPending}>
            <Text style={styles.submitText}>{createReturn.isPending ? 'Submitting…' : 'Submit Request'}</Text>
          </TouchableOpacity>
        </>}>
        {returnTarget && (
          <View>
            <View style={[styles.infoBox, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.infoName, { color: colors.text }]}>{returnTarget.item?.name}</Text>
              <Text style={[styles.infoSub, { color: colors.text2 }]}>Assigned: <Text style={{ color: colors.text, fontWeight: '700' }}>{returnTarget.quantity}</Text></Text>
            </View>
            <View style={[styles.warningBox, { backgroundColor: colors.yellowDim, borderColor: 'rgba(245,158,11,0.2)' }]}>
              <Text style={[styles.warningText, { color: colors.yellow }]}>Return request requires manager approval before items are returned to stock.</Text>
            </View>
            <Input label="Quantity to return" value={returnQty} onChangeText={setReturnQty} keyboardType="numeric" required />
            <Input label="Notes (optional)" value={returnNote} onChangeText={setReturnNote} multiline numberOfLines={3} />
          </View>
        )}
      </BottomSheet>

      <BottomSheet visible={!!directTarget} onClose={() => setDirectTarget(null)} title="Return to Stock"
        footer={<>
          <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setDirectTarget(null)}>
            <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: colors.green },
              (returnAssignment.isPending || (parseInt(directQty) || 0) < 1) && { opacity: 0.5 },
            ]}
            onPress={handleDirectReturn}
            disabled={returnAssignment.isPending || (parseInt(directQty) || 0) < 1}
          >
            <Text style={styles.submitText}>{returnAssignment.isPending ? 'Returning…' : 'Return to Stock'}</Text>
          </TouchableOpacity>
        </>}>
        {directTarget && (
          <View>
            <View style={[styles.infoBox, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.infoName, { color: colors.text }]}>{directTarget.item?.name}</Text>
              <Text style={[styles.infoSub, { color: colors.text2 }]}>
                Assigned: <Text style={{ color: colors.text, fontWeight: '700' }}>{directTarget.quantity}</Text>
                {'  ·  '}{directTarget.assignedTo?.firstName} {directTarget.assignedTo?.lastName}
              </Text>
            </View>
            <View style={[styles.warningBox, { backgroundColor: colors.greenDim, borderColor: 'rgba(34,197,94,0.2)' }]}>
              <Text style={[styles.warningText, { color: colors.green }]}>
                This books the stock back in immediately — no approval step. Returning the full
                quantity closes the assignment.
              </Text>
            </View>
            <Input label="Quantity to return" value={directQty} onChangeText={setDirectQty} keyboardType="numeric" required />
            <Input label="Notes (optional)" value={directNote} onChangeText={setDirectNote} multiline numberOfLines={2} />
          </View>
        )}
      </BottomSheet>

      <BottomSheet visible={!!usageTarget} onClose={() => setUsageTarget(null)} title="Log Item Usage"
        footer={<>
          <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setUsageTarget(null)}>
            <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, (createUsage.isPending || !taskNo || !usageProject) && { opacity: 0.5 }]} onPress={handleUsage} disabled={createUsage.isPending || !taskNo || !usageProject}>
            <Text style={styles.submitText}>{createUsage.isPending ? 'Logging…' : 'Log Usage'}</Text>
          </TouchableOpacity>
        </>}>
        {usageTarget && (
          <View>
            <View style={[styles.infoBox, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.infoName, { color: colors.text }]}>{usageTarget.item?.name}</Text>
              <Text style={[styles.infoSub, { color: colors.text2 }]}>Assigned: <Text style={{ color: colors.text, fontWeight: '700' }}>{usageTarget.quantity}</Text></Text>
            </View>
            <Input label="Task No." value={taskNo} onChangeText={setTaskNo} placeholder="e.g. TASK-001" required />
            <Input label="Quantity Used" value={usageQty} onChangeText={setUsageQty} keyboardType="numeric" required />
            <Input label="Project Name" value={usageProject} onChangeText={setUsageProject} required />
            <Input label="Date Used (optional)" value={usageDate} onChangeText={setUsageDate} placeholder="YYYY-MM-DD" />
            <Input label="Notes (optional)" value={usageNote} onChangeText={setUsageNote} multiline numberOfLines={2} />
          </View>
        )}
      </BottomSheet>

      <BottomSheet visible={showAssign} onClose={() => setShowAssign(false)} title="Assign Items"
        footer={<>
          <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowAssign(false)}>
            <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, (createAssignment.isPending || !assignWorker || !assignItem) && { opacity: 0.5 }]} onPress={handleAssign} disabled={createAssignment.isPending || !assignWorker || !assignItem}>
            <Text style={styles.submitText}>{createAssignment.isPending ? 'Assigning…' : 'Assign'}</Text>
          </TouchableOpacity>
        </>}>
        <Select label="Worker" value={assignWorker} onChange={setAssignWorker} placeholder="Select worker…" options={(workers as any[]).map((w: any) => ({ label: `${w.firstName} ${w.lastName}`, value: w.id }))} />
        <Select label="Item" value={assignItem} onChange={setAssignItem} placeholder="Select item…" options={availableItems.map((i: any) => ({ label: `${i.name} (${i.availableQuantity} avail.)`, value: i.id }))} />
        <Input label="Quantity" value={assignQty} onChangeText={setAssignQty} keyboardType="numeric" required />
        <Input label="Notes (optional)" value={assignNote} onChangeText={setAssignNote} multiline numberOfLines={2} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { padding: spacing.md, paddingBottom: 8 },
  assignBtn: { borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
  assignBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: spacing.md, paddingTop: 8, paddingBottom: 32 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  itemName: { fontSize: 14, fontWeight: '600' },
  itemSku: { fontSize: 11, marginTop: 2 },
  workerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  workerLabel: { fontSize: 12 },
  workerName: { fontSize: 12, fontWeight: '500', flex: 1 },
  timeAgo: { fontSize: 11 },
  actions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.sm, padding: 9, borderWidth: 1 },
  actionText: { fontSize: 12, fontWeight: '500' },
  infoBox: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  infoName: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  infoSub: { fontSize: 13 },
  warningBox: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1 },
  warningText: { fontSize: 12, lineHeight: 18 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});