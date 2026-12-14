import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, TextInput,
} from 'react-native';
import { Plus, Search } from 'lucide-react-native';
import { useMicList } from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { Card, EmptyState, Loading } from '../../components/UI';
import { MicDocument, MicStatus } from '../../types';
import { format } from 'date-fns';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending_approval: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

const FILTERS: { key: '' | MicStatus; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'pending_approval', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

export default function MicListScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { data: mics = [], isLoading, refetch } = useMicList();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | MicStatus>('');
  const [refreshing, setRefreshing] = useState(false);

  const statusColors: Record<string, string> = {
    draft: colors.text3,
    pending_approval: colors.yellow,
    approved: colors.green,
    rejected: colors.red,
  };

  const list = (mics as MicDocument[]).filter(m => {
    const q = search.toLowerCase();
    const matchSearch = !q ||
      m.micNo?.toLowerCase().includes(q) ||
      m.siteId?.toLowerCase().includes(q) ||
      m.projectClient?.toLowerCase().includes(q);
    const matchStatus = !statusFilter || m.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const renderItem = ({ item: mic }: { item: MicDocument }) => (
    <TouchableOpacity
      onPress={() => navigation.navigate('MicDetail', { id: mic.id })}
      activeOpacity={0.7}
    >
      <Card style={{ marginBottom: 10 }}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={[styles.micNo, { color: colors.accent }]}>{mic.micNo}</Text>
            <Text style={[styles.siteId, { color: colors.text }]}>{mic.siteId || 'No Site ID'}</Text>
            {!!mic.projectClient && (
              <Text style={[styles.project, { color: colors.text2 }]} numberOfLines={1}>
                {mic.projectClient}
              </Text>
            )}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <View style={[styles.statusBadge, { backgroundColor: statusColors[mic.status] + '20' }]}>
              <Text style={[styles.statusText, { color: statusColors[mic.status] }]}>
                {STATUS_LABELS[mic.status] || mic.status}
              </Text>
            </View>
            <Text style={[styles.itemCount, { color: colors.text3 }]}>
              {mic.items?.length || 0} items
            </Text>
          </View>
        </View>
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.footerText, { color: colors.text3 }]}>
            By: {mic.installedBy
              ? `${mic.installedBy.firstName} ${mic.installedBy.lastName}`
              : 'Unknown'}
          </Text>
          <Text style={[styles.footerText, { color: colors.text3 }]}>
            {mic.date
              ? format(new Date(mic.date), 'dd MMM yyyy')
              : format(new Date(mic.createdAt), 'dd MMM yyyy')}
          </Text>
        </View>
      </Card>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Search size={16} color={colors.text3} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search MIC no., site, project…"
          placeholderTextColor={colors.text3}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Status filters */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key || 'all'}
            style={[styles.filterChip, {
              backgroundColor: statusFilter === f.key ? colors.accent : colors.bg2,
              borderColor: statusFilter === f.key ? colors.accent : colors.border,
            }]}
            onPress={() => setStatusFilter(statusFilter === f.key ? '' : f.key)}
          >
            <Text style={[styles.filterText, {
              color: statusFilter === f.key ? '#fff' : colors.text2,
            }]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? <Loading /> : list.length === 0 ? (
        <EmptyState message="No MIC forms found" sub="Tap + to confirm an installation" />
      ) : (
        <FlatList
          data={list}
          keyExtractor={m => m.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 96 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.accent }]}
        onPress={() => navigation.navigate('MicDetail', { id: 'new' })}
      >
        <Plus size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    margin: spacing.md, marginBottom: 8,
    padding: 10, borderRadius: radius.md, borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterRow: {
    flexDirection: 'row', gap: 8,
    paddingHorizontal: spacing.md, marginBottom: 4,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '500' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  micNo: { fontSize: 13, fontWeight: '700' },
  siteId: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  project: { fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  itemCount: { fontSize: 11 },
  cardFooter: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingTop: 8, marginTop: 4, borderTopWidth: 1,
  },
  footerText: { fontSize: 11 },
  fab: {
    position: 'absolute', bottom: 24, right: 24,
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25, shadowRadius: 4,
  },
});
