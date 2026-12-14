import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, Alert,
} from 'react-native';
import { Plus, Edit2, Trash2, CornerDownRight } from 'lucide-react-native';
import {
  useCategories, useCategoriesFlat, useCreateCategory,
  useUpdateCategory, useDeleteCategory,
} from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { BottomSheet, Input, Select, EmptyState, Loading } from '../../components/UI';
import { Category } from '../../types';

/** A parent and its children, flattened for a single FlatList. */
interface Row {
  category: Category;
  depth: number;
}

const flatten = (nodes: Category[], depth = 0): Row[] =>
  nodes.flatMap(c => [{ category: c, depth }, ...flatten(c.children ?? [], depth + 1)]);

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const { data: tree = [], isLoading, refetch } = useCategories();
  const { data: flatList = [] } = useCategoriesFlat();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');

  const rows = flatten(tree as Category[]);

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const openNew = () => {
    setEditing(null);
    setName(''); setDescription(''); setParentId('');
    setShowForm(true);
  };

  const openEdit = (c: Category) => {
    setEditing(c);
    setName(c.name);
    setDescription(c.description || '');
    setParentId(c.parentId || '');
    setShowForm(true);
  };

  const handleSave = async () => {
    // `parentId` is @IsUUID on the server, so an unset parent is omitted.
    const data = { name: name.trim(), description: description.trim(), parentId: parentId || undefined };
    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, data });
      } else {
        await createCategory.mutateAsync(data);
      }
      setShowForm(false);
    } catch {
      // The mutation hook has already surfaced the message.
    }
  };

  const handleDelete = (c: Category) => {
    Alert.alert('Delete Category', `Delete "${c.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory.mutate(c.id) },
    ]);
  };

  // A category cannot be its own parent; deeper cycles are the server's call.
  const parentOptions = (flatList as Category[])
    .filter(c => c.id !== editing?.id)
    .map(c => ({ label: c.name, value: c.id }));

  const saving = createCategory.isPending || updateCategory.isPending;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {isLoading ? <Loading /> : rows.length === 0 ? (
        <EmptyState message="No categories yet" sub="Tap + to add the first one" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={r => r.category.id}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 96 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          renderItem={({ item: row }) => (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.bg2, borderColor: colors.border, marginLeft: row.depth * 18 },
              ]}
            >
              {row.depth > 0 && <CornerDownRight size={14} color={colors.text3} />}
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>{row.category.name}</Text>
                {!!row.category.description && (
                  <Text style={[styles.desc, { color: colors.text3 }]} numberOfLines={1}>
                    {row.category.description}
                  </Text>
                )}
              </View>
              <TouchableOpacity onPress={() => openEdit(row.category)} hitSlop={8}>
                <Edit2 size={16} color={colors.text2} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(row.category)} hitSlop={8}>
                <Trash2 size={16} color={colors.red} />
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.accent }]} onPress={openNew}>
        <Plus size={24} color="#fff" />
      </TouchableOpacity>

      <BottomSheet
        visible={showForm}
        onClose={() => setShowForm(false)}
        title={editing ? 'Edit Category' : 'New Category'}
        footer={
          <>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={() => setShowForm(false)}
            >
              <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: colors.accent },
                (saving || name.trim().length < 2) && { opacity: 0.5 },
              ]}
              onPress={handleSave}
              disabled={saving || name.trim().length < 2}
            >
              <Text style={styles.submitText}>{saving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </>
        }
      >
        <Input label="Name" value={name} onChangeText={setName} placeholder="At least 2 characters" required />
        <Input label="Description" value={description} onChangeText={setDescription} placeholder="Optional" multiline numberOfLines={2} />
        <Select
          label="Parent Category"
          value={parentId}
          onChange={setParentId}
          placeholder="None (top level)"
          options={parentOptions}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: radius.md, borderWidth: 1,
    padding: spacing.md, marginBottom: 8,
  },
  name: { fontSize: 14, fontWeight: '600' },
  desc: { fontSize: 11, marginTop: 2 },
  fab: {
    position: 'absolute', bottom: 24, right: 24,
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25, shadowRadius: 4,
  },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
