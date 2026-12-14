import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useUpdateItem, useCategoriesFlat } from '../../hooks/useApi';
import { useTheme, spacing } from '../../theme';
import { Input, Select } from '../../components/UI';
import { TouchableOpacity, Text } from 'react-native';
import { radius } from '../../theme';
import { InventoryItem } from '../../types';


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

export default function EditItemScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { item }: { item: InventoryItem } = route.params;
  const updateItem = useUpdateItem();

  const [name, setName] = useState(item.name);
  const [schemeNo, setSchemeNo] = useState(item.schemeNo || '');
  const [projectName, setProjectName] = useState(item.projectName || '');
  const [category, setCategory] = useState(item.category || '');
  const categoryOptions = useCategoryOptions(item.category);
  const [purchaseOrder, setPurchaseOrder] = useState(item.purchaseOrder || '');
  const [serialNumber, setSerialNumber] = useState(item.serialNumber || '');
  const [brand, setBrand] = useState(item.brand || '');
  const [model, setModel] = useState(item.model || '');
  const [condition, setCondition] = useState<string>(item.condition);
  const [location, setLocation] = useState(item.location || '');
  const [description, setDescription] = useState(item.description || '');
  const [notes, setNotes] = useState(item.notes || '');

  const handleSubmit = async () => {
    if (!name.trim()) { Alert.alert('Required Fields', 'Item name is required.'); return; }
    await updateItem.mutateAsync({
      id: item.id,
      data: {
        name,
        description: description || undefined,
        category: category || undefined,
        brand: brand || undefined,
        model: model || undefined,
        condition,
        location: location || undefined,
        notes: notes || undefined,
        schemeNo: schemeNo || undefined,
        projectName: projectName || undefined,
        purchaseOrder: purchaseOrder || undefined,
        serialNumber: serialNumber || undefined,
      },
    });
    navigation.goBack();
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Input label="Item Name" value={name} onChangeText={setName} required />
      <Input label="Serial No." value={serialNumber} onChangeText={setSerialNumber} />
      <Input label="Scheme No." value={schemeNo} onChangeText={setSchemeNo} />
      <Input label="Project Name" value={projectName} onChangeText={setProjectName} />
      <Input label="Purchase Order" value={purchaseOrder} onChangeText={setPurchaseOrder} />
      <Select label="Category" value={category} onChange={setCategory} placeholder="Select category" options={categoryOptions} />
      <Input label="Brand" value={brand} onChangeText={setBrand} />
      <Input label="Model" value={model} onChangeText={setModel} />
      <Select label="Condition" value={condition} onChange={setCondition} options={CONDITIONS} />
      <Input label="Storage Location" value={location} onChangeText={setLocation} />
      <Input label="Description" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
      <Input label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={2} />
      <View style={styles.footer}>
        <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => navigation.goBack()}>
          <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, updateItem.isPending && { opacity: 0.5 }]} onPress={handleSubmit} disabled={updateItem.isPending}>
          <Text style={styles.submitText}>{updateItem.isPending ? 'Saving…' : 'Save Changes'}</Text>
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