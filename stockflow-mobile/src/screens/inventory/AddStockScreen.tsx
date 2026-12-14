import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAddStock } from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { Input, DatePicker } from '../../components/UI';
import { InventoryItem } from '../../types';

export default function AddStockScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { item }: { item: InventoryItem } = route.params;
  const addStock = useAddStock();
  const [quantity, setQuantity] = useState('1');
  // Same optional fields as the web "Add Stock" dialog.
  const [schemeNo, setSchemeNo] = useState('');
  const [receivedAt, setReceivedAt] = useState('');

  const handleSubmit = async () => {
    const today = new Date().toISOString().split('T')[0];
    if (receivedAt && receivedAt > today) {
      Alert.alert('Invalid date', 'Received date cannot be in the future.');
      return;
    }
    await addStock.mutateAsync({
      id: item.id,
      quantity: parseInt(quantity) || 1,
      receivedAt: receivedAt || undefined,
      schemeNo: schemeNo.trim() || undefined,
    });
    navigation.goBack();
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text>
        <Text style={[styles.itemSku, { color: colors.text3 }]}>SKU: {item.sku}</Text>
        <View style={styles.stockRow}>
          {[
            { label: 'Current Stock', value: item.totalQuantity, color: colors.text },
            { label: 'Available', value: item.availableQuantity, color: colors.green },
            { label: 'Assigned', value: item.assignedQuantity, color: colors.yellow },
          ].map(s => (
            <View key={s.label} style={[styles.stockChip, { backgroundColor: colors.bg3 }]}>
              <Text style={[styles.stockChipLabel, { color: colors.text3 }]}>{s.label}</Text>
              <Text style={[styles.stockChipValue, { color: s.color }]}>{s.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {parseInt(quantity) > 0 && (
        <View style={[styles.preview, { backgroundColor: colors.greenDim, borderColor: 'rgba(34,197,94,0.2)' }]}>
          <Text style={[styles.previewLabel, { color: colors.green }]}>After adding {quantity} units:</Text>
          <Text style={[styles.previewValue, { color: colors.text }]}>
            Total: <Text style={{ color: colors.green, fontWeight: '700' }}>{item.totalQuantity + (parseInt(quantity) || 0)}</Text>
            {'  '}Available: <Text style={{ color: colors.green, fontWeight: '700' }}>{item.availableQuantity + (parseInt(quantity) || 0)}</Text>
          </Text>
        </View>
      )}

      <Input label="Quantity to Add" value={quantity} onChangeText={setQuantity} keyboardType="numeric" required />
      <Input
        label="Scheme No."
        value={schemeNo}
        onChangeText={setSchemeNo}
        placeholder={item.schemeNo || 'Leave blank to keep existing scheme'}
      />
      {!!item.schemeNo && !schemeNo && (
        <Text style={[styles.hint, { color: colors.text3 }]}>Current: {item.schemeNo} — leave blank to keep it</Text>
      )}
      <DatePicker label="Received Date" value={receivedAt} onChange={setReceivedAt} placeholder="Today" />
      <Text style={[styles.hint, { color: colors.text3 }]}>Leave blank to use today's date</Text>

      <View style={styles.footer}>
        <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => navigation.goBack()}>
          <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }, (addStock.isPending || !quantity || parseInt(quantity) < 1) && { opacity: 0.5 }]} onPress={handleSubmit} disabled={addStock.isPending || !quantity || parseInt(quantity) < 1}>
          <Text style={styles.submitText}>{addStock.isPending ? 'Adding…' : `Add ${quantity || 0} to Stock`}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, marginBottom: 16 },
  itemName: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  itemSku: { fontSize: 12, marginBottom: 14 },
  stockRow: { flexDirection: 'row', gap: 10 },
  stockChip: { flex: 1, borderRadius: radius.sm, padding: 10, alignItems: 'center' },
  stockChipLabel: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  stockChipValue: { fontSize: 18, fontWeight: '700', marginTop: 3 },
  preview: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1 },
  previewLabel: { fontSize: 12, marginBottom: 4 },
  previewValue: { fontSize: 14 },
  hint: { fontSize: 11, marginTop: -8, marginBottom: 12 },
  footer: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});