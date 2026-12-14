import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TextInput, RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Search, Download } from 'lucide-react-native';
import { format } from 'date-fns';
import { useAssignmentForms, useWorkers } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useExcelExport } from '../../hooks/useExcelExport';
import { useTheme, spacing, radius } from '../../theme';
import { Select, EmptyState, HeaderButton, Badge } from '../../components/UI';
import SerialNumberBadges from '../../components/SerialNumberBadges';

interface Row {
  key: string;
  assignmentNo: string;
  assignedTo: string;
  assignedToId: string;
  date: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  serialNumber: string;
  qtyIssued: number;
  projectSite: string;
  department: string;
}

const fullName = (u: any) =>
  u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : '';

const shortDate = (value?: string) => {
  if (!value) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return isNaN(d.getTime()) ? '—' : format(d, 'd MMM yyyy');
};

/**
 * Every line that has actually left the warehouse on an assignment form.
 *
 * Only issued forms count: a draft or approved ASN has moved nothing yet. The
 * document is the record rather than the `assignments` table, because it is the
 * document that carries the serial the warehouse wrote down and the site the
 * stock went to.
 */
export default function AssignedUsedReportScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const { data: assignmentForms = [], isFetching, refetch } = useAssignmentForms();
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  const { exportToExcel, exporting } = useExcelExport();

  const [search, setSearch] = useState('');
  const [worker, setWorker] = useState('');

  const rows = useMemo<Row[]>(() => (assignmentForms as any[])
    .filter(form => form.status === 'issued')
    .flatMap(form => (form.items || [])
      .filter((line: any) => line.itemCode?.trim() && (Number(line.qtyIssued) || 0) > 0)
      .map((line: any, i: number) => ({
        key: `${form.id}-${i}`,
        assignmentNo: form.assignmentNo || '',
        assignedTo: fullName(form.assignedTo),
        assignedToId: form.assignedToId || '',
        date: form.date || form.createdAt || '',
        itemCode: line.itemCode,
        itemDescription: line.itemDescription || '',
        unit: line.unit || 'pcs',
        serialNumber: line.serialNumber || '',
        qtyIssued: Number(line.qtyIssued) || 0,
        projectSite: form.projectSite || '',
        department: form.department || '',
      }))),
    [assignmentForms]);

  // A worker is only shown what went out to them; the list is not theirs to browse.
  const visible = useMemo(() => {
    const mine = isManager ? rows : rows.filter(r => r.assignedToId === user?.id);
    const q = search.trim().toLowerCase();
    return mine.filter(r => {
      const matchWorker = !worker || r.assignedToId === worker;
      const matchQ = !q
        || r.itemCode.toLowerCase().includes(q)
        || r.itemDescription.toLowerCase().includes(q)
        || r.assignmentNo.toLowerCase().includes(q)
        || r.assignedTo.toLowerCase().includes(q)
        || r.serialNumber.toLowerCase().includes(q);
      return matchWorker && matchQ;
    });
  }, [rows, isManager, user, search, worker]);

  const totalQty = visible.reduce((sum, r) => sum + r.qtyIssued, 0);

  const handleExport = () => exportToExcel(
    visible.map(r => ({
      'Assignment No.': r.assignmentNo,
      'Date': r.date ? shortDate(r.date) : '',
      'Item Code': r.itemCode,
      'Description': r.itemDescription,
      'Unit': r.unit,
      'Qty Issued': r.qtyIssued,
      'Serial No.': r.serialNumber,
      'Assigned To': r.assignedTo,
      'Project / Site': r.projectSite,
      'Department': r.department,
    })),
    'assigned-items.xlsx',
    'Assigned Items',
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          Icon={Download}
          onPress={handleExport}
          disabled={exporting || visible.length === 0}
          accessibilityLabel="Export assigned items to Excel"
        />
      ),
    });
  }, [navigation, visible, exporting]);

  const renderItem = ({ item: r }: { item: Row }) => (
    <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
      <View style={styles.cardTop}>
        <View style={[styles.docChip, { backgroundColor: colors.accentDim }]}>
          <Text style={[styles.docChipText, { color: colors.accent }]}>{r.assignmentNo}</Text>
        </View>
        <Badge label={`${r.qtyIssued} ${r.unit}`} variant="blue" />
      </View>

      <Text style={[styles.itemName, { color: colors.text }]}>
        {r.itemDescription || r.itemCode}
      </Text>
      <Text style={[styles.itemSku, { color: colors.text3 }]}>{r.itemCode}</Text>

      <View style={styles.metaRow}>
        <Text style={[styles.meta, { color: colors.text2 }]} numberOfLines={1}>
          {r.assignedTo || 'Unassigned'}
        </Text>
        <Text style={[styles.meta, { color: colors.text3 }]}>{shortDate(r.date)}</Text>
      </View>

      {!!r.serialNumber && <SerialNumberBadges value={r.serialNumber} maxShow={6} />}

      {!!(r.projectSite || r.department) && (
        <Text style={[styles.site, { color: colors.text3 }]}>
          {[r.projectSite, r.department].filter(Boolean).join(' · ')}
        </Text>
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
            message="Nothing issued yet"
            sub={isManager
              ? 'Lines appear here once an assignment form is issued.'
              : 'Nothing has been issued to you on an assignment form.'}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={[styles.searchBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
              <Search size={15} color={colors.text3} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                value={search}
                onChangeText={setSearch}
                placeholder="Search item, serial, form no, worker…"
                placeholderTextColor={colors.text3}
              />
            </View>

            {isManager && (
              <Select
                label="Worker"
                value={worker}
                onChange={setWorker}
                placeholder="All workers"
                options={(workers as any[]).map(w => ({ label: fullName(w), value: w.id }))}
              />
            )}

            <View style={styles.summaryRow}>
              <View style={[styles.summaryBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
                <Text style={[styles.summaryNum, { color: colors.text }]}>{visible.length}</Text>
                <Text style={[styles.summaryLbl, { color: colors.text3 }]}>Line Items</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
                <Text style={[styles.summaryNum, { color: colors.accent }]}>{totalQty}</Text>
                <Text style={[styles.summaryLbl, { color: colors.text3 }]}>Qty Issued</Text>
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
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: radius.md, borderWidth: 1,
    paddingHorizontal: 12, height: 42, marginBottom: spacing.md,
  },
  searchInput: { flex: 1, fontSize: 14 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
  summaryBox: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: 12, alignItems: 'center' },
  summaryNum: { fontSize: 22, fontWeight: '800' },
  summaryLbl: { fontSize: 10, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.4 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  docChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm },
  docChipText: { fontSize: 11, fontWeight: '700' },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemSku: { fontSize: 11, marginTop: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  meta: { fontSize: 12, flex: 1 },
  site: { fontSize: 11, marginTop: 8 },
});
