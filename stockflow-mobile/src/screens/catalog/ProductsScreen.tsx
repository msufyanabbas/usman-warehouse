import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, RefreshControl, Alert,
} from 'react-native';
import { Plus, Edit2, Trash2, Search } from 'lucide-react-native';
import {
  useProducts, useCategoriesFlat, useCreateProduct,
  useUpdateProduct, useDeleteProduct,
} from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { BottomSheet, Input, Select, EmptyState, Loading } from '../../components/UI';
import { Category, Product } from '../../types';

export default function ProductsScreen() {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  // The list endpoint takes the search term, so filtering happens server-side.
  const { data: products = [], isLoading, refetch } = useProducts(search);
  const { data: categories = [] } = useCategoriesFlat();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [unit, setUnit] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [notes, setNotes] = useState('');

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const openNew = () => {
    setEditing(null);
    setName(''); setSku(''); setDescription('');
    setBrand(''); setModel(''); setUnit(''); setCategoryId(''); setNotes('');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setDescription(p.description || '');
    setBrand(p.brand || '');
    setModel(p.model || '');
    setUnit(p.unit || '');
    setCategoryId(p.categoryId || '');
    setNotes(p.notes || '');
    setShowForm(true);
  };

  const handleSave = async () => {
    const data = {
      name: name.trim(),
      sku: sku.trim(),
      description: description.trim(),
      brand: brand.trim(),
      model: model.trim(),
      unit: unit.trim(),
      notes: notes.trim(),
      // @IsUUID rejects an empty string, so an unset category is omitted.
      categoryId: categoryId || undefined,
    };
    try {
      if (editing) {
        await updateProduct.mutateAsync({ id: editing.id, data });
      } else {
        await createProduct.mutateAsync(data);
      }
      setShowForm(false);
    } catch {
      // The mutation hook has already surfaced the message.
    }
  };

  const handleDelete = (p: Product) => {
    Alert.alert('Delete Product', `Delete "${p.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteProduct.mutate(p.id) },
    ]);
  };

  const list = products as Product[];
  const saving = createProduct.isPending || updateProduct.isPending;
  // The server requires a name of at least 2 characters and a non-empty SKU.
  const invalid = saving || name.trim().length < 2 || !sku.trim();

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.searchBar, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Search size={16} color={colors.text3} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search products, SKU…"
          placeholderTextColor={colors.text3}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {isLoading ? <Loading /> : list.length === 0 ? (
        <EmptyState
          message="No products found"
          sub={search ? 'Try a different search' : 'Tap + to add the first one'}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={p => p.id}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 96 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          renderItem={({ item: p }) => (
            <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>{p.name}</Text>
                <Text style={[styles.sku, { color: colors.accent }]}>{p.sku}</Text>
                <Text style={[styles.meta, { color: colors.text3 }]} numberOfLines={1}>
                  {[p.category?.name, p.brand, p.model].filter(Boolean).join(' · ') || 'No category'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => openEdit(p)} hitSlop={8}>
                <Edit2 size={16} color={colors.text2} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(p)} hitSlop={8}>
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
        title={editing ? 'Edit Product' : 'New Product'}
        footer={
          <>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={() => setShowForm(false)}
            >
              <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.accent }, invalid && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={invalid}
            >
              <Text style={styles.submitText}>{saving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </>
        }
      >
        <Input label="Name" value={name} onChangeText={setName} placeholder="At least 2 characters" required />
        <Input label="SKU" value={sku} onChangeText={setSku} placeholder="Stock keeping unit" required />
        <Select
          label="Category"
          value={categoryId}
          onChange={setCategoryId}
          placeholder="None"
          options={(categories as Category[]).map(c => ({ label: c.name, value: c.id }))}
        />
        <Input label="Brand" value={brand} onChangeText={setBrand} placeholder="Optional" />
        <Input label="Model" value={model} onChangeText={setModel} placeholder="Optional" />
        <Input label="Unit" value={unit} onChangeText={setUnit} placeholder="e.g. pcs" />
        <Input label="Description" value={description} onChangeText={setDescription} placeholder="Optional" multiline numberOfLines={2} />
        <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" multiline numberOfLines={2} />
      </BottomSheet>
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
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: radius.md, borderWidth: 1,
    padding: spacing.md, marginBottom: 8,
  },
  name: { fontSize: 14, fontWeight: '600' },
  sku: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  meta: { fontSize: 11, marginTop: 2 },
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
