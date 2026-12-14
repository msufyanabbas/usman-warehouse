import React, { useLayoutEffect, useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Plus, Search, Edit2, PlusCircle, ShoppingCart, ChevronRight, Download, Upload } from 'lucide-react-native';
import { useInventory, useCreateItemRequest } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useExcelExport } from '../../hooks/useExcelExport';
import { useTheme, spacing, radius } from '../../theme';
import { Badge, statusBadge, EmptyState, Loading, BottomSheet, Input, Select, HeaderButton } from '../../components/UI';
import { InventoryItem } from '../../types';

export default function InventoryScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: items = [], isLoading, refetch } = useInventory();
  const createRequest = useCreateItemRequest();
  const navigation = useNavigation<any>();

  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const isWorker = user?.role === 'worker';

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  // Same extra filters as the web Inventory page.
  const [schemeFilter, setSchemeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');
  const [requestItem, setRequestItem] = useState<InventoryItem | null>(null);
  const [reqQty, setReqQty] = useState('1');
  const [reqReason, setReqReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { exportToExcel, exporting } = useExcelExport();

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const schemeOptions = useMemo(() =>
    [...new Set((items as InventoryItem[]).map(i => i.schemeNo).filter(Boolean))].sort()
      .map(v => ({ label: v as string, value: v as string })), [items]);
  const categoryOptions = useMemo(() =>
    [...new Set((items as InventoryItem[]).map(i => i.category).filter(Boolean))].sort()
      .map(v => ({ label: v as string, value: v as string })), [items]);
  const conditionOptions = ['new', 'good', 'fair', 'poor'].map(c => ({ label: c.charAt(0).toUpperCase() + c.slice(1), value: c }));

  const filtered = useMemo(() => {
    const list = items as InventoryItem[];
    return list.filter(i => {
      const q = search.toLowerCase();
      const matchQ = !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q) ||
        i.schemeNo?.toLowerCase().includes(q) || i.projectName?.toLowerCase().includes(q) ||
        i.serialNumber?.toLowerCase().includes(q) || i.purchaseOrder?.toLowerCase().includes(q);
      if (schemeFilter && i.schemeNo !== schemeFilter) return false;
      if (categoryFilter && i.category !== categoryFilter) return false;
      if (conditionFilter && i.condition !== conditionFilter) return false;
      const matchStock =
        !stockFilter ||
        (stockFilter === 'in' && i.availableQuantity > 0) ||
        (stockFilter === 'out' && i.availableQuantity === 0) ||
        (stockFilter === 'low' && i.availableQuantity > 0 && i.availableQuantity <= 3);
      return matchQ && matchStock;
    });
  }, [items, search, stockFilter, schemeFilter, categoryFilter, conditionFilter]);

  const handleExport = () => exportToExcel(
    filtered.map(item => ({
      'Name': item.name,
      'SKU': item.sku,
      'Serial No.': item.serialNumber || '',
      'Purchase Order': item.purchaseOrder || '',
      'Scheme No.': item.schemeNo || '',
      'Project': item.projectName || '',
      'Category': item.category || '',
      'Brand': item.brand || '',
      'Condition': item.condition,
      'Total Qty': item.totalQuantity,
      'Available': item.availableQuantity,
      'Assigned': item.assignedQuantity,
      'Used': item.usedQuantity || 0,
      'Location': item.location || '',
      'Notes': item.notes || '',
      'Received Date': (item.receivedAt || item.createdAt || '').slice(0, 10),
    })),
    'inventory.xlsx',
    'Inventory',
  );

  // The export follows the filters on screen — what you are looking at is what
  // lands in the file.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row' }}>
          {isManager && (
            <HeaderButton
              Icon={Upload}
              onPress={() => navigation.navigate('BulkImport')}
              accessibilityLabel="Bulk import inventory"
            />
          )}
          <HeaderButton
            Icon={Download}
            onPress={handleExport}
            disabled={exporting || filtered.length === 0}
            accessibilityLabel="Export inventory to Excel"
          />
        </View>
      ),
    });
  }, [navigation, filtered, exporting, isManager]);

  const handleRequest = async () => {
    if (!requestItem) return;
    await createRequest.mutateAsync({ itemId: requestItem.id, quantity: parseInt(reqQty) || 1, reason: reqReason });
    setRequestItem(null); setReqQty('1'); setReqReason('');
  };

  const renderItem = ({ item }: { item: InventoryItem }) => {
    const availColor = item.availableQuantity === 0 ? colors.red : item.availableQuantity <= 3 ? colors.yellow : colors.green;
    return (
      <TouchableOpacity
        style={[styles.itemCard, { backgroundColor: colors.bg2, borderColor: colors.border }]}
        onPress={() => navigation.navigate('InventoryDetail', { item })}
        activeOpacity={0.7}
      >
        <View style={styles.itemTop}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.itemSku, { color: colors.text3 }]}>{item.sku}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {statusBadge(item.condition)}
            <ChevronRight size={16} color={colors.text3} />
          </View>
        </View>

        {(item.schemeNo || item.projectName) && (
          <View style={styles.metaRow}>
            {item.schemeNo && <Text style={[styles.metaTag, { color: colors.text2 }]}>📋 {item.schemeNo}</Text>}
            {item.projectName && <Text style={[styles.metaTag, { color: colors.text2 }]}>🏗 {item.projectName}</Text>}
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: colors.bg3 }]}>
            <Text style={[styles.statPillNum, { color: colors.text }]}>{item.totalQuantity}</Text>
            <Text style={[styles.statPillLbl, { color: colors.text3 }]}>Total</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.bg3 }]}>
            <Text style={[styles.statPillNum, { color: availColor }]}>{item.availableQuantity}</Text>
            <Text style={[styles.statPillLbl, { color: colors.text3 }]}>Avail.</Text>
          </View>
          {!isWorker && (
            <>
              <View style={[styles.statPill, { backgroundColor: colors.bg3 }]}>
                <Text style={[styles.statPillNum, { color: colors.yellow }]}>{item.assignedQuantity}</Text>
                <Text style={[styles.statPillLbl, { color: colors.text3 }]}>Assigned</Text>
              </View>
              <View style={[styles.statPill, { backgroundColor: colors.bg3 }]}>
                <Text style={[styles.statPillNum, { color: colors.purple }]}>{item.usedQuantity || 0}</Text>
                <Text style={[styles.statPillLbl, { color: colors.text3 }]}>Used</Text>
              </View>
            </>
          )}
        </View>

        {isWorker && item.availableQuantity > 0 && (
          <TouchableOpacity
            style={[styles.requestBtn, { backgroundColor: colors.accentDim, borderColor: 'rgba(79,124,255,0.2)' }]}
            onPress={() => { setRequestItem(item); setReqQty('1'); setReqReason(''); }}
          >
            <ShoppingCart size={14} color={colors.accent} />
            <Text style={[styles.requestBtnText, { color: colors.accent }]}>Request Items</Text>
          </TouchableOpacity>
        )}

        {isManager && (
          <View style={styles.managerRow}>
            <TouchableOpacity
              style={[styles.mgrBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => navigation.navigate('EditItem', { item })}
            >
              <Edit2 size={13} color={colors.text2} />
              <Text style={[styles.mgrBtnText, { color: colors.text2 }]}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.mgrBtn, { backgroundColor: colors.bg3, borderColor: colors.border }]}
              onPress={() => navigation.navigate('AddStock', { item })}
            >
              <PlusCircle size={13} color={colors.accent} />
              <Text style={[styles.mgrBtnText, { color: colors.accent }]}>Add Stock</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.topRow}>
        <View style={[styles.searchBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
          <Search size={15} color={colors.text3} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, SKU, scheme, serial, PO…"
            placeholderTextColor={colors.text3}
          />
        </View>
        {isManager && (
          <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.accent }]} onPress={() => navigation.navigate('AddItem')}>
            <Plus size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterRow}>
        {[{ key: '', label: 'All' }, { key: 'in', label: 'In Stock' }, { key: 'low', label: 'Low' }, { key: 'out', label: 'Out' }].map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.chip, { backgroundColor: colors.bg2, borderColor: stockFilter === f.key ? colors.accent : colors.border },
              stockFilter === f.key && { backgroundColor: colors.accentDim }]}
            onPress={() => setStockFilter(stockFilter === f.key ? '' : f.key)}
          >
            <Text style={[styles.chipText, { color: stockFilter === f.key ? colors.accent : colors.text2 }]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
        <Text style={[styles.count, { color: colors.text3 }]}>{filtered.length} items</Text>
      </View>

      <View style={styles.selectRow}>
        <View style={{ flex: 1 }}>
          <Select value={schemeFilter} onChange={setSchemeFilter} placeholder="All schemes"
            options={[{ label: 'All schemes', value: '' }, ...schemeOptions]} />
        </View>
        <View style={{ flex: 1 }}>
          <Select value={categoryFilter} onChange={setCategoryFilter} placeholder="All categories"
            options={[{ label: 'All categories', value: '' }, ...categoryOptions]} />
        </View>
        <View style={{ flex: 1 }}>
          <Select value={conditionFilter} onChange={setConditionFilter} placeholder="Any condition"
            options={[{ label: 'Any condition', value: '' }, ...conditionOptions]} />
        </View>
      </View>

      {isLoading ? <Loading /> : filtered.length === 0 ? (
        <EmptyState message="No items found" sub="Try adjusting your filters" />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}

      <BottomSheet
        visible={!!requestItem}
        onClose={() => setRequestItem(null)}
        title={`Request — ${requestItem?.name}`}
        footer={
          <>
            <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setRequestItem(null)}>
              <Text style={[styles.cancelBtnText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.accent }, createRequest.isPending && { opacity: 0.5 }]}
              onPress={handleRequest} disabled={createRequest.isPending}
            >
              <Text style={styles.submitBtnText}>{createRequest.isPending ? 'Submitting…' : 'Submit Request'}</Text>
            </TouchableOpacity>
          </>
        }
      >
        {requestItem && (
          <View>
            <View style={[styles.infoBox, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.infoName, { color: colors.text }]}>{requestItem.name}</Text>
              <Text style={[styles.infoSub, { color: colors.text2 }]}>
                Available: <Text style={{ color: colors.green, fontWeight: '700' }}>{requestItem.availableQuantity}</Text>
              </Text>
            </View>
            <View style={[styles.noticeBanner, { backgroundColor: colors.accentDim, borderColor: 'rgba(79,124,255,0.2)' }]}>
              <Text style={[styles.noticeText, { color: colors.accent }]}>Your request will be sent to your manager for approval.</Text>
            </View>
            <Input label="Quantity" value={reqQty} onChangeText={setReqQty} keyboardType="numeric" required />
            <Input label="Reason (optional)" value={reqReason} onChangeText={setReqReason} placeholder="Why do you need these items?" multiline numberOfLines={3} />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { flexDirection: 'row', gap: 10, padding: spacing.md, paddingBottom: 8 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 14 },
  addBtn: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.md, paddingBottom: 8 },
  selectRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.md, marginBottom: -4 },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '500' },
  count: { fontSize: 12, marginLeft: 'auto' },
  list: { padding: spacing.md, paddingTop: 4, paddingBottom: 32 },
  itemCard: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  itemTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemSku: { fontSize: 11, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  metaTag: { fontSize: 11 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  statPill: { flex: 1, borderRadius: radius.sm, padding: 8, alignItems: 'center' },
  statPillNum: { fontSize: 17, fontWeight: '700' },
  statPillLbl: { fontSize: 10, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.3 },
  requestBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.sm, padding: 9, borderWidth: 1 },
  requestBtnText: { fontWeight: '600', fontSize: 13 },
  managerRow: { flexDirection: 'row', gap: 8 },
  mgrBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.sm, padding: 8, borderWidth: 1 },
  mgrBtnText: { fontSize: 12, fontWeight: '500' },
  infoBox: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  infoName: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
  infoSub: { fontSize: 13 },
  noticeBanner: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1 },
  noticeText: { fontSize: 12, lineHeight: 18 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelBtnText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});