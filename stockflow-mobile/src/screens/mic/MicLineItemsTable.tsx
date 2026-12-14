import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select, DatePicker } from '../../components/UI';
import { ItemPicker } from '../../components/documents';
import SerialNumberBadges from '../../components/SerialNumberBadges';
import { WorkerItem } from '../../hooks/useWorkerItems';
import { MicItemStatus, MicLineItem } from '../../types';

interface Props {
  items: MicLineItem[];
  onChange: (items: MicLineItem[]) => void;
  editable?: boolean;
  itemStatuses: MicItemStatus[];
  /**
   * What may be installed. A worker only ever installs what was issued to them
   * on an assignment form; a manager filling one in on their behalf works
   * against the whole warehouse. `useWorkerItems` decides which. Left off, the
   * item code falls back to free text.
   */
  availableItems?: WorkerItem[];
}

const today = () => new Date().toISOString().split('T')[0];

const newItem = (): MicLineItem => ({
  itemCode: '',
  itemDescription: '',
  unit: 'pcs',
  qtyReceived: 0,
  qtyInstalled: 0,
  serialNumbers: '',
  installDate: today(),
  status: 'Pending',
});

export default function MicLineItemsTable({
  items, onChange, editable = true, itemStatuses, availableItems,
}: Props) {
  const { colors } = useTheme();

  const update = <K extends keyof MicLineItem>(index: number, field: K, value: MicLineItem[K]) => {
    onChange(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  /**
   * Picking carries over what the warehouse already recorded against the issue:
   * the quantity handed over becomes Qty Received, and the serials come with
   * it. Both stay editable — a line can be installed in part.
   *
   * `itemId` is dropped rather than blanked when the option has no inventory
   * row behind it: the MIC DTO validates it with @IsUUID() and refuses ''.
   */
  const pick = (index: number, picked: WorkerItem) => {
    onChange(items.map((item, i) => (i === index ? {
      ...item,
      itemId: picked.itemId || undefined,
      itemCode: picked.sku,
      itemDescription: picked.name,
      unit: picked.unit,
      qtyReceived: picked.availableQty,
      serialNumbers: picked.serialNumber || item.serialNumbers,
    } : item)));
  };

  const remove = (index: number) => {
    Alert.alert('Remove Item', 'Remove this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => onChange(items.filter((_, i) => i !== index)),
      },
    ]);
  };

  const add = () => onChange([...items, newItem()]);

  return (
    <View>
      {items.map((item, idx) => (
        <View
          key={idx}
          style={[styles.itemCard, { backgroundColor: colors.bg3, borderColor: colors.border }]}
        >
          {/* Item header with number and delete */}
          <View style={styles.itemHeader}>
            <View style={[styles.itemNum, { backgroundColor: colors.accentDim }]}>
              <Text style={[styles.itemNumText, { color: colors.accent }]}>{idx + 1}</Text>
            </View>
            {editable && (
              <TouchableOpacity onPress={() => remove(idx)} hitSlop={8}>
                <Trash2 size={16} color={colors.red} />
              </TouchableOpacity>
            )}
          </View>

          {availableItems ? (
            <ItemPicker
              label="Item Code (SKU)"
              value={item.itemCode}
              availableItems={availableItems}
              onSelect={picked => pick(idx, picked)}
              editable={editable}
              emptyMessage="Nothing has been issued to you on an assignment form yet."
            />
          ) : (
            <Input
              label="Item Code (SKU)"
              value={item.itemCode}
              onChangeText={v => update(idx, 'itemCode', v)}
              placeholder="e.g. CURR-01"
              editable={editable}
            />
          )}
          <Input
            label="Item Description"
            value={item.itemDescription}
            onChangeText={v => update(idx, 'itemDescription', v)}
            placeholder="Item name"
            editable={editable}
          />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Input
                label="Unit"
                value={item.unit}
                onChangeText={v => update(idx, 'unit', v)}
                placeholder="pcs"
                editable={editable}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Qty Received"
                value={String(item.qtyReceived || '')}
                onChangeText={v => update(idx, 'qtyReceived', parseInt(v, 10) || 0)}
                keyboardType="numeric"
                editable={editable}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Qty Installed"
                value={String(item.qtyInstalled || '')}
                onChangeText={v => update(idx, 'qtyInstalled', parseInt(v, 10) || 0)}
                keyboardType="numeric"
                editable={editable}
              />
            </View>
          </View>

          {editable ? (
            <Input
              label="Serial Number(s)"
              value={item.serialNumbers}
              onChangeText={v => update(idx, 'serialNumbers', v)}
              placeholder="e.g. SN-001, SN-002"
              editable
            />
          ) : (
            <View style={styles.readOnlyField}>
              <Text style={[styles.readOnlyLabel, { color: colors.text2 }]}>Serial Number(s)</Text>
              {item.serialNumbers
                ? <SerialNumberBadges value={item.serialNumbers} />
                : <Text style={[styles.readOnlyEmpty, { color: colors.text3 }]}>—</Text>}
            </View>
          )}

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <DatePicker
                label="Install Date"
                value={item.installDate}
                onChange={v => update(idx, 'installDate', v)}
                editable={editable}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Select
                label="Status"
                value={item.status}
                onChange={v => update(idx, 'status', v as MicItemStatus)}
                options={itemStatuses.map(s => ({ label: s, value: s }))}
                disabled={!editable}
              />
            </View>
          </View>
        </View>
      ))}

      {/* Add item button */}
      {editable && (
        <TouchableOpacity
          style={[styles.addBtn, { borderColor: colors.accent, backgroundColor: colors.accentDim }]}
          onPress={add}
        >
          <Plus size={16} color={colors.accent} />
          <Text style={[styles.addBtnText, { color: colors.accent }]}>Add Item</Text>
        </TouchableOpacity>
      )}

      {items.length === 0 && (
        <Text style={[styles.emptyText, { color: colors.text3 }]}>
          No items added yet. Tap "Add Item" to start.
        </Text>
      )}

      {/* Nothing was ever issued: the Add button would only open an empty list. */}
      {editable && availableItems?.length === 0 && (
        <Text style={[styles.emptyText, { color: colors.text3 }]}>
          Nothing has been issued to you on an assignment form yet, so there is
          nothing to confirm as installed.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  itemCard: {
    borderRadius: radius.md, borderWidth: 1,
    padding: spacing.md, marginBottom: 12,
  },
  itemHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10,
  },
  itemNum: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  itemNumText: { fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderWidth: 1, borderStyle: 'dashed',
    borderRadius: radius.md, padding: 14, marginTop: 4,
  },
  addBtnText: { fontSize: 14, fontWeight: '600' },
  emptyText: { textAlign: 'center', fontSize: 13, padding: 20 },
  readOnlyField: { marginBottom: spacing.md },
  readOnlyLabel: { fontSize: 12, fontWeight: '500', marginBottom: 2 },
  readOnlyEmpty: { fontSize: 14, paddingVertical: 8 },
});
