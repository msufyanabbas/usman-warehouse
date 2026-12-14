import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useRemoveStock } from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select } from '../../components/UI';
import { InventoryItem } from '../../types';

const REASONS = ['Damaged', 'Expired', 'Lost', 'Adjustment', 'Other'];

export default function RemoveStockScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { item }: { item: InventoryItem } = route.params;
  const removeStock = useRemoveStock();
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('Damaged');

  const qty = parseInt(quantity, 10) || 0;
  // Only unassigned stock can be written off — what a worker is holding has to
  // come back through a return first.
  const tooMany = qty > item.availableQuantity;
  const invalid = removeStock.isPending || qty < 1 || tooMany;

  const handleSubmit = async () => {
    try {
      await removeStock.mutateAsync({ id: item.id, quantity: qty, reason });
      navigation.goBack();
    } catch {
      // The mutation hook has already surfaced the message.
    }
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

      {qty > 0 && !tooMany && (
        <View style={[styles.preview, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]}>
          <Text style={[styles.previewLabel, { color: colors.red }]}>After removing {qty} units:</Text>
          <Text style={[styles.previewValue, { color: colors.text }]}>
            Total: <Text style={{ color: colors.red, fontWeight: '700' }}>{item.totalQuantity - qty}</Text>
            {'  '}Available: <Text style={{ color: colors.red, fontWeight: '700' }}>{item.availableQuantity - qty}</Text>
          </Text>
        </View>
      )}

      {tooMany && (
        <View style={[styles.preview, { backgroundColor: colors.yellowDim, borderColor: 'rgba(245,158,11,0.2)' }]}>
          <Text style={[styles.previewLabel, { color: colors.yellow }]}>
            Only {item.availableQuantity} unit{item.availableQuantity !== 1 ? 's are' : ' is'} available.
            Stock held by a worker has to be returned before it can be written off.
          </Text>
        </View>
      )}

      <Input label="Quantity to Remove" value={quantity} onChangeText={setQuantity} keyboardType="numeric" required />
      <Select
        label="Reason"
        value={reason}
        onChange={setReason}
        options={REASONS.map(r => ({ label: r, value: r }))}
      />

      <View style={styles.footer}>
        <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => navigation.goBack()}>
          <Text style={[styles.cancelText, { color: colors.text2 }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: colors.red }, invalid && { opacity: 0.5 }]}
          onPress={handleSubmit}
          disabled={invalid}
        >
          <Text style={styles.submitText}>
            {removeStock.isPending ? 'Removing…' : `Remove ${qty || 0} from Stock`}
          </Text>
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
  previewLabel: { fontSize: 12, marginBottom: 4, lineHeight: 18 },
  previewValue: { fontSize: 14 },
  footer: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1 },
  cancelText: { fontWeight: '600', fontSize: 14 },
  submitBtn: { flex: 1, borderRadius: radius.md, padding: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
