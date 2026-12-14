import React, { useLayoutEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Activity, Trash2, Download } from 'lucide-react-native';
import { useItemUsage, useDeleteUsage, useWorkers, useInventory } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useExcelExport } from '../../hooks/useExcelExport';
import { useTheme, spacing, radius } from '../../theme';
import { Badge, EmptyState, Loading, Select, HeaderButton, Input, DatePicker } from '../../components/UI';
import { ItemUsage } from '../../types';
import { format, formatDistanceToNow } from 'date-fns';

export default function UsageScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: logs = [], isLoading, refetch } = useItemUsage();
  // /users/workers is manager-only on the API; a worker would just get a 403.
  const { data: workers = [] } = useWorkers(user?.role === 'admin' || user?.role === 'manager');
  const { data: inventory = [] } = useInventory();
  const deleteUsage = useDeleteUsage();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const [workerFilter, setWorkerFilter] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  // Same filters as the web Usage Log page.
  const [search, setSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation<any>();
  const { exportToExcel, exporting } = useExcelExport();

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const allUsage = logs as ItemUsage[];
  const list = allUsage.filter(u => {
    const q = search.toLowerCase();
    const matchSearch = !q || u.item?.name?.toLowerCase().includes(q) || u.taskNo?.toLowerCase().includes(q) ||
      u.projectName?.toLowerCase().includes(q) || u.workerUser?.firstName?.toLowerCase().includes(q);
    const when = new Date(u.usedAt || u.createdAt);
    return matchSearch &&
      (!workerFilter || u.workerUserId === workerFilter) &&
      (!itemFilter || u.itemId === itemFilter) &&
      (!taskFilter || u.taskNo === taskFilter) &&
      (!dateFrom || when >= new Date(dateFrom + 'T00:00:00')) &&
      (!dateTo || when <= new Date(dateTo + 'T23:59:59'));
  });
  const taskOptions = [...new Set(allUsage.map(u => u.taskNo).filter(Boolean))].sort() as string[];
  const hasFilters = !!(search || workerFilter || itemFilter || taskFilter || dateFrom || dateTo);
  const clearFilters = () => { setSearch(''); setWorkerFilter(''); setItemFilter(''); setTaskFilter(''); setDateFrom(''); setDateTo(''); };

  const totalUsed = list.reduce((s, l) => s + l.quantityUsed, 0);

  const handleExport = () => exportToExcel(
    list.map(log => ({
      'Item': log.item?.name || '',
      'SKU': log.item?.sku || '',
      'Worker': [log.workerUser?.firstName, log.workerUser?.lastName].filter(Boolean).join(' '),
      'Qty Used': log.quantityUsed,
      'Task No.': log.taskNo || '',
      'Project': log.projectName || '',
      'Date': log.usedAt ? format(new Date(log.usedAt), 'yyyy-MM-dd') : '',
      'Notes': log.notes || '',
    })),
    'usage-log.xlsx',
    'Usage Log',
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          Icon={Download}
          onPress={handleExport}
          disabled={exporting || list.length === 0}
          accessibilityLabel="Export usage log to Excel"
        />
      ),
    });
  }, [navigation, list, exporting]);

  const handleDelete = (id: string) => {
    Alert.alert('Delete Usage Record', 'This will restore the stock. Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteUsage.mutate(id) },
    ]);
  };

  const renderItem = ({ item: log }: { item: ItemUsage }) => {
    const canDelete = user?.role === 'admin' || log.workerUserId === user?.id;
    return (
      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemName, { color: colors.text }]}>{log.item?.name}</Text>
            <Text style={[styles.itemSku, { color: colors.text3 }]}>{log.item?.sku}</Text>
          </View>
          <Badge label={`${log.quantityUsed}× used`} variant="purple" />
        </View>
        <View style={styles.detailRow}>
          <View style={[styles.detailChip, { backgroundColor: colors.bg3 }]}>
            <Text style={[styles.detailLabel, { color: colors.text3 }]}>TASK</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{log.taskNo}</Text>
          </View>
          <View style={[styles.detailChip, { backgroundColor: colors.bg3 }]}>
            <Text style={[styles.detailLabel, { color: colors.text3 }]}>PROJECT</Text>
            <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>{log.projectName}</Text>
          </View>
          <View style={[styles.detailChip, { backgroundColor: colors.bg3 }]}>
            <Text style={[styles.detailLabel, { color: colors.text3 }]}>DATE</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{log.usedAt ? format(new Date(log.usedAt), 'dd MMM') : '—'}</Text>
          </View>
        </View>
        {isManager && <Text style={[styles.worker, { color: colors.text3 }]}>Worker: <Text style={{ color: colors.text }}>{log.workerUser?.firstName} {log.workerUser?.lastName}</Text></Text>}
        {log.notes && <Text style={[styles.notes, { color: colors.text3 }]}>"{log.notes}"</Text>}
        <View style={styles.footer}>
          <Text style={[styles.timeAgo, { color: colors.text3 }]}>{formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}</Text>
          {canDelete && (
            <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(log.id)}>
              <Trash2 size={14} color={colors.red} />
              <Text style={[styles.deleteBtnText, { color: colors.red }]}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.summary}>
        <Activity size={14} color={colors.text3} />
        <Text style={[styles.summaryText, { color: colors.text2 }]}>
          {list.length} records · <Text style={{ color: colors.purple, fontWeight: '700' }}>{totalUsed} units consumed</Text>{hasFilters ? ' (filtered)' : ''}
        </Text>
      </View>
      <View style={{ paddingHorizontal: spacing.md }}>
        <Input value={search} onChangeText={setSearch} placeholder="Search item, task, project, worker…" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Select value={taskFilter} onChange={setTaskFilter} placeholder="All Tasks"
              options={[{ label: 'All Tasks', value: '' }, ...taskOptions.map(t => ({ label: t, value: t }))]} />
          </View>
          <View style={{ flex: 1 }}>
            <DatePicker value={dateFrom} onChange={setDateFrom} placeholder="From date" />
          </View>
          <View style={{ flex: 1 }}>
            <DatePicker value={dateTo} onChange={setDateTo} placeholder="To date" />
          </View>
        </View>
        {hasFilters && (
          <TouchableOpacity onPress={clearFilters} style={{ alignSelf: 'flex-end', marginTop: -6, marginBottom: 6 }}>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>Clear filters</Text>
          </TouchableOpacity>
        )}
      </View>
      {isManager && (
        <View style={styles.filters}>
          <View style={{ flex: 1 }}>
            <Select value={workerFilter} onChange={setWorkerFilter} placeholder="All Workers" options={[{ label: 'All Workers', value: '' }, ...(workers as any[]).map((w: any) => ({ label: `${w.firstName} ${w.lastName}`, value: w.id }))]} />
          </View>
          <View style={{ flex: 1 }}>
            <Select value={itemFilter} onChange={setItemFilter} placeholder="All Items" options={[{ label: 'All Items', value: '' }, ...(inventory as any[]).map((i: any) => ({ label: i.name, value: i.id }))]} />
          </View>
        </View>
      )}
      {isLoading ? <Loading /> : list.length === 0 ? (
        <EmptyState message="No usage records" sub="Log item usage from the Assignments screen" />
      ) : (
        <FlatList
          data={list} keyExtractor={l => l.id} renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: spacing.md, paddingBottom: 4 },
  summaryText: { fontSize: 13 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.md, paddingBottom: 4 },
  list: { padding: spacing.md, paddingTop: 8, paddingBottom: 32 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  itemName: { fontSize: 14, fontWeight: '600' },
  itemSku: { fontSize: 11, marginTop: 2 },
  detailRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  detailChip: { flex: 1, borderRadius: radius.sm, padding: 8 },
  detailLabel: { fontSize: 9, letterSpacing: 0.5, fontWeight: '700' },
  detailValue: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  worker: { fontSize: 12, marginBottom: 6 },
  notes: { fontSize: 12, fontStyle: 'italic', marginBottom: 8 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeAgo: { fontSize: 11 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deleteBtnText: { fontSize: 12 },
});