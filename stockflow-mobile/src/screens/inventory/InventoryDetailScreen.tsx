import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useDeleteItem } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';
import { statusBadge, Badge } from '../../components/UI';
import SerialNumberBadges from '../../components/SerialNumberBadges';
import { InventoryItem } from '../../types';

export default function InventoryDetailScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { item }: { item: InventoryItem } = route.params;
  const { user } = useAuth();
  const deleteItem = useDeleteItem();

  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const availColor = item.availableQuantity === 0 ? colors.red : item.availableQuantity <= 3 ? colors.yellow : colors.green;

  const handleDelete = () => {
    Alert.alert('Remove Item', `Remove "${item.name}" from inventory?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => { await deleteItem.mutateAsync(item.id); navigation.goBack(); } },
    ]);
  };

  const Row = ({ label, value }: { label: string; value: string | number }) => (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.rowLabel, { color: colors.text3 }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.text }]}>{value ?? '—'}</Text>
    </View>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
          <Text style={[styles.sku, { color: colors.text3 }]}>SKU: {item.sku}</Text>
        </View>
        {statusBadge(item.condition)}
      </View>

      <View style={styles.statsRow}>
        {[
          { label: 'Total', value: item.totalQuantity, color: colors.text },
          { label: 'Available', value: item.availableQuantity, color: availColor },
          { label: 'Assigned', value: item.assignedQuantity, color: colors.yellow },
          { label: 'Used', value: item.usedQuantity || 0, color: colors.purple },
        ].map(s => (
          <View key={s.label} style={[styles.statBox, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
            <Text style={[styles.statNum, { color: s.color }]}>{s.value}</Text>
            <Text style={[styles.statLbl, { color: colors.text3 }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text3 }]}>Item Details</Text>
        {!!item.serialNumber && (
          <View style={[styles.row, styles.serialRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.rowLabel, { color: colors.text3 }]}>Serial No.</Text>
            <SerialNumberBadges value={item.serialNumber} />
          </View>
        )}
        <Row label="Scheme No." value={item.schemeNo} />
        <Row label="Project" value={item.projectName} />
        <Row label="Category" value={item.category || '—'} />
        <Row label="Brand" value={item.brand || '—'} />
        <Row label="Model" value={item.model || '—'} />
        <Row label="Location" value={item.location || '—'} />
        <Row label="Condition" value={item.condition} />
      </View>

      {item.description && (
        <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>Description</Text>
          <Text style={[styles.bodyText, { color: colors.text2 }]}>{item.description}</Text>
        </View>
      )}

      {item.notes && (
        <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text3 }]}>Notes</Text>
          <Text style={[styles.bodyText, { color: colors.text2 }]}>{item.notes}</Text>
        </View>
      )}

      {isManager && (
        <>
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.bg2, borderColor: colors.border }]} onPress={() => navigation.navigate('EditItem', { item })}>
              <Text style={[styles.editBtnText, { color: colors.text }]}>✏ Edit Item</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.stockBtn, { backgroundColor: colors.accent }]} onPress={() => navigation.navigate('AddStock', { item })}>
              <Text style={styles.stockBtnText}>+ Add Stock</Text>
            </TouchableOpacity>
          </View>
          {item.availableQuantity > 0 && (
            <TouchableOpacity
              style={[styles.removeStockBtn, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]}
              onPress={() => navigation.navigate('RemoveStock', { item })}
            >
              <Text style={[styles.removeStockText, { color: colors.red }]}>− Remove Stock</Text>
            </TouchableOpacity>
          )}
        </>
      )}

      {user?.role === 'admin' && (
        <TouchableOpacity style={[styles.deleteBtn, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]} onPress={handleDelete}>
          <Text style={[styles.deleteBtnText, { color: colors.red }]}>🗑 Remove Item</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  name: { fontSize: 20, fontWeight: '700' },
  sku: { fontSize: 12, marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statBox: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: 12, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLbl: { fontSize: 10, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.4 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, marginBottom: 12 },
  sectionTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1 },
  // A run of serials needs the full width, so this one stacks instead.
  serialRow: { flexDirection: 'column', alignItems: 'flex-start' },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13, fontWeight: '500' },
  bodyText: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  editBtn: { flex: 1, borderRadius: radius.md, padding: 13, alignItems: 'center', borderWidth: 1 },
  editBtnText: { fontWeight: '600', fontSize: 14 },
  stockBtn: { flex: 1, borderRadius: radius.md, padding: 13, alignItems: 'center' },
  stockBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  removeStockBtn: { borderRadius: radius.md, padding: 13, alignItems: 'center', borderWidth: 1, marginBottom: 12 },
  removeStockText: { fontWeight: '600', fontSize: 14 },
  deleteBtn: { borderRadius: radius.md, padding: 13, alignItems: 'center', borderWidth: 1 },
  deleteBtnText: { fontWeight: '600', fontSize: 14 },
});