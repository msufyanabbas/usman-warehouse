import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert,
} from 'react-native';
import { Check, X, Send } from 'lucide-react-native';
import {
  useMic, useCreateMic, useUpdateMic, useReviewMic, useApprovers,
} from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useWorkerItems } from '../../hooks/useWorkerItems';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select, Card, Loading, BottomSheet, DatePicker } from '../../components/UI';
import MicLineItemsTable from './MicLineItemsTable';
import { MicItemStatus, MicLineItem, MicStatus } from '../../types';

const STATUS_COLORS: Record<string, string> = {
  draft: '#9ca3af',
  pending_approval: '#f59e0b',
  approved: '#10b981',
  rejected: '#ef4444',
};

const DEPARTMENTS = ['Warehouse', 'Logistics', 'Safety', 'Maintenance', 'Operations', 'Management'];
const ITEM_STATUSES: MicItemStatus[] = ['Installed', 'Partial', 'Pending', 'Damaged', 'Delivered'];

/** The API validates dates as ISO strings, and '' is not one — send nothing instead. */
const dateOrUndefined = (value: string) => (value?.trim() ? value.trim() : undefined);

export default function MicDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: mic, isLoading } = useMic(isNew ? '' : id);
  // Only what was actually issued can be confirmed as installed: a worker sees
  // their own assignment forms, a manager the whole warehouse.
  const { workerItems } = useWorkerItems();
  const { data: approvers = [] } = useApprovers();
  const createMic = useCreateMic();
  const updateMic = useUpdateMic();
  const reviewMic = useReviewMic();

  // Form state
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [siteId, setSiteId] = useState('');
  const [projectClient, setProjectClient] = useState('');
  const [installDepartment, setInstallDepartment] = useState('');
  const [verifiedById, setVerifiedById] = useState('');
  const [purposeDescription, setPurposeDescription] = useState('');
  const [items, setItems] = useState<MicLineItem[]>([]);
  const [status, setStatus] = useState<MicStatus>('draft');
  const [saving, setSaving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Pre-fill when editing
  useEffect(() => {
    if (mic) {
      setDate(mic.date || new Date().toISOString().split('T')[0]);
      setSiteId(mic.siteId || '');
      setProjectClient(mic.projectClient || '');
      setInstallDepartment(mic.installDepartment || '');
      setVerifiedById(mic.verifiedById || '');
      setPurposeDescription(mic.purposeDescription || '');
      setItems(mic.items || []);
      setStatus(mic.status || 'draft');
    }
  }, [mic]);

  /**
   * `installedById` is deliberately absent: the API stamps the installer from
   * the token and rejects the field outright (forbidNonWhitelisted), so sending
   * it fails the whole save.
   */
  const buildPayload = (newStatus?: MicStatus) => ({
    date: dateOrUndefined(date),
    siteId,
    projectClient,
    installDepartment,
    verifiedById: verifiedById || undefined,
    purposeDescription,
    items: items.map(i => ({
      ...i,
      installDate: dateOrUndefined(i.installDate),
      // @IsUUID() rejects a blank string, so a line never linked to a stock row
      // has to omit the field rather than send ''.
      itemId: i.itemId?.trim() || undefined,
    })),
    status: newStatus || status,
  });

  const handleSave = async (newStatus?: MicStatus) => {
    setSaving(true);
    try {
      const payload = buildPayload(newStatus);
      if (isNew) {
        const created = await createMic.mutateAsync(payload);
        navigation.replace('MicDetail', { id: created.id });
      } else {
        await updateMic.mutateAsync({ id, data: payload });
      }
    } catch {
      // The mutation hook has already surfaced the message.
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForApproval = () => {
    Alert.alert(
      'Submit for Approval',
      'Submit this MIC form for manager approval?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Submit', onPress: () => handleSave('pending_approval') },
      ],
    );
  };

  const handleApprove = () => {
    Alert.alert('Approve MIC', 'Approve this installation confirmation?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        style: 'default',
        onPress: () => reviewMic.mutate({ id, action: 'approve' }),
      },
    ]);
  };

  /**
   * A sheet rather than Alert.prompt: that is iOS-only and would do nothing on
   * the Android handsets this is mainly used on. The API also refuses a
   * rejection with no reason, so the button stays disabled until one is typed.
   */
  const handleReject = async () => {
    try {
      await reviewMic.mutateAsync({ id, action: 'reject', rejectionReason: rejectReason.trim() });
      setRejecting(false);
      setRejectReason('');
    } catch {
      // Message already surfaced by the hook.
    }
  };

  if (!isNew && isLoading) return <Loading />;

  const isLocked = status === 'approved';
  const isPending = status === 'pending_approval';

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Status banner */}
        {status !== 'draft' && (
          <View style={[styles.banner, { backgroundColor: STATUS_COLORS[status] + '20' }]}>
            <Text style={[styles.bannerText, { color: STATUS_COLORS[status] }]}>
              {status === 'pending_approval' && '⏳ Pending manager approval'}
              {status === 'approved' && '✓ Approved — this form is locked'}
              {status === 'rejected' && `✗ Rejected${mic?.rejectionReason ? `: "${mic.rejectionReason}"` : ''}`}
            </Text>
          </View>
        )}

        {/* Header info */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>
            INSTALLATION DETAILS
          </Text>

          {!isNew && !!mic?.micNo && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text3 }]}>MIC NO.</Text>
              <Text style={[styles.readOnlyValue, { color: colors.accent }]}>{mic.micNo}</Text>
            </View>
          )}

          {/* Installed By — stamped by the API from the token, never typed in */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text3 }]}>INSTALLED BY</Text>
            <Text style={[styles.readOnlyValue, { color: colors.text }]}>
              {mic?.installedBy
                ? `${mic.installedBy.firstName} ${mic.installedBy.lastName}`
                : `${user?.firstName} ${user?.lastName}`}
            </Text>
          </View>

          <DatePicker
            label="Date"
            value={date}
            onChange={setDate}
            editable={!isLocked}
          />
          <Input
            label="Site ID"
            value={siteId}
            onChangeText={setSiteId}
            placeholder="e.g. SITE-RUH-014"
            editable={!isLocked}
          />
          <Input
            label="Project / Client"
            value={projectClient}
            onChangeText={setProjectClient}
            placeholder="Project name"
            editable={!isLocked}
          />
          <Select
            label="Department"
            value={installDepartment}
            onChange={setInstallDepartment}
            placeholder="Select department"
            options={DEPARTMENTS.map(d => ({ label: d, value: d }))}
            disabled={isLocked}
          />
          <Select
            label="Verified / Approved By"
            value={verifiedById}
            onChange={setVerifiedById}
            placeholder="Select manager"
            options={(approvers as any[]).map(a => ({
              label: `${a.firstName} ${a.lastName} (${a.role})`,
              value: a.id,
            }))}
            disabled={isLocked}
          />
          <Input
            label="Purpose / Description"
            value={purposeDescription}
            onChangeText={setPurposeDescription}
            placeholder="Describe the installation…"
            multiline
            numberOfLines={3}
            editable={!isLocked}
          />
        </Card>

        {/* Line items */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>
            INSTALLED ITEMS
          </Text>
          <MicLineItemsTable
            items={items}
            onChange={setItems}
            editable={!isLocked}
            itemStatuses={ITEM_STATUSES}
            availableItems={workerItems}
          />

          {/* Total */}
          <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.totalLabel, { color: colors.text2 }]}>
              TOTAL QUANTITY INSTALLED
            </Text>
            <Text style={[styles.totalValue, { color: colors.accent }]}>
              {items.reduce((s, i) => s + (i.qtyInstalled || 0), 0)}
            </Text>
          </View>
        </Card>

        {/* Signature section */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>SIGNATURES</Text>
          {['Installed By', 'Verified By', 'Approved By'].map(sig => (
            <View key={sig} style={[styles.sigLine, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sigLabel, { color: colors.text2 }]}>{sig}</Text>
              <Text style={[styles.sigSub, { color: colors.text3 }]}>Signature &amp; Date</Text>
            </View>
          ))}
        </Card>

        {/* Approval info */}
        {mic?.approvedBy && (
          <View style={[styles.approvalInfo, {
            backgroundColor: status === 'approved' ? colors.greenDim : colors.redDim,
          }]}>
            <Text style={{
              color: status === 'approved' ? colors.green : colors.red,
              fontSize: 13,
            }}>
              {status === 'approved' ? '✓ Approved' : '✗ Rejected'} by{' '}
              {mic.approvedBy.firstName} {mic.approvedBy.lastName}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Action buttons */}
      {!isLocked && (
        <View style={[styles.footer, { backgroundColor: colors.bg2, borderTopColor: colors.border }]}>
          {/* Save Draft */}
          {(status === 'draft' || status === 'rejected') && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => handleSave('draft')}
              disabled={saving}
            >
              <Text style={[styles.btnText, { color: colors.text2 }]}>
                {saving ? 'Saving…' : 'Save Draft'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Submit for Approval */}
          {(status === 'draft' || status === 'rejected') && (
            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary, { backgroundColor: colors.accent }, saving && { opacity: 0.5 }]}
              onPress={handleSubmitForApproval}
              disabled={saving}
            >
              <Send size={16} color="#fff" />
              <Text style={styles.btnTextWhite}>Submit</Text>
            </TouchableOpacity>
          )}

          {/* Manager approve/reject on pending */}
          {isManager && isPending && (
            <>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.greenDim, borderColor: colors.green }]}
                onPress={handleApprove}
                disabled={reviewMic.isPending}
              >
                <Check size={16} color={colors.green} />
                <Text style={[styles.btnText, { color: colors.green }]}>Approve</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.redDim, borderColor: colors.red }]}
                onPress={() => { setRejectReason(''); setRejecting(true); }}
                disabled={reviewMic.isPending}
              >
                <X size={16} color={colors.red} />
                <Text style={[styles.btnText, { color: colors.red }]}>Reject</Text>
              </TouchableOpacity>
            </>
          )}

          {/* A worker looking at their own submitted form has nothing to do here */}
          {!isManager && isPending && (
            <Text style={[styles.footerNote, { color: colors.text3 }]}>
              Waiting for a manager to review this form.
            </Text>
          )}
        </View>
      )}

      {/* Reject reason — the API refuses a rejection without one */}
      <BottomSheet
        visible={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject MIC"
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
                (!rejectReason.trim() || reviewMic.isPending) && { opacity: 0.5 },
              ]}
              onPress={handleReject}
              disabled={!rejectReason.trim() || reviewMic.isPending}
            >
              <Text style={styles.btnTextWhite}>
                {reviewMic.isPending ? 'Rejecting…' : 'Reject'}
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
  banner: {
    borderRadius: radius.md, padding: 12, marginBottom: 12,
  },
  bannerText: { fontSize: 13, fontWeight: '600' },
  field: { marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  readOnlyValue: { fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 1,
  },
  totalLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  totalValue: { fontSize: 22, fontWeight: '800' },
  sigLine: { paddingVertical: 16, borderBottomWidth: 1 },
  sigLabel: { fontSize: 13, fontWeight: '600' },
  sigSub: { fontSize: 11, marginTop: 2, fontStyle: 'italic' },
  approvalInfo: { borderRadius: radius.md, padding: 12, marginBottom: 12 },
  footer: {
    flexDirection: 'row', gap: 10, padding: spacing.md,
    borderTopWidth: 1, flexWrap: 'wrap',
  },
  footerNote: { flex: 1, fontSize: 12, textAlign: 'center', paddingVertical: 12 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: radius.md, borderWidth: 1,
    minWidth: 100,
  },
  btnPrimary: { borderWidth: 0 },
  btnText: { fontSize: 14, fontWeight: '600' },
  btnTextWhite: { fontSize: 14, fontWeight: '600', color: '#fff' },
  sheetCancel: {
    paddingHorizontal: 20, paddingVertical: 11,
    borderRadius: radius.md, borderWidth: 1,
  },
  sheetSubmit: {
    flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center',
  },
});
