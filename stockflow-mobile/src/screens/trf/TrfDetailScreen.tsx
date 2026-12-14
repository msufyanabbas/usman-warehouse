import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Check, Save, ArrowLeftRight } from 'lucide-react-native';
import {
  useTransferForm, useCreateTransferForm, useUpdateTransferForm,
  useUsers, useApprovers,
} from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useHeldItems, useWorkerItems } from '../../hooks/useWorkerItems';
import { useTheme, spacing } from '../../theme';
import { Input, Select, Card, Loading, DatePicker } from '../../components/UI';
import {
  DocumentHeader, DocumentStatusBanner, DocumentActions,
  DocumentLineItems, SignatureFooter, LineItem, ColumnDef, ActionButton,
} from '../../components/documents';
import {
  STATUS_COLORS, STATUS_LABELS, dateOrUndefined, idOrUndefined, today, confirm,
} from '../documents/docMeta';

const COLUMNS: ColumnDef[] = [
  { key: 'stockQty', label: 'Stock Qty', type: 'number', editable: false },
  { key: 'qtyToTransfer', label: 'Qty to Transfer', type: 'number' },
  { key: 'serialNumber', label: 'Serial No.', type: 'serial', placeholder: 'One per unit, comma separated' },
];

const newItem = (): LineItem => ({
  itemCode: '', itemDescription: '', unit: 'pcs',
  stockQty: 0, qtyToTransfer: 0, serialNumber: '',
});

export default function TrfDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: form, isLoading } = useTransferForm(isNew ? '' : id);
  const { data: users = [] } = useUsers();
  const { data: approvers = [] } = useApprovers();
  const { allItems } = useWorkerItems();
  const createForm = useCreateTransferForm();
  const updateForm = useUpdateTransferForm();

  const [fromWarehouse, setFromWarehouse] = useState('');
  const [fromProjectSite, setFromProjectSite] = useState('');
  const [issuedById, setIssuedById] = useState('');
  const [transferDate, setTransferDate] = useState(today());
  const [toWarehouse, setToWarehouse] = useState('');
  const [toProjectSite, setToProjectSite] = useState('');
  const [receivedById, setReceivedById] = useState('');
  const [reasonForTransfer, setReasonForTransfer] = useState('');
  const [approvedById, setApprovedById] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!form) return;
    setFromWarehouse(form.fromWarehouse || '');
    setFromProjectSite(form.fromProjectSite || '');
    setIssuedById(form.issuedById || '');
    setTransferDate(form.transferDate || today());
    setToWarehouse(form.toWarehouse || '');
    setToProjectSite(form.toProjectSite || '');
    setReceivedById(form.receivedById || '');
    setReasonForTransfer(form.reasonForTransfer || '');
    setApprovedById(form.approvedById || '');
    setNotes(form.notes || '');
    setItems(form.items || []);
    setStatus(form.status || 'draft');
  }, [form]);

  /**
   * The picker belongs to whoever is issuing, not to whoever is filling the
   * form in: a manager raising a transfer for a worker has to be offered that
   * worker's holdings, not the warehouse. A non-manager only ever sends on
   * their own, so they are their own issuer.
   */
  const issuerId = isManager ? issuedById : (user?.id ?? '');
  const issuer = (users as any[]).find(u => u.id === issuerId);
  /**
   * Only a worker's list is their own holdings. A manager or storekeeper
   * issuing moves stock that is still on the shelf, so they work against the
   * whole warehouse — the same split the web form makes.
   */
  const issuerIsWorker = isManager ? issuer?.role === 'worker' : true;
  const heldByIssuer = useHeldItems(issuerId);
  const availableItems = !issuerId ? [] : (issuerIsWorker ? heldByIssuer : allItems);

  const issuerName = issuer ? `${issuer.firstName} ${issuer.lastName}` : 'this person';
  const noItemsMessage = !issuerId
    ? 'Select "Issued By" above to see what is available to transfer.'
    : issuerIsWorker
      ? `Nothing is assigned to ${issuerName} on an issued assignment form.`
      : 'No stock is available to transfer.';

  /**
   * The item list is scoped to the issuer, so lines picked for the previous one
   * are no longer theirs to send and have to go with them.
   */
  const changeIssuedBy = (userId: string) => {
    if (!items.some(i => i.itemCode?.trim())) { setIssuedById(userId); return; }
    confirm(
      'Change Issued By',
      'The items already entered belong to the current issuer and will be cleared.',
      () => { setIssuedById(userId); setItems([]); },
      'Change',
    );
  };

  const buildPayload = (newStatus?: string) => ({
    fromWarehouse,
    fromProjectSite,
    issuedById: idOrUndefined(issuedById),
    transferDate: dateOrUndefined(transferDate),
    toWarehouse,
    toProjectSite,
    receivedById: idOrUndefined(receivedById),
    reasonForTransfer,
    approvedById: idOrUndefined(approvedById),
    notes,
    status: newStatus || status,
    items: items.map(i => ({
      itemCode: i.itemCode,
      itemDescription: i.itemDescription,
      unit: i.unit,
      stockQty: Number(i.stockQty) || 0,
      qtyToTransfer: Number(i.qtyToTransfer) || 0,
      serialNumber: i.serialNumber || '',
      itemId: idOrUndefined(i.itemId),
    })),
  });

  const save = async (newStatus?: string) => {
    setSaving(true);
    try {
      const payload = buildPayload(newStatus);
      if (isNew) {
        const created = await createForm.mutateAsync(payload);
        navigation.replace('TrfDetail', { id: created.id });
      } else {
        await updateForm.mutateAsync({ id, data: payload });
      }
    } catch {
      // The mutation hook has already surfaced the message.
    } finally {
      setSaving(false);
    }
  };

  if (!isNew && isLoading) return <Loading />;

  // Completing re-homes the stock; the document closes to edits at that point.
  const isLocked = status === 'completed';

  const buttons: ActionButton[] = [];
  if (isManager && !isLocked) {
    buttons.push({
      label: 'Save Draft',
      variant: 'ghost',
      icon: <Save size={16} color={colors.text2} />,
      onPress: () => save('draft'),
      loading: saving,
    });
    if (status === 'draft') {
      buttons.push({
        label: 'Approve',
        variant: 'primary',
        icon: <Check size={16} color="#fff" />,
        onPress: () => confirm('Approve Transfer', 'Approve this transfer form?', () => save('approved'), 'Approve'),
        loading: saving,
      });
    }
    buttons.push({
      label: 'Complete',
      variant: 'success',
      icon: <ArrowLeftRight size={16} color={colors.green} />,
      onPress: () => confirm(
        'Complete Transfer',
        'Completing moves the stock from the source to the destination. The form cannot be edited afterwards.',
        () => save('completed'),
        'Complete',
      ),
      loading: saving,
    });
  }

  const userOptions = (users as any[]).map(u => ({
    label: `${u.firstName} ${u.lastName} (${u.role})`,
    value: u.id,
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <DocumentHeader
          docNo={form?.transferNo || ''}
          docNoLabel="Transfer No."
          title="STOCK TRANSFER"
          status={status}
          statusColor={STATUS_COLORS[status]}
          statusLabel={STATUS_LABELS[status] || status}
          isNew={isNew}
        />

        <DocumentStatusBanner status={status} />

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>FROM</Text>
          <Input label="From Warehouse / Store" value={fromWarehouse} onChangeText={setFromWarehouse} placeholder="Source store" editable={!isLocked} />
          <Input label="From Project / Site" value={fromProjectSite} onChangeText={setFromProjectSite} placeholder="Source site" editable={!isLocked} />
          <Select
            label="Issued By"
            value={issuedById}
            onChange={changeIssuedBy}
            placeholder="Select who is issuing"
            options={userOptions}
            disabled={isLocked}
          />
          <DatePicker label="Transfer Date" value={transferDate} onChange={setTransferDate} editable={!isLocked} />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>TO</Text>
          <Input label="To Warehouse / Store" value={toWarehouse} onChangeText={setToWarehouse} placeholder="Destination store" editable={!isLocked} />
          <Input label="To Project / Site" value={toProjectSite} onChangeText={setToProjectSite} placeholder="Destination site" editable={!isLocked} />
          <Select
            label="Received By"
            value={receivedById}
            onChange={setReceivedById}
            placeholder="Select who is receiving"
            options={userOptions}
            disabled={isLocked}
          />
          <Input label="Reason for Transfer" value={reasonForTransfer} onChangeText={setReasonForTransfer} placeholder="Why it is moving" editable={!isLocked} />
          <Select
            label="Approved By"
            value={approvedById}
            onChange={setApprovedById}
            placeholder="Select manager"
            options={(approvers as any[]).map(a => ({
              label: `${a.firstName} ${a.lastName} (${a.role})`,
              value: a.id,
            }))}
            disabled={isLocked}
          />
          <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Anything worth recording…" multiline numberOfLines={3} editable={!isLocked} />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>ITEMS TRANSFERRED</Text>
          <DocumentLineItems
            items={items}
            onChange={setItems}
            columns={COLUMNS}
            newItem={newItem}
            editable={!isLocked}
            totalKey="qtyToTransfer"
            totalLabel="Total Quantity Transferred"
            availableItems={availableItems}
            noItemsMessage={noItemsMessage}
            onItemSelect={(selected, idx) => setItems(prev => prev.map((it, i) => (i === idx ? {
              ...it,
              itemId: selected.itemId || undefined,
              itemCode: selected.sku,
              itemDescription: selected.name,
              unit: selected.unit,
              // For a worker this is what they hold, not the warehouse balance.
              stockQty: selected.availableQty,
              serialNumber: selected.serialNumber || it.serialNumber,
            } : it)))}
          />
        </Card>

        <Card style={styles.section}>
          <SignatureFooter signatures={['Issued By', 'Approved By', 'Received By']} />
        </Card>

        {!isManager && (
          <Text style={[styles.note, { color: colors.text3 }]}>
            Transfers are raised by managers. You can review this one but not change it.
          </Text>
        )}
      </ScrollView>

      {buttons.length > 0 && <DocumentActions buttons={buttons} />}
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
  note: { fontSize: 12, textAlign: 'center', paddingVertical: 12 },
});
