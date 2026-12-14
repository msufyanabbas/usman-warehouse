import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Text, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useCreateItem, useCategoriesFlat } from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select } from '../../components/UI';


/** Catalog categories, labelled the way the web app stores them ("Parent › Child"). */
function useCategoryOptions(current?: string) {
  const { data: cats = [] } = useCategoriesFlat();
  const opts = (cats as any[]).map(c => {
    const label = c.parent ? `${c.parent.name} › ${c.name}` : c.name;
    return { label, value: label };
  }).sort((a, b) => a.label.localeCompare(b.label));
  // Keep an older free-text category selectable rather than silently dropping it.
  if (current && !opts.some(o => o.value === current)) opts.unshift({ label: current, value: current });
  return opts;
}
const CONDITIONS = ['new', 'good', 'fair', 'poor'].map(c => ({ label: c.charAt(0).toUpperCase() + c.slice(1), value: c }));

export default function AddItemScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const createItem = useCreateItem();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [schemeNo, setSchemeNo] = useState('');
  const [projectName, setProjectName] = useState('');
  const [totalQuantity, setTotalQuantity] = useState('1');
  const [category, setCategory] = useState('');
  const categoryOptions = useCategoryOptions();
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [condition, setCondition] = useState<string>('new');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = async () => {
    if (!name || !sku || !schemeNo || !projectName) { Alert.alert('Required Fields', 'Please fill in Name, SKU, Scheme No. and Project Name.'); return; }
    await createItem.mutateAsync({ name, sku, schemeNo, projectName, totalQuantity: parseInt(totalQuantity) || 1, category: category || undefined, brand: brand || undefined, model: model || undefined, condition, location: location || undefined, description: description || undefined, notes: notes || undefined });
    navigation.goBack();
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Input label="Item Name" value={name} onChangeText={setName} placeholder="e.g. Safety Helmet" required />
      <Input label="SKU" value={sku} onChangeText={setSku} placeholder="e.g. SH-001" required />
      <Input label="Scheme No." value={schemeNo} onChangeText={setSchemeNo} placeholder="e.g. SCH-2024-01" required />
      <Input label="Project Name" value={projectName} onChangeText={setProjectName} placeholder="e.g. Al Riyadh Bridge" required />
      <Input label="Initial Quantity" value={totalQuantity} onChangeText={setTotalQuantity} keyboardType="numeric" required />
      <Select label="Category" value={category} onChange={setCategory} placeholder="Select category" options={categoryOptions} />
      <Input label="Brand" value={brand} onChangeText={setBrand} />
      <Input label="Model" value={model} onChangeText={setModel} />
      <Select label="Condition" value={condition} onChange={setCondition} options={CONDITIONS} />
      <Input label="Storage Location" value={location} onChangeText={setLocation} placeholder="e.g. Shelf A-3" />
      <Input label="Description" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
      <Input label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={2} />
      <View style={styles.footer}>
        <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => navigation.goBack()}>
          <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, createItem.isPending && { opacity: 0.5 }]} onPress={handleSubmit} disabled={createItem.isPending}>
          <Text style={styles.submitText}>{createItem.isPending ? 'Adding…' : 'Add Item'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  footer: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});