import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Check, Save, Send } from 'lucide-react-native';
import {
  useAssignmentForm, useCreateAssignmentForm, useUpdateAssignmentForm,
  useUsers, useWorkers,
} from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useWorkerItems } from '../../hooks/useWorkerItems';
import { useSerialsInUse } from '../../hooks/useSerialsInUse';
import { useTheme, spacing } from '../../theme';
import { Input, Select, Card, Loading, DatePicker } from '../../components/UI';
import {
  DocumentHeader, DocumentStatusBanner, DocumentActions,
  DocumentLineItems, SignatureFooter, LineItem, ColumnDef, ActionButton,
} from '../../components/documents';
import {
  STATUS_COLORS, STATUS_LABELS, dateOrUndefined, idOrUndefined, today, confirm,
} from '../documents/docMeta';

// AssignmentFormPriority on the server: Normal | High | Urgent.
const PRIORITIES = ['Normal', 'High', 'Urgent'];
const DEPARTMENTS = ['Warehouse', 'Logistics', 'Safety', 'Maintenance', 'Operations'];

/**
 * `serialWarning` comes from the screen rather than the column, because what
 * makes a serial wrong is everything issued elsewhere — the table only draws it.
 */
const buildColumns = (
  serialWarning: (itemCode: string | undefined, value: string | string[] | undefined) => string | undefined,
): ColumnDef[] => [
  { key: 'stockAvailable', label: 'Stock Avail.', type: 'number', editable: false },
  { key: 'qtyRequested', label: 'Qty Requested', type: 'number' },
  { key: 'qtyApproved', label: 'Qty Approved', type: 'number' },
  { key: 'qtyIssued', label: 'Qty Issued', type: 'number' },
  {
    key: 'serialNumber', label: 'Serial No.', type: 'serial',
    placeholder: 'One per unit, comma separated',
    // A serial names one physical unit, so handing it out while it is still with
    // someone else books the same unit to two workers. The server refuses the
    // issue either way; flagging it here saves the round trip.
    //
    // Only once the line is actually being issued: picking an item pre-fills its
    // serial, and a row that hands nothing over is not a double-booking yet.
    warn: row => ((Number(row.qtyIssued) || 0) > 0
      ? serialWarning(row.itemCode, row.serialNumber)
      : undefined),
  },
];

const newItem = (): LineItem => ({
  itemCode: '', itemDescription: '', unit: 'pcs', stockAvailable: 0,
  qtyRequested: 0, qtyApproved: 0, qtyIssued: 0, serialNumber: '',
});

export default function AsnDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: form, isLoading } = useAssignmentForm(isNew ? '' : id);
  const { data: users = [] } = useUsers();
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  // An ASN is what puts stock into a worker's hands, so it is always raised
  // against the warehouse itself — and only a manager can raise one.
  const { allItems } = useWorkerItems();
  // The form's own serials are its own business — they clash only with what is
  // out on *other* documents.
  const { serialWarning } = useSerialsInUse(isNew ? undefined : id);
  const createForm = useCreateAssignmentForm();
  const updateForm = useUpdateAssignmentForm();

  const [date, setDate] = useState(today());
  const [priority, setPriority] = useState('Normal');
  const [requestedById, setRequestedById] = useState('');
  const [department, setDepartment] = useState('');
  const [projectSite, setProjectSite] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [purposeDescription, setPurposeDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!form) return;
    setDate(form.date || today());
    setPriority(form.priority || 'Normal');
    setRequestedById(form.requestedById || '');
    setDepartment(form.department || '');
    setProjectSite(form.projectSite || '');
    setAssignedToId(form.assignedToId || '');
    setPurposeDescription(form.purposeDescription || '');
    setNotes(form.notes || '');
    setItems(form.items || []);
    setStatus(form.status || 'draft');
  }, [form]);

  const buildPayload = (newStatus?: string) => ({
    date: dateOrUndefined(date),
    priority,
    requestedById: idOrUndefined(requestedById),
    department,
    projectSite,
    purposeDescription,
    assignedToId: idOrUndefined(assignedToId),
    notes,
    status: newStatus || status,
    items: items.map(i => ({
      itemCode: i.itemCode,
      itemDescription: i.itemDescription,
      unit: i.unit,
      stockAvailable: Number(i.stockAvailable) || 0,
      qtyRequested: Number(i.qtyRequested) || 0,
      qtyApproved: Number(i.qtyApproved) || 0,
      qtyIssued: Number(i.qtyIssued) || 0,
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
        navigation.replace('AsnDetail', { id: created.id });
      } else {
        await updateForm.mutateAsync({ id, data: payload });
      }
    } catch {
      // The mutation hook has already surfaced the message.
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo(() => buildColumns(serialWarning), [serialWarning]);

  if (!isNew && isLoading) return <Loading />;

  // Issuing books the stock out and opens assignment rows; the form is closed
  // to edits from that point.
  const isLocked = status === 'issued';

  // The server refuses to issue a form that would move nothing: it needs a
  // recipient, a Qty Issued somewhere, and every issued line linked to a real
  // stock row. Checked here too so the button explains itself before the round
  // trip.
  const issuedLines = items.filter(i => (Number(i.qtyIssued) || 0) > 0);

  const issueBlocker = !assignedToId
    ? 'Pick who the items are assigned to first.'
    : !issuedLines.length
      ? 'Enter a Qty Issued on at least one line.'
      : !issuedLines.every(i => !!i.itemId)
        ? 'Every issued line needs an item picked from stock.'
        : undefined;

  // Serials already out with someone else. Only lines actually being issued
  // matter: a serial typed against a zero quantity hands nothing over. Kept out
  // of `issueBlocker` because it gets a banner of its own — it names other
  // people's documents and is the one blocker a manager cannot fix by typing.
  const serialClashes = issuedLines
    .map(line => serialWarning(line.itemCode, line.serialNumber))
    .filter(Boolean) as string[];

  const canIssue = !issueBlocker && !serialClashes.length;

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
        onPress: () => confirm('Approve Form', 'Approve this assignment form?', () => save('approved'), 'Approve'),
        loading: saving,
      });
    }
    buttons.push({
      label: 'Issue',
      variant: 'success',
      icon: <Send size={16} color={colors.green} />,
      disabled: !canIssue,
      onPress: () => confirm(
        'Issue Stock',
        'Issuing books these quantities out of inventory and assigns them to the recipient. The form cannot be edited afterwards.',
        () => save('issued'),
        'Issue',
      ),
      loading: saving,
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <DocumentHeader
          docNo={form?.assignmentNo || ''}
          docNoLabel="Assignment No."
          title="STOCK ASSIGNING"
          status={status}
          statusColor={STATUS_COLORS[status]}
          statusLabel={STATUS_LABELS[status] || status}
          isNew={isNew}
        />

        <DocumentStatusBanner status={status} />

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>REQUEST DETAILS</Text>
          <DatePicker label="Date" value={date} onChange={setDate} editable={!isLocked} />
          <Select
            label="Priority"
            value={priority}
            onChange={setPriority}
            options={PRIORITIES.map(p => ({ label: p, value: p }))}
            disabled={isLocked}
          />
          <Select
            label="Requested By"
            value={requestedById}
            onChange={setRequestedById}
            placeholder="Select requester"
            options={(users as any[]).map(u => ({
              label: `${u.firstName} ${u.lastName} (${u.role})`,
              value: u.id,
            }))}
            disabled={isLocked}
          />
          <Select
            label="Department"
            value={department}
            onChange={setDepartment}
            placeholder="Select department"
            options={DEPARTMENTS.map(d => ({ label: d, value: d }))}
            disabled={isLocked}
          />
          <Input label="Project / Site" value={projectSite} onChangeText={setProjectSite} placeholder="Where it is going" editable={!isLocked} />
          <Select
            label="Assigned To"
            value={assignedToId}
            onChange={setAssignedToId}
            placeholder="Select worker"
            options={(workers as any[]).map(w => ({
              label: `${w.firstName} ${w.lastName}`,
              value: w.id,
            }))}
            disabled={isLocked}
          />
          <Input label="Purpose / Description" value={purposeDescription} onChangeText={setPurposeDescription} placeholder="What it is for…" multiline numberOfLines={3} editable={!isLocked} />
          <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Anything worth recording…" multiline numberOfLines={3} editable={!isLocked} />
        </Card>

        {!isLocked && serialClashes.length > 0 && (
          <View style={[styles.clashBanner, { backgroundColor: colors.redDim, borderColor: colors.red }]}>
            <Text style={[styles.clashTitle, { color: colors.red }]}>
              {serialClashes.length === 1
                ? 'A serial number on this form is still out with another worker'
                : 'Some serial numbers on this form are still out with other workers'}
            </Text>
            {serialClashes.map(clash => (
              <Text key={clash} style={[styles.clashLine, { color: colors.red }]}>• {clash}</Text>
            ))}
            <Text style={[styles.clashLine, { color: colors.red }]}>
              They have to come back on a return (RTN) before they can be assigned again.
            </Text>
          </View>
        )}

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>ASSIGNED ITEMS</Text>
          <DocumentLineItems
            items={items}
            onChange={setItems}
            columns={columns}
            newItem={newItem}
            editable={!isLocked}
            totalKey="qtyIssued"
            totalLabel="Total Quantity Assigned"
            availableItems={allItems}
            noItemsMessage="No stock is available to assign."
            onItemSelect={(selected, idx) => setItems(prev => prev.map((it, i) => (i === idx ? {
              ...it,
              itemId: selected.itemId || undefined,
              itemCode: selected.sku,
              itemDescription: selected.name,
              unit: selected.unit,
              stockAvailable: selected.availableQty,
              serialNumber: selected.serialNumber || it.serialNumber,
            } : it)))}
          />
        </Card>

        <Card style={styles.section}>
          <SignatureFooter
            signatures={['Requested By', 'Approved By', 'Store / Issuing Officer', 'Recipient']}
          />
        </Card>

        {isManager && !isLocked && !!issueBlocker && (
          <Text style={[styles.note, { color: colors.text3 }]}>{issueBlocker}</Text>
        )}
        {!isManager && (
          <Text style={[styles.note, { color: colors.text3 }]}>
            Assignment forms are raised by managers. You can review this one but not change it.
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
  clashBanner: { borderWidth: 1, borderRadius: 8, padding: spacing.md, marginBottom: 16 },
  clashTitle: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  clashLine: { fontSize: 12, lineHeight: 18 },
});
