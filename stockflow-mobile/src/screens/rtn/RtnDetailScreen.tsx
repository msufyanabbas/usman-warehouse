import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Check, Save, Send, X } from 'lucide-react-native';
import {
  useRtn, useCreateRtn, useUpdateRtn, useReviewRtn,
  useWorkers, useApprovers,
} from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useHeldItems } from '../../hooks/useWorkerItems';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select, Card, Loading, BottomSheet, DatePicker } from '../../components/UI';
import {
  DocumentHeader, DocumentStatusBanner, DocumentActions,
  DocumentLineItems, SignatureFooter, LineItem, ColumnDef, ActionButton,
} from '../../components/documents';
import {
  STATUS_COLORS, STATUS_LABELS, dateOrUndefined, idOrUndefined, today, confirm,
} from '../documents/docMeta';

// RtnItemCondition on the server: Good | Damaged | Expired | Other.
const CONDITIONS = ['Good', 'Damaged', 'Expired', 'Other'];
// `reason` is free text on the server; these are the shapes it usually takes.
const REASONS = ['Project Complete', 'Defective', 'Excess Stock', 'Wrong Item', 'Other'];

// Qty Returned is capped against the returner's holdings, so it is built
// inside the component; the rest of the columns never change.
const REST_OF_COLUMNS: ColumnDef[] = [
  { key: 'serialNumbers', label: 'Serial Numbers', type: 'serial', placeholder: 'One per unit, comma separated' },
  { key: 'condition', label: 'Condition', type: 'select', options: CONDITIONS },
  { key: 'reason', label: 'Reason', type: 'select', options: REASONS },
];

const newItem = (): LineItem => ({
  itemCode: '', itemDescription: '', unit: 'pcs',
  qtyReturned: 0, serialNumbers: '', condition: 'Good', reason: '',
});

export default function RtnDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: rtn, isLoading } = useRtn(isNew ? '' : id);
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  const { data: approvers = [] } = useApprovers();
  const createRtn = useCreateRtn();
  const updateRtn = useUpdateRtn();
  const reviewRtn = useReviewRtn();

  const [date, setDate] = useState(today());
  const [returnedById, setReturnedById] = useState('');
  const [receivedById, setReceivedById] = useState('');
  const [projectSite, setProjectSite] = useState('');
  const [warehouseLocation, setWarehouseLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (!rtn) return;
    setDate(rtn.date || today());
    setReturnedById(rtn.returnedById || '');
    setReceivedById(rtn.receivedById || '');
    setProjectSite(rtn.projectSite || '');
    setWarehouseLocation(rtn.warehouseLocation || '');
    setNotes(rtn.notes || '');
    setItems(rtn.items || []);
    setStatus(rtn.status || 'draft');
  }, [rtn]);

  /**
   * A return always hands back stock that went out to someone, so the picker is
   * always that person's holdings and never the warehouse — unlike a transfer,
   * there is no case where the whole catalogue is the right list. A manager
   * raises the form on a worker's behalf and picks them; a worker is always
   * their own returner, which is why the field is read-only for them.
   */
  const returnerId = isManager ? returnedById : (rtn?.returnedById ?? user?.id ?? '');
  const returner = isManager
    ? (workers as any[]).find(w => w.id === returnerId)
    : (rtn?.returnedBy ?? user);
  const availableItems = useHeldItems(returnerId);

  const returnerName = returner ? `${returner.firstName} ${returner.lastName}` : 'this person';
  const noItemsMessage = !returnerId
    ? 'Select "Returned By" above to see what is available to return.'
    : `Nothing is assigned to ${returnerName} on an issued assignment form.`;

  /**
   * How much of each item went out to the returner, by inventory id. A line
   * typed in by hand carries no id and so no issued figure — there is nothing
   * to measure it against, and it stays uncapped, as it does on web.
   */
  const heldById = useMemo(
    () => new Map(availableItems.map(i => [i.itemId || i.id, i.availableQty])),
    [availableItems],
  );

  const issuedFor = (row: LineItem) =>
    (row.itemId ? heldById.get(row.itemId) : undefined);

  const columns: ColumnDef[] = useMemo(() => [
    {
      key: 'qtyReturned',
      label: 'Qty Returned',
      type: 'number',
      warn: row => {
        const issued = row.itemId ? heldById.get(row.itemId) : undefined;
        return issued !== undefined && (Number(row.qtyReturned) || 0) > issued
          ? `Only ${issued} issued`
          : undefined;
      },
    },
    ...REST_OF_COLUMNS,
  ], [heldById]);

  // Nobody can hand back more than went out. The lines say so themselves; this
  // is what stops the form being sent for approval while one of them is wrong.
  const overReturned = items.filter(i => {
    const issued = issuedFor(i);
    return issued !== undefined && (Number(i.qtyReturned) || 0) > issued;
  });

  /**
   * The item list is scoped to the returner, so lines picked for the previous
   * one are not theirs to hand back.
   */
  const changeReturnedBy = (userId: string) => {
    if (!items.some(i => i.itemCode?.trim())) { setReturnedById(userId); return; }
    confirm(
      'Change Returned By',
      'The items already entered belong to the current returner and will be cleared.',
      () => { setReturnedById(userId); setItems([]); },
      'Change',
    );
  };

  const buildPayload = (newStatus?: string) => ({
    date: dateOrUndefined(date),
    // A worker can only hand back what was booked out to them, so the server
    // stamps their own id whatever is sent. Only a manager's pick is meaningful.
    returnedById: isManager ? idOrUndefined(returnedById) : undefined,
    receivedById: idOrUndefined(receivedById),
    projectSite,
    warehouseLocation,
    notes,
    status: newStatus || status,
    items: items.map(i => ({
      itemCode: i.itemCode,
      itemDescription: i.itemDescription,
      unit: i.unit,
      qtyReturned: Number(i.qtyReturned) || 0,
      serialNumbers: i.serialNumbers || '',
      condition: i.condition || 'Good',
      reason: i.reason || '',
      itemId: idOrUndefined(i.itemId),
    })),
  });

  const save = async (newStatus?: string) => {
    setSaving(true);
    try {
      const payload = buildPayload(newStatus);
      if (isNew) {
        const created = await createRtn.mutateAsync(payload);
        navigation.replace('RtnDetail', { id: created.id });
      } else {
        await updateRtn.mutateAsync({ id, data: payload });
      }
    } catch {
      // The mutation hook has already surfaced the message.
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    try {
      await reviewRtn.mutateAsync({ id, action: 'reject', rejectionReason: rejectReason.trim() });
      setRejecting(false);
      setRejectReason('');
    } catch {
      // Message already surfaced by the hook.
    }
  };

  if (!isNew && isLoading) return <Loading />;

  // Once approved the stock is back on the shelf; the server refuses further
  // edits so the form goes read-only.
  const isLocked = status === 'approved';
  const isPending = status === 'pending_approval';
  const isEditable = status === 'draft' || status === 'rejected';

  const buttons: ActionButton[] = [];
  if (isEditable) {
    buttons.push({
      label: 'Save Draft',
      variant: 'ghost',
      icon: <Save size={16} color={colors.text2} />,
      onPress: () => save('draft'),
      loading: saving,
    });
    buttons.push({
      label: 'Submit',
      variant: 'primary',
      icon: <Send size={16} color="#fff" />,
      disabled: overReturned.length > 0,
      onPress: () => confirm(
        'Submit for Approval',
        'Submit this return for manager approval?',
        () => save('pending_approval'),
        'Submit',
      ),
      loading: saving,
    });
  }
  if (isManager && isPending) {
    buttons.push({
      label: 'Approve',
      variant: 'success',
      icon: <Check size={16} color={colors.green} />,
      onPress: () => confirm(
        'Approve Return',
        'Approving puts these quantities back into inventory.',
        () => reviewRtn.mutate({ id, action: 'approve' }),
        'Approve',
      ),
      loading: reviewRtn.isPending,
    });
    buttons.push({
      label: 'Reject',
      variant: 'danger',
      icon: <X size={16} color={colors.red} />,
      onPress: () => { setRejectReason(''); setRejecting(true); },
      loading: reviewRtn.isPending,
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <DocumentHeader
          docNo={rtn?.rtnNo || ''}
          docNoLabel="RTN No."
          title="RETURN DOCUMENT"
          status={status}
          statusColor={STATUS_COLORS[status]}
          statusLabel={STATUS_LABELS[status] || status}
          isNew={isNew}
        />

        <DocumentStatusBanner
          status={status}
          rejectionReason={rtn?.rejectionReason}
          approvedBy={rtn?.approvedBy ? `${rtn.approvedBy.firstName} ${rtn.approvedBy.lastName}` : undefined}
        />

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>RETURN DETAILS</Text>
          <DatePicker label="Date" value={date} onChange={setDate} editable={isEditable} />

          {/* A worker is always the returner on their own document, so it is
              shown rather than chosen. A manager raising it on someone's behalf
              picks the worker. */}
          {isManager ? (
            <Select
              label="Returned By"
              value={returnedById}
              onChange={changeReturnedBy}
              placeholder="Select worker"
              options={(workers as any[]).map(w => ({
                label: `${w.firstName} ${w.lastName}`,
                value: w.id,
              }))}
              disabled={!isEditable}
            />
          ) : (
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text3 }]}>RETURNED BY</Text>
              <Text style={[styles.readOnlyValue, { color: colors.text }]}>
                {rtn?.returnedBy
                  ? `${rtn.returnedBy.firstName} ${rtn.returnedBy.lastName}`
                  : `${user?.firstName} ${user?.lastName}`}
              </Text>
            </View>
          )}

          <Select
            label="Received By"
            value={receivedById}
            onChange={setReceivedById}
            placeholder="Select manager"
            options={(approvers as any[]).map(a => ({
              label: `${a.firstName} ${a.lastName} (${a.role})`,
              value: a.id,
            }))}
            disabled={!isEditable}
          />
          <Input label="Project / Site" value={projectSite} onChangeText={setProjectSite} placeholder="Where it came from" editable={isEditable} />
          <Input label="Warehouse Location" value={warehouseLocation} onChangeText={setWarehouseLocation} placeholder="Where it is going back to" editable={isEditable} />
          <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Anything worth recording…" multiline numberOfLines={3} editable={isEditable} />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>RETURNED ITEMS</Text>
          <DocumentLineItems
            items={items}
            onChange={setItems}
            columns={columns}
            newItem={newItem}
            editable={isEditable}
            totalKey="qtyReturned"
            totalLabel="Total Quantity Returned"
            availableItems={availableItems}
            noItemsMessage={noItemsMessage}
            onItemSelect={(selected, idx) => setItems(prev => prev.map((it, i) => (i === idx ? {
              ...it,
              itemId: selected.itemId || undefined,
              itemCode: selected.sku,
              itemDescription: selected.name,
              unit: selected.unit,
              serialNumbers: selected.serialNumber || it.serialNumbers,
            } : it)))}
          />
        </Card>

        <Card style={styles.section}>
          <SignatureFooter signatures={['Returned By', 'Received By', 'Warehouse Manager']} />
        </Card>

        {isEditable && overReturned.length > 0 && (
          <Text style={[styles.note, { color: colors.red }]}>
            {overReturned.length === 1
              ? `"${overReturned[0].itemDescription || overReturned[0].itemCode}" returns more than was issued.`
              : `${overReturned.length} lines return more than was issued.`}
            {' '}Correct the quantities before submitting.
          </Text>
        )}

        {!isManager && isPending && (
          <Text style={[styles.note, { color: colors.text3 }]}>
            Waiting for a manager to review this return.
          </Text>
        )}
        {isLocked && (
          <Text style={[styles.note, { color: colors.text3 }]}>
            This return has been approved and can no longer be edited.
          </Text>
        )}
      </ScrollView>

      {buttons.length > 0 && <DocumentActions buttons={buttons} />}

      {/* Reject reason — the API refuses a rejection without one */}
      <BottomSheet
        visible={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject Return"
        footer={
          <>
            <TouchableOpacity
              style={[styles.sheetCancel, { borderColor: colors.border }]}
              onPress={() => setRejecting(false)}
            >
              <Text style={[styles.btnText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sheetSubmit,
                { backgroundColor: colors.red },
                (!rejectReason.trim() || reviewRtn.isPending) && { opacity: 0.5 },
              ]}
              onPress={handleReject}
              disabled={!rejectReason.trim() || reviewRtn.isPending}
            >
              <Text style={styles.btnTextWhite}>
                {reviewRtn.isPending ? 'Rejecting…' : 'Reject'}
              </Text>
            </TouchableOpacity>
          </>
        }
      >
        <Input
          label="Reason for rejection"
          value={rejectReason}
          onChangeText={setRejectReason}
          placeholder="What does the worker need to correct?"
          multiline
          numberOfLines={3}
          required
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: 100 },
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    textTransform: 'uppercase', marginBottom: 12,
  },
  field: { marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  readOnlyValue: { fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  note: { fontSize: 12, textAlign: 'center', paddingVertical: 12 },
  btnText: { fontSize: 14, fontWeight: '600' },
  btnTextWhite: { fontSize: 14, fontWeight: '600', color: '#fff' },
  sheetCancel: {
    paddingHorizontal: 20, paddingVertical: 11,
    borderRadius: radius.md, borderWidth: 1,
  },
  sheetSubmit: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
});
