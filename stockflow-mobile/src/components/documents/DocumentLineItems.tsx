import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';
import { Input, Select } from '../UI';
import ItemPicker from './ItemPicker';
import ProductAutocomplete, { CatalogProduct } from './ProductAutocomplete';
import SerialNumberBadges from '../SerialNumberBadges';
import { WorkerItem } from '../../hooks/useWorkerItems';

export interface LineItem {
  itemId?: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  [key: string]: any; // flexible for different qty fields per doc type
}

export interface ColumnDef {
  key: string;
  label: string;
  /**
   * `serial` is a text column that reads back as one chip per serial once the
   * line can no longer be edited — a run of comma-separated serials is
   * unreadable on a phone.
   */
  type: 'text' | 'number' | 'select' | 'serial';
  options?: string[];
  placeholder?: string;
  editable?: boolean;
  width?: number; // flex weight
  /**
   * Per-row complaint about the current value, shown under the field. The
   * document decides what counts as wrong — RTN uses it to flag a line handing
   * back more than went out, ASN to flag a serial still out with another worker
   * — and is also responsible for refusing to submit while it stands; this only
   * draws it.
   */
  warn?: (row: LineItem) => string | undefined;
}

interface DocumentLineItemsProps {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  columns: ColumnDef[];    // define which columns to show
  newItem: () => LineItem; // factory for new empty row
  editable?: boolean;
  totalKey?: string;       // which field to sum for total
  totalLabel?: string;     // e.g. "TOTAL QUANTITY RECEIVED"
  /**
   * When supplied, Item Code becomes a searchable picker rather than a
   * free-text box, and the line carries the `itemId` the server needs to move
   * real inventory. What the list holds is the caller's decision — a manager is
   * given the whole warehouse, a worker only what was issued to them — so the
   * role rule lives in `useWorkerItems`, not here. GRN leaves this off: it is
   * the document that brings stock into existence, so its codes cannot be
   * picked from stock yet.
   */
  availableItems?: WorkerItem[];
  /**
   * Picking an item fills in code, description and unit. A document that also
   * has a stock column to mirror (TRF's Stock Qty, ASN's Stock Avail.) takes
   * this over and writes the whole line itself.
   */
  onItemSelect?: (item: WorkerItem, index: number) => void;
  /** Explains an empty picker in the document's own terms. */
  noItemsMessage?: string;
  /**
   * Search the product catalogue behind the item code instead of offering
   * stock. GRN uses this: it has no stock to pick from, but the catalogue can
   * still spare the typing — and the code stays free text, because a delivery
   * can carry something the catalogue has never seen.
   */
  catalogSearch?: boolean;
  /** Picking a catalogue product; fills code, description and unit by default. */
  onProductSelect?: (product: CatalogProduct, index: number) => void;
}

export default function DocumentLineItems({
  items, onChange, columns, newItem, editable = true, totalKey, totalLabel,
  availableItems, onItemSelect, noItemsMessage, catalogSearch, onProductSelect,
}: DocumentLineItemsProps) {
  const { colors } = useTheme();

  const update = (index: number, key: string, value: any) => {
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  };

  // Picking fills the descriptive fields in one go; they stay editable
  // afterwards so a line can still be annotated. `itemId` is left undefined
  // rather than '' when the option has no inventory row behind it, because the
  // DTOs validate it with @IsUUID() and would reject a blank string.
  const pickItem = (index: number, picked: WorkerItem) => {
    if (onItemSelect) { onItemSelect(picked, index); return; }
    onChange(items.map((item, i) => (i === index ? {
      ...item,
      itemId: picked.itemId || undefined,
      itemCode: picked.sku,
      itemDescription: picked.name,
      unit: picked.unit,
    } : item)));
  };

  const pickProduct = (index: number, product: CatalogProduct) => {
    if (onProductSelect) { onProductSelect(product, index); return; }
    onChange(items.map((item, i) => (i === index ? {
      ...item,
      itemCode: product.sku,
      itemDescription: product.name,
      unit: product.unit || item.unit,
    } : item)));
  };

  const remove = (index: number) => {
    Alert.alert('Remove Item', 'Remove this line item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => onChange(items.filter((_, i) => i !== index)),
      },
    ]);
  };

  // A column can be locked on its own (a computed stock figure) or by the whole
  // document being locked.
  const canEdit = (col: ColumnDef) => editable && col.editable !== false;

  const total = totalKey
    ? items.reduce((s, i) => s + (Number(i[totalKey]) || 0), 0)
    : 0;

  return (
    <View>
      {items.map((item, idx) => (
        <View
          key={idx}
          style={[styles.itemCard, { backgroundColor: colors.bg3, borderColor: colors.border }]}
        >
          {/* Item number + delete */}
          <View style={styles.itemHeader}>
            <View style={[styles.itemNum, { backgroundColor: colors.accentDim }]}>
              <Text style={[styles.itemNumText, { color: colors.accent }]}>{idx + 1}</Text>
            </View>
            {editable && (
              <TouchableOpacity onPress={() => remove(idx)}>
                <Trash2 size={16} color={colors.red} />
              </TouchableOpacity>
            )}
          </View>

          {/* Item code + description always shown */}
          {availableItems ? (
            <ItemPicker
              label="Item Code"
              value={item.itemCode}
              availableItems={availableItems}
              onSelect={picked => pickItem(idx, picked)}
              editable={editable}
              emptyMessage={noItemsMessage}
            />
          ) : catalogSearch ? (
            <ProductAutocomplete
              label="Item Code"
              value={item.itemCode}
              onChangeText={v => update(idx, 'itemCode', v)}
              onSelect={product => pickProduct(idx, product)}
              editable={editable}
            />
          ) : (
            <Input
              label="Item Code"
              value={item.itemCode}
              onChangeText={v => update(idx, 'itemCode', v)}
              placeholder="SKU / Item code"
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

          {/* Unit + numeric columns share a row */}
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
            {columns.filter(c => c.type === 'number').map(col => {
              const warning = col.warn?.(item);
              return (
                <View key={col.key} style={{ flex: col.width || 1 }}>
                  <Input
                    label={col.label}
                    value={String(item[col.key] ?? '')}
                    onChangeText={v => update(idx, col.key, parseFloat(v) || 0)}
                    keyboardType="numeric"
                    placeholder="0"
                    editable={canEdit(col)}
                    style={warning ? { borderColor: colors.red } : undefined}
                  />
                  {!!warning && (
                    <Text style={[styles.warnText, { color: colors.red }]}>{warning}</Text>
                  )}
                </View>
              );
            })}
          </View>

          {/* Text and serial columns */}
          {columns.filter(c => c.type === 'text' || c.type === 'serial').map(col => {
            if (col.type === 'serial' && !canEdit(col)) {
              return (
                <View key={col.key} style={styles.readOnlyField}>
                  <Text style={[styles.readOnlyLabel, { color: colors.text2 }]}>{col.label}</Text>
                  {item[col.key]
                    ? <SerialNumberBadges value={item[col.key]} />
                    : <Text style={[styles.readOnlyEmpty, { color: colors.text3 }]}>—</Text>}
                </View>
              );
            }
            const warning = col.warn?.(item);
            return (
              <View key={col.key}>
                <Input
                  label={col.label}
                  value={String(item[col.key] ?? '')}
                  onChangeText={v => update(idx, col.key, v)}
                  placeholder={col.placeholder || ''}
                  editable={canEdit(col)}
                  style={warning ? { borderColor: colors.red } : undefined}
                />
                {!!warning && (
                  <Text style={[styles.warnText, { color: colors.red }]}>{warning}</Text>
                )}
              </View>
            );
          })}

          {/* Select columns */}
          {columns.filter(c => c.type === 'select').map(col => (
            <Select
              key={col.key}
              label={col.label}
              value={String(item[col.key] ?? '')}
              onChange={v => update(idx, col.key, v)}
              options={(col.options || []).map(o => ({ label: o, value: o }))}
              disabled={!canEdit(col)}
            />
          ))}
        </View>
      ))}

      {/* Add button */}
      {editable && (
        <TouchableOpacity
          style={[styles.addBtn, { borderColor: colors.accent, backgroundColor: colors.accentDim }]}
          onPress={() => onChange([...items, newItem()])}
        >
          <Plus size={16} color={colors.accent} />
          <Text style={[styles.addBtnText, { color: colors.accent }]}>Add Item</Text>
        </TouchableOpacity>
      )}

      {/* Nothing to pick from: say so rather than leave an Add button that
          opens an empty list. */}
      {editable && availableItems?.length === 0 && (
        <Text style={[styles.emptyText, { color: colors.text3 }]}>
          {noItemsMessage || 'Nothing is available to you on an issued assignment form.'}
        </Text>
      )}

      {/* Total row */}
      {totalKey && totalLabel && (
        <View style={[styles.totalRow, { borderColor: colors.border, backgroundColor: colors.bg2 }]}>
          <Text style={[styles.totalLabel, { color: colors.text2 }]}>{totalLabel}</Text>
          <Text style={[styles.totalValue, { color: colors.accent }]}>{total}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  itemCard: { borderRadius: radius.md, borderWidth: 1, padding: spacing.md, marginBottom: 12 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  itemNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  itemNumText: { fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: 14, marginTop: 4 },
  addBtnText: { fontSize: 14, fontWeight: '600' },
  emptyText: { textAlign: 'center', fontSize: 12, paddingTop: 12 },
  // Pulled up into the gap the Input leaves below itself.
  warnText: { fontSize: 11, fontWeight: '500', marginTop: -10, marginBottom: 10 },
  readOnlyField: { marginBottom: spacing.md },
  readOnlyLabel: { fontSize: 12, fontWeight: '500', marginBottom: 2 },
  readOnlyEmpty: { fontSize: 14, paddingVertical: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, borderWidth: 1, marginTop: 8 },
  totalLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  totalValue: { fontSize: 22, fontWeight: '800' },
});
