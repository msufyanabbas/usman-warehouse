import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TextInput, TouchableOpacity, RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Search, Download } from 'lucide-react-native';
import { format } from 'date-fns';
import { useMicList, useWorkers } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useExcelExport } from '../../hooks/useExcelExport';
import { useTheme, spacing, radius } from '../../theme';
import { Select, EmptyState, HeaderButton, Badge } from '../../components/UI';
import SerialNumberBadges from '../../components/SerialNumberBadges';
import { STATUS_COLORS, STATUS_LABELS } from '../documents/docMeta';

interface Row {
  key: string;
  installationNo: string;
  siteId: string;
  installedBy: string;
  installedById: string;
  date: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  qtyInstalled: number;
  serialNumbers: string;
  status: string;
  micStatus: string;
  projectClient: string;
}

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'pending_approval', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

/** Colours for the per-line install state, which is not a document status. */
const LINE_STATUS_VARIANT: Record<string, 'green' | 'yellow' | 'red' | 'blue' | 'gray'> = {
  Installed: 'green',
  Partial: 'yellow',
  Pending: 'gray',
  Damaged: 'red',
  Delivered: 'blue',
};

const fullName = (u: any) =>
  u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : '';

const shortDate = (value?: string) => {
  if (!value) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return isNaN(d.getTime()) ? '—' : format(d, 'd MMM yyyy');
};

/**
 * Every line on every installation confirmation, at any stage.
 *
 * Unlike the assigned report, drafts are worth showing: a MIC sitting unapproved
 * is exactly what a manager is looking for, so the document status is a filter
 * rather than a gate.
 */
export default function InstallationsReportScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: micList = [], isFetching, refetch } = useMicList();
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  const { exportToExcel, exporting } = useExcelExport();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [worker, setWorker] = useState('');
  const [site, setSite] = useState('');

  const rows = useMemo<Row[]>(() => (micList as any[])
    .flatMap(mic => (mic.items || [])
      .filter((line: any) => line.itemCode?.trim())
      .map((line: any, i: number) => ({
        key: `${mic.id}-${i}`,
        installationNo: mic.micNo || '',
        siteId: mic.siteId || '',
        installedBy: fullName(mic.installedBy),
        installedById: mic.installedById || '',
        date: mic.date || mic.createdAt || '',
        itemCode: line.itemCode,
        itemDescription: line.itemDescription || '',
        unit: line.unit || 'pcs',
        qtyInstalled: Number(line.qtyInstalled) || 0,
        serialNumbers: line.serialNumbers || '',
        status: line.status || '',
        micStatus: mic.status || 'draft',
        projectClient: mic.projectClient || '',
      }))),
    [micList]);

  const siteOptions = useMemo(
    () => [...new Set(rows.map(r => r.siteId).filter(Boolean))].sort(),
    [rows],
  );

  // A worker sees only what they installed.
  const visible = useMemo(() => {
    const mine = isManager ? rows : rows.filter(r => r.installedById === user?.id);
    const q = search.trim().toLowerCase();
    return mine.filter(r => {
      const matchStatus = !status || r.micStatus === status;
      const matchWorker = !worker || r.installedById === worker;
      const matchSite = !site || r.siteId === site;
      const matchQ = !q
        || r.installationNo.toLowerCase().includes(q)
        || r.siteId.toLowerCase().includes(q)
        || r.itemCode.toLowerCase().includes(q)
        || r.itemDescription.toLowerCase().includes(q)
        || r.serialNumbers.toLowerCase().includes(q);
      return matchStatus && matchWorker && matchSite && matchQ;
    });
  }, [rows, isManager, user, search, status, worker, site]);

  const totalQty = visible.reduce((sum, r) => sum + r.qtyInstalled, 0);
  const uniqueSites = new Set(visible.map(r => r.siteId).filter(Boolean)).size;

  const handleExport = () => exportToExcel(
    visible.map(r => ({
      'Installation No.': r.installationNo,
      'Date': r.date ? shortDate(r.date) : '',
      'Site ID': r.siteId,
      'Project / Client': r.projectClient,
      'Item Code': r.itemCode,
      'Description': r.itemDescription,
      'Unit': r.unit,
      'Qty Installed': r.qtyInstalled,
      'Serial No.': r.serialNumbers,
      'Line Status': r.status,
      'Form Status': STATUS_LABELS[r.micStatus] || r.micStatus,
      'Installed By': r.installedBy,
    })),
    'installations.xlsx',
    'Installations',
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          Icon={Download}
          onPress={handleExport}
          disabled={exporting || visible.length === 0}
          accessibilityLabel="Export installations to Excel"
        />
      ),
    });
  }, [navigation, visible, exporting]);

  const renderItem = ({ item: r }: { item: Row }) => (
    <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
      <View style={styles.cardTop}>
        <View style={[styles.docChip, { backgroundColor: colors.accentDim }]}>
          <Text style={[styles.docChipText, { color: colors.accent }]}>{r.installationNo}</Text>
        </View>
        <View style={[styles.statusChip, { backgroundColor: (STATUS_COLORS[r.micStatus] || colors.text3) + '20' }]}>
          <Text style={[styles.statusChipText, { color: STATUS_COLORS[r.micStatus] || colors.text3 }]}>
            {STATUS_LABELS[r.micStatus] || r.micStatus}
          </Text>
        </View>
      </View>

      {!!r.siteId && (
        <Text style={[styles.site, { color: colors.text }]}>{r.siteId}</Text>
      )}

      <Text style={[styles.itemName, { color: colors.text }]}>
        {r.itemDescription || r.itemCode}
      </Text>
      <Text style={[styles.itemSku, { color: colors.text3 }]}>{r.itemCode}</Text>

      <View style={styles.metaRow}>
        <Text style={[styles.meta, { color: colors.text2 }]} numberOfLines={1}>
          {r.installedBy || '—'}
        </Text>
        <Text style={[styles.meta, { color: colors.text3 }]}>{shortDate(r.date)}</Text>
      </View>

      <View style={styles.badgeRow}>
        <Badge label={`${r.qtyInstalled} ${r.unit} installed`} variant="purple" />
        {!!r.status && (
          <Badge label={r.status} variant={LINE_STATUS_VARIANT[r.status] || 'gray'} />
        )}
      </View>

      {!!r.serialNumbers && <SerialNumberBadges value={r.serialNumbers} maxShow={6} />}

      {!!r.projectClient && (
        <Text style={[styles.project, { color: colors.text3 }]}>{r.projectClient}</Text>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <FlatList
        data={visible}
        keyExtractor={r => r.key}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl refreshing={isFetching} onRefresh={refetch} tintColor={colors.accent} />
        }
        ListEmptyComponent={
          <EmptyState
            message="No installations"
            sub={isManager
              ? 'Lines appear here as installation confirmations are raised.'
              : 'You have not confirmed any installations yet.'}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.chipRow}>
              {STATUS_FILTERS.map(f => {
                const active = status === f.key;
                return (
                  <TouchableOpacity
                    key={f.key || 'all'}
                    style={[styles.chip, {
                      backgroundColor: active ? colors.accentDim : colors.bg2,
                      borderColor: active ? colors.accent : colors.border,
                    }]}
                    onPress={() => setStatus(active ? '' : f.key)}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.accent : colors.text2 }]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.searchBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
              <Search size={15} color={colors.text3} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                value={search}
                onChangeText={setSearch}
                placeholder="Search MIC no, site, item, serial…"
                placeholderTextColor={colors.text3}
              />
            </View>

            {isManager && (
              <Select
                label="Installed By"
                value={worker}
                onChange={setWorker}
                placeholder="Anyone"
                options={(workers as any[]).map(w => ({ label: fullName(w), value: w.id }))}
              />
            )}
            {siteOptions.length > 0 && (
              <Select
                label="Site"
                value={site}
                onChange={setSite}
                placeholder="All sites"
                options={siteOptions.map(s => ({ label: s, value: s }))}
              />
            )}

            <View style={styles.summaryRow}>
              <View style={[styles.summaryBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
                <Text style={[styles.summaryNum, { color: colors.text }]}>{visible.length}</Text>
                <Text style={[styles.summaryLbl, { color: colors.text3 }]}>Lines</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
                <Text style={[styles.summaryNum, { color: colors.purple }]}>{totalQty}</Text>
                <Text style={[styles.summaryLbl, { color: colors.text3 }]}>Qty Installed</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
                <Text style={[styles.summaryNum, { color: colors.accent }]}>{uniqueSites}</Text>
                <Text style={[styles.summaryLbl, { color: colors.text3 }]}>Sites</Text>
              </View>
            </View>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: 32 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '500' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: radius.md, borderWidth: 1,
    paddingHorizontal: 12, height: 42, marginBottom: spacing.md,
  },
  searchInput: { flex: 1, fontSize: 14 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
  summaryBox: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: 12, alignItems: 'center' },
  summaryNum: { fontSize: 20, fontWeight: '800' },
  summaryLbl: { fontSize: 10, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.4 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  docChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm },
  docChipText: { fontSize: 11, fontWeight: '700' },
  statusChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  statusChipText: { fontSize: 10, fontWeight: '700' },
  site: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemSku: { fontSize: 11, marginTop: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  meta: { fontSize: 12, flex: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  project: { fontSize: 11, marginTop: 8 },
});
