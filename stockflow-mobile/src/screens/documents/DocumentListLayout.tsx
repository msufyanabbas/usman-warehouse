import React, { ReactElement, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, TextInput,
} from 'react-native';
import { Plus, Search } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';
import { EmptyState, Loading } from '../../components/UI';

export interface StatusFilter {
  key: string; // '' means All
  label: string;
}

interface Props<T> {
  docs: T[];
  isLoading: boolean;
  refetch: () => Promise<any>;
  /** Fields on each doc that the search box matches against. */
  searchFields: (doc: T) => (string | undefined)[];
  statusOf: (doc: T) => string;
  filters: StatusFilter[];
  searchPlaceholder: string;
  emptyMessage: string;
  emptySub: string;
  keyOf: (doc: T) => string;
  renderCard: (doc: T) => ReactElement;
  /** Managers-only documents pass false here to hide the FAB entirely. */
  canCreate: boolean;
  onCreate: () => void;
}

export default function DocumentListLayout<T>({
  docs, isLoading, refetch, searchFields, statusOf, filters,
  searchPlaceholder, emptyMessage, emptySub, keyOf, renderCard,
  canCreate, onCreate,
}: Props<T>) {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const list = docs.filter(doc => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || searchFields(doc).some(f => f?.toLowerCase().includes(q));
    const matchStatus = !statusFilter || statusOf(doc) === statusFilter;
    return matchSearch && matchStatus;
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Search size={16} color={colors.text3} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder={searchPlaceholder}
          placeholderTextColor={colors.text3}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Status filters */}
      <View style={styles.filterRow}>
        {filters.map(f => (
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
        <EmptyState message={emptyMessage} sub={emptySub} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={keyOf}
          renderItem={({ item }) => renderCard(item)}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 96 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
        />
      )}

      {canCreate && (
        <TouchableOpacity style={[styles.fab, { backgroundColor: colors.accent }]} onPress={onCreate}>
          <Plus size={24} color="#fff" />
        </TouchableOpacity>
      )}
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
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  filterText: { fontSize: 12, fontWeight: '500' },
  fab: {
    position: 'absolute', bottom: 24, right: 24,
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25, shadowRadius: 4,
  },
});
