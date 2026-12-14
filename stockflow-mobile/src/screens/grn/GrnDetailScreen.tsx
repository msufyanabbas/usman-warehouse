import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Check, Save } from 'lucide-react-native';
import { useGrn, useCreateGrn, useUpdateGrn, useUsers } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing } from '../../theme';
import { Input, Select, Card, Loading, DatePicker } from '../../components/UI';
import {
  DocumentHeader, DocumentStatusBanner, DocumentActions,
  DocumentLineItems, SignatureFooter, LineItem, ColumnDef, ActionButton,
} from '../../components/documents';
import {
  STATUS_COLORS, STATUS_LABELS, dateOrUndefined, idOrUndefined, today, confirm,
} from '../documents/docMeta';

// GrnCondition on the server: Good | Damaged | Partial | Rejected.
const CONDITIONS = ['Good', 'Damaged', 'Partial', 'Rejected'];

const COLUMNS: ColumnDef[] = [
  { key: 'orderedQty', label: 'Ordered Qty', type: 'number' },
  { key: 'receivedQty', label: 'Received Qty', type: 'number' },
  { key: 'serialNumber', label: 'Serial No.', type: 'serial', placeholder: 'One per unit, comma separated' },
];

const newItem = (): LineItem => ({
  itemCode: '', itemDescription: '', unit: 'pcs',
  orderedQty: 0, receivedQty: 0, serialNumber: '',
});

export default function GrnDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: grn, isLoading } = useGrn(isNew ? '' : id);
  const { data: users = [] } = useUsers();
  const createGrn = useCreateGrn();
  const updateGrn = useUpdateGrn();

  const [supplierName, setSupplierName] = useState('');
  const [purchaseOrderNo, setPurchaseOrderNo] = useState('');
  const [dateOfReceipt, setDateOfReceipt] = useState(today());
  const [deliveryNoteNo, setDeliveryNoteNo] = useState('');
  const [location, setLocation] = useState('');
  const [receivedById, setReceivedById] = useState('');
  const [projectName, setProjectName] = useState('');
  const [schemeNo, setSchemeNo] = useState('');
  const [conditionOnArrival, setConditionOnArrival] = useState('Good');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!grn) return;
    setSupplierName(grn.supplierName || '');
    setPurchaseOrderNo(grn.purchaseOrderNo || '');
    setDateOfReceipt(grn.dateOfReceipt || today());
    setDeliveryNoteNo(grn.deliveryNoteNo || '');
    setLocation(grn.location || '');
    setReceivedById(grn.receivedById || '');
    setProjectName(grn.projectName || '');
    setSchemeNo(grn.schemeNo || '');
    setConditionOnArrival(grn.conditionOnArrival || 'Good');
    setNotes(grn.notes || '');
    setItems(grn.items || []);
    setStatus(grn.status || 'draft');
  }, [grn]);

  // `forbidNonWhitelisted` is on, so the payload carries exactly the DTO's
  // fields and nothing the server would refuse.
  const buildPayload = (newStatus?: string) => ({
    supplierName,
    purchaseOrderNo,
    dateOfReceipt: dateOrUndefined(dateOfReceipt),
    deliveryNoteNo,
    location,
    receivedById: idOrUndefined(receivedById),
    projectName,
    schemeNo,
    conditionOnArrival,
    notes,
    status: newStatus || status,
    items: items.map(i => ({
      itemCode: i.itemCode,
      itemDescription: i.itemDescription,
      unit: i.unit,
      orderedQty: Number(i.orderedQty) || 0,
      receivedQty: Number(i.receivedQty) || 0,
      serialNumber: i.serialNumber || '',
    })),
  });

  const save = async (newStatus?: string) => {
    setSaving(true);
    try {
      const payload = buildPayload(newStatus);
      if (isNew) {
        const created = await createGrn.mutateAsync(payload);
        navigation.replace('GrnDetail', { id: created.id });
      } else {
        await updateGrn.mutateAsync({ id, data: payload });
      }
    } catch {
      // The mutation hook has already surfaced the message.
    } finally {
      setSaving(false);
    }
  };

  if (!isNew && isLoading) return <Loading />;

  // Completing a GRN writes the received quantities into inventory, so a
  // completed document is read-only from here.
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
    buttons.push({
      label: 'Complete',
      variant: 'success',
      icon: <Check size={16} color={colors.green} />,
      onPress: () => confirm(
        'Complete GRN',
        'Completing this receipt adds the received quantities to inventory. It cannot be edited afterwards.',
        () => save('completed'),
        'Complete',
      ),
      loading: saving,
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <DocumentHeader
          docNo={grn?.grnNo || ''}
          docNoLabel="GRN No."
          title="STOCK RECEIVING"
          status={status}
          statusColor={STATUS_COLORS[status]}
          statusLabel={STATUS_LABELS[status] || status}
          isNew={isNew}
        />

        <DocumentStatusBanner status={status} />

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>RECEIPT DETAILS</Text>
          <Input label="Supplier Name" value={supplierName} onChangeText={setSupplierName} placeholder="Supplier" editable={!isLocked} />
          <Input label="Purchase Order No." value={purchaseOrderNo} onChangeText={setPurchaseOrderNo} placeholder="PO number" editable={!isLocked} />
          <DatePicker label="Date of Receipt" value={dateOfReceipt} onChange={setDateOfReceipt} editable={!isLocked} />
          <Input label="Delivery Note No." value={deliveryNoteNo} onChangeText={setDeliveryNoteNo} placeholder="DN number" editable={!isLocked} />
          <Input label="Location / Warehouse" value={location} onChangeText={setLocation} placeholder="Where it landed" editable={!isLocked} />
          <Select
            label="Received By"
            value={receivedById}
            onChange={setReceivedById}
            placeholder="Select who received it"
            options={(users as any[]).map(u => ({
              label: `${u.firstName} ${u.lastName} (${u.role})`,
              value: u.id,
            }))}
            disabled={isLocked}
          />
          <Input label="Project Name" value={projectName} onChangeText={setProjectName} placeholder="Project" editable={!isLocked} />
          <Input label="Scheme No." value={schemeNo} onChangeText={setSchemeNo} placeholder="Scheme" editable={!isLocked} />
          <Select
            label="Condition on Arrival"
            value={conditionOnArrival}
            onChange={setConditionOnArrival}
            options={CONDITIONS.map(c => ({ label: c, value: c }))}
            disabled={isLocked}
          />
          <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Anything worth recording…" multiline numberOfLines={3} editable={!isLocked} />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>RECEIVED ITEMS</Text>
          {/* No stock picker here: a GRN is the document that brings stock into
              existence, so its item codes cannot be chosen from stock yet. The
              product catalogue is offered instead — it spares the typing
              without pretending the goods are already on a shelf. */}
          <DocumentLineItems
            items={items}
            onChange={setItems}
            columns={COLUMNS}
            newItem={newItem}
            editable={!isLocked}
            totalKey="receivedQty"
            totalLabel="Total Quantity Received"
            catalogSearch
            onProductSelect={(product, idx) => setItems(prev => prev.map((it, i) => (i === idx ? {
              ...it,
              itemCode: product.sku,
              itemDescription: product.name,
              unit: product.unit || it.unit,
            } : it)))}
          />
        </Card>

        <Card style={styles.section}>
          <SignatureFooter signatures={['Store Keeper', 'Warehouse Manager']} />
        </Card>

        {!isManager && (
          <Text style={[styles.note, { color: colors.text3 }]}>
            Goods receipts are recorded by managers. You can review this one but not change it.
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
