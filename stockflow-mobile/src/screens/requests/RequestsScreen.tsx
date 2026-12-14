import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import {
  useTransferRequests, useReviewTransfer, useCancelTransfer, useCreateTransfer, useMyInventory, useWorkers,
  useReturnRequests, useReviewReturnRequest, useCancelReturnRequest,
  useItemRequests, useReviewItemRequest, useCancelItemRequest, useAssignmentForms,
} from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';
import { BottomSheet, Input, Select, EmptyState, statusBadge } from '../../components/UI';
import { formatDistanceToNow } from 'date-fns';

type Tab = 'transfers' | 'returns' | 'items';

const norm = (v?: string) => (v || '').trim().toLowerCase();

export default function RequestsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const [activeTab, setActiveTab] = useState<Tab>('transfers');
  const [refreshing, setRefreshing] = useState(false);

  const { data: transfers = [], refetch: refetchT } = useTransferRequests();
  const { data: myInventory = [] } = useMyInventory();
  const { data: workers = [] } = useWorkers();
  const { data: assignmentForms = [] } = useAssignmentForms();
  const reviewTransfer = useReviewTransfer();
  const cancelTransfer = useCancelTransfer();
  const createTransfer = useCreateTransfer();
  const { data: returns = [], refetch: refetchR } = useReturnRequests();
  const reviewReturn = useReviewReturnRequest();
  const cancelReturn = useCancelReturnRequest();
  const { data: itemReqs = [], refetch: refetchI } = useItemRequests();
  const reviewItem = useReviewItemRequest();
  const cancelItem = useCancelItemRequest();

  const [showNewTransfer, setShowNewTransfer] = useState(false);
  const [tFromAssign, setTFromAssign] = useState('');
  const [tToUser, setTToUser] = useState('');
  const [tQty, setTQty] = useState('1');
  const [tReason, setTReason] = useState('');
  const [rejectTarget, setRejectTarget] = useState<{ id: string; type: Tab; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const onRefresh = async () => { setRefreshing(true); await Promise.all([refetchT(), refetchR(), refetchI()]); setRefreshing(false); };

  const allAssignments = myInventory as any[];
  /**
   * Same rule as the web Transfers page: a worker may only move stock that was
   * issued to them on an assignment form (ASN). Managers see every holding.
   */
  const myIssuedAsn = useMemo(() => {
    const formIds = new Set<string>();
    const itemKeys = new Set<string>();
    if (isManager || !user?.id) return { formIds, itemKeys };
    for (const asn of assignmentForms as any[]) {
      if (asn.status !== 'issued' || asn.assignedToId !== user.id) continue;
      formIds.add(asn.id);
      for (const line of asn.items || []) {
        if (!(line.qtyIssued > 0)) continue;
        if (line.itemId) itemKeys.add(norm(line.itemId));
        if (line.itemCode) itemKeys.add(norm(line.itemCode));
      }
    }
    return { formIds, itemKeys };
  }, [assignmentForms, isManager, user?.id]);

  const assignOptions = (isManager
    ? allAssignments
    : allAssignments.filter((a: any) =>
        a.assignedToId === user?.id && (
          (a.assignmentFormId && myIssuedAsn.formIds.has(a.assignmentFormId)) ||
          myIssuedAsn.itemKeys.has(norm(a.itemId)) ||
          myIssuedAsn.itemKeys.has(norm(a.item?.sku))
        ))
  ).filter((a: any) => a.itemId && a.quantity > 0);
  const selectedAssign = allAssignments.find((a: any) => a.id === tFromAssign);
  const toWorkerOptions = (workers as any[]).filter((w: any) => selectedAssign ? w.id !== selectedAssign.assignedToId : w.id !== user?.id);

  const handleCreateTransfer = async () => {
    const qty = parseInt(tQty) || 1;
    if (selectedAssign && qty > selectedAssign.quantity) {
      Alert.alert('Quantity too high', `This holding only has ${selectedAssign.quantity} unit(s).`);
      return;
    }
    await createTransfer.mutateAsync({ sourceAssignmentId: tFromAssign, itemId: selectedAssign?.itemId || '', toUserId: tToUser, quantity: qty, reason: tReason.trim() || undefined });
    setShowNewTransfer(false); setTFromAssign(''); setTToUser(''); setTQty('1'); setTReason('');
  };

  const handleApprove = (id: string, type: Tab) => {
    Alert.alert('Approve', 'Approve this request?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve', onPress: () => {
        if (type === 'transfers') reviewTransfer.mutate({ id, action: 'approve' });
        else if (type === 'returns') reviewReturn.mutate({ id, action: 'approve' });
        else reviewItem.mutate({ id, action: 'approve' });
      }},
    ]);
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    const { id, type } = rejectTarget;
    if (type === 'transfers') await reviewTransfer.mutateAsync({ id, action: 'reject', rejectionReason: rejectReason });
    else if (type === 'returns') await reviewReturn.mutateAsync({ id, action: 'reject', rejectionReason: rejectReason });
    else await reviewItem.mutateAsync({ id, action: 'reject', rejectionReason: rejectReason });
    setRejectTarget(null); setRejectReason('');
  };

  const handleCancel = (id: string, type: Tab) => {
    Alert.alert('Cancel Request', 'Are you sure?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes, Cancel', style: 'destructive', onPress: () => {
        if (type === 'transfers') cancelTransfer.mutate(id);
        else if (type === 'returns') cancelReturn.mutate(id);
        else cancelItem.mutate(id);
      }},
    ]);
  };

  const renderCard = (item: any, type: Tab) => {
    const isPending = item.status === 'pending';
    const isOwner = type === 'transfers' ? item.fromUserId === user?.id : item.requestedById === user?.id;
    let title = '', sub = '';
    if (type === 'transfers') { title = `${item.fromUser?.firstName} → ${item.toUser?.firstName}`; sub = `${item.quantity}× ${item.item?.name}${item.reason ? ` · "${item.reason}"` : ''}`; }
    else if (type === 'returns') { title = `${item.requestedBy?.firstName} ${item.requestedBy?.lastName}`; sub = `Return ${item.quantity}× ${item.item?.name}${item.notes ? ` · "${item.notes}"` : ''}`; }
    else { title = `${item.requestedBy?.firstName} ${item.requestedBy?.lastName}`; sub = `Request ${item.quantity}× ${item.item?.name}${item.reason ? ` · "${item.reason}"` : ''}`; }

    return (
      <View key={item.id} style={[styles.reqCard, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <View style={styles.reqHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.reqTitle, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.reqSub, { color: colors.text2 }]} numberOfLines={2}>{sub}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {statusBadge(item.status)}
            <Text style={[styles.timeAgo, { color: colors.text3 }]}>{formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}</Text>
          </View>
        </View>

        {(item.status === 'approved' || item.status === 'rejected') && item.reviewedBy && (
          <View style={[styles.reviewBanner, { backgroundColor: item.status === 'approved' ? colors.greenDim : colors.redDim }]}>
            <Text style={{ fontSize: 12, color: item.status === 'approved' ? colors.green : colors.red }}>
              {item.status === 'approved' ? '✓' : '✗'} {item.status === 'approved' ? 'Approved' : 'Rejected'} by {item.reviewedBy.firstName}
              {item.rejectionReason ? ` — "${item.rejectionReason}"` : ''}
            </Text>
          </View>
        )}

        {isPending && (
          <View style={styles.reqActions}>
            {isManager && (
              <>
                <TouchableOpacity style={[styles.approveBtn, { backgroundColor: colors.greenDim, borderColor: 'rgba(34,197,94,0.2)' }]} onPress={() => handleApprove(item.id, type)}>
                  <Text style={[styles.approveBtnText, { color: colors.green }]}>✓ Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.rejectBtn, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]} onPress={() => setRejectTarget({ id: item.id, type, name: item.item?.name || '' })}>
                  <Text style={[styles.rejectBtnText, { color: colors.red }]}>✗ Reject</Text>
                </TouchableOpacity>
              </>
            )}
            {(isOwner || isManager) && (
              <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]} onPress={() => handleCancel(item.id, type)}>
                <Text style={[styles.cancelBtnText, { color: colors.text2 }]}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  const tabData: any[] = activeTab === 'transfers' ? (transfers as any[]) : activeTab === 'returns' ? (returns as any[]) : (itemReqs as any[]);
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'transfers', label: 'Transfers', count: (transfers as any[]).filter((t: any) => t.status === 'pending').length },
    { key: 'returns', label: 'Returns', count: (returns as any[]).filter((r: any) => r.status === 'pending').length },
    { key: 'items', label: 'Item Reqs', count: (itemReqs as any[]).filter((i: any) => i.status === 'pending').length },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.tabs, { backgroundColor: colors.bg2, borderBottomColor: colors.border }]}>
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && { borderBottomWidth: 2, borderBottomColor: colors.accent }]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={[styles.tabText, { color: activeTab === tab.key ? colors.accent : colors.text3 }, activeTab === tab.key && { fontWeight: '700' }]}>{tab.label}</Text>
            {tab.count > 0 && (
              <View style={[styles.tabBadge, { backgroundColor: colors.red }]}>
                <Text style={styles.tabBadgeText}>{tab.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'transfers' && (
        <View style={{ padding: spacing.md, paddingBottom: 0 }}>
          <TouchableOpacity style={[styles.newBtn, { backgroundColor: colors.accent }]} onPress={() => setShowNewTransfer(true)}>
            <Text style={styles.newBtnText}>+ New Transfer Request</Text>
          </TouchableOpacity>
        </View>
      )}

      {tabData.length === 0 ? (
        <EmptyState message={`No ${activeTab} found`} sub="Pull down to refresh" />
      ) : (
        <FlatList
          data={tabData} keyExtractor={i => i.id}
          renderItem={({ item }) => renderCard(item, activeTab)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      <BottomSheet visible={showNewTransfer} onClose={() => setShowNewTransfer(false)} title="New Transfer Request"
        footer={<>
          <TouchableOpacity style={[styles.footerCancelBtn, { borderColor: colors.border }]} onPress={() => setShowNewTransfer(false)}>
            <Text style={[styles.footerCancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.footerSubmitBtn, { backgroundColor: colors.accent }, (createTransfer.isPending || !tFromAssign || !tToUser) && { opacity: 0.5 }]} onPress={handleCreateTransfer} disabled={createTransfer.isPending || !tFromAssign || !tToUser}>
            <Text style={styles.footerSubmitText}>{createTransfer.isPending ? 'Submitting…' : 'Submit'}</Text>
          </TouchableOpacity>
        </>}>
        <Select label="Item from inventory" value={tFromAssign} onChange={v => { setTFromAssign(v); setTQty('1'); }}
          placeholder={assignOptions.length ? 'Select assignment…' : 'No transferable items (needs an issued assignment form)'}
          options={assignOptions.map((a: any) => ({ label: isManager ? `${a.assignedTo?.firstName || ''} — ${a.item?.name} (${a.quantity})` : `${a.item?.name} — ${a.quantity} units`, value: a.id }))} />
        <Select label="Transfer to worker" value={tToUser} onChange={setTToUser} placeholder="Select worker…"
          options={toWorkerOptions.map((w: any) => ({ label: `${w.firstName} ${w.lastName}`, value: w.id }))} />
        {selectedAssign && <Input label={`Quantity (max ${selectedAssign.quantity})`} value={tQty} onChangeText={setTQty} keyboardType="numeric" />}
        <Input label="Reason (optional)" value={tReason} onChangeText={setTReason} multiline numberOfLines={2} />
      </BottomSheet>

      <BottomSheet visible={!!rejectTarget} onClose={() => setRejectTarget(null)} title="Reject Request"
        footer={<>
          <TouchableOpacity style={[styles.footerCancelBtn, { borderColor: colors.border }]} onPress={() => setRejectTarget(null)}>
            <Text style={[styles.footerCancelText, { color: colors.text2 }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.footerSubmitBtn, { backgroundColor: colors.red }]} onPress={handleReject}>
            <Text style={styles.footerSubmitText}>Reject</Text>
          </TouchableOpacity>
        </>}>
        {rejectTarget && (
          <View>
            <View style={[styles.infoBox, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.infoText, { color: colors.text2 }]}>Rejecting request for <Text style={[styles.infoText, { color: colors.text, fontWeight: '600' }]}>{rejectTarget.name}</Text></Text>
            </View>
            <Input label="Reason (optional)" value={rejectReason} onChangeText={setRejectReason} multiline numberOfLines={3} placeholder="Why is this being rejected?" />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 },
  tabText: { fontSize: 13, fontWeight: '500' },
  tabBadge: { borderRadius: 99, paddingHorizontal: 5, paddingVertical: 1 },
  tabBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  newBtn: { borderRadius: radius.md, padding: 12, alignItems: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: spacing.md, paddingBottom: 32 },
  reqCard: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  reqHeader: { flexDirection: 'row', gap: 12 },
  reqTitle: { fontSize: 14, fontWeight: '600' },
  reqSub: { fontSize: 12, marginTop: 3 },
  timeAgo: { fontSize: 10 },
  reviewBanner: { marginTop: 10, borderRadius: radius.sm, padding: 8 },
  reqActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  approveBtn: { flex: 1, borderRadius: radius.sm, padding: 9, alignItems: 'center', borderWidth: 1 },
  approveBtnText: { fontWeight: '600', fontSize: 12 },
  rejectBtn: { flex: 1, borderRadius: radius.sm, padding: 9, alignItems: 'center', borderWidth: 1 },
  rejectBtnText: { fontWeight: '600', fontSize: 12 },
  cancelBtn: { borderRadius: radius.sm, padding: 9, paddingHorizontal: 14, alignItems: 'center', borderWidth: 1 },
  cancelBtnText: { fontSize: 12 },
  footerCancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  footerCancelText: { fontWeight: '600', fontSize: 14 },
  footerSubmitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  footerSubmitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  infoBox: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  infoText: { fontSize: 13 },
});