import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal, ScrollView, StyleSheet,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';
import { WorkerItem } from '../../hooks/useWorkerItems';

interface Props {
  label?: string;
  /** The item code already on the line — shown when nothing is being searched. */
  value: string;
  availableItems: WorkerItem[];
  onSelect: (item: WorkerItem) => void;
  editable?: boolean;
  placeholder?: string;
  /** Shown in place of the list when the person has nothing to pick from. */
  emptyMessage?: string;
}

/**
 * A searchable item picker.
 *
 * The list is opened in a Modal rather than dropped inline under the field:
 * a line item lives inside a rounded, bordered card nested in a ScrollView, and
 * Android clips absolutely-positioned children of such a view whatever zIndex
 * or elevation they carry — the suggestions would be cut off mid-list on the
 * handsets this app mostly runs on. The Modal also matches the Select control
 * used everywhere else in the app.
 */
export default function ItemPicker({
  label, value, availableItems, onSelect, editable = true,
  placeholder = 'Search items…', emptyMessage,
}: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return availableItems;
    return availableItems.filter(i =>
      i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q),
    );
  }, [availableItems, search]);

  const selected = availableItems.find(i => i.sku === value);

  const close = () => { setOpen(false); setSearch(''); };

  const pick = (item: WorkerItem) => { onSelect(item); close(); };

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && (
        <Text style={[styles.label, { color: colors.text2 }]}>{label}</Text>
      )}

      <TouchableOpacity
        style={[styles.field, {
          backgroundColor: editable ? colors.bg3 : colors.bg4,
          borderColor: colors.border,
        }]}
        onPress={() => setOpen(true)}
        disabled={!editable}
      >
        <Text
          style={{
            fontSize: 14,
            color: value ? (editable ? colors.text : colors.text2) : colors.text3,
          }}
          numberOfLines={1}
        >
          {value
            ? (selected ? `${selected.sku} — ${selected.name}` : value)
            : placeholder}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.bg2 }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {label || 'Select Item'}
              </Text>
              <TouchableOpacity onPress={close} hitSlop={8}>
                <X size={20} color={colors.text3} />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchWrap, {
              backgroundColor: colors.bg3, borderColor: colors.border,
            }]}>
              <Search size={16} color={colors.text3} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search by name or code…"
                placeholderTextColor={colors.text3}
                autoCorrect={false}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>

            {filtered.length === 0 ? (
              <Text style={[styles.empty, { color: colors.text3 }]}>
                {availableItems.length === 0
                  ? (emptyMessage || 'Nothing is available to you on an issued assignment form.')
                  : 'No item matches that search.'}
              </Text>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                {filtered.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.option,
                      { borderBottomColor: colors.border },
                      item.sku === value && { backgroundColor: colors.accentDim },
                    ]}
                    onPress={() => pick(item)}
                  >
                    <Text style={[styles.optionName, {
                      color: item.sku === value ? colors.accent : colors.text,
                    }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.optionMeta, { color: colors.text3 }]}>
                      {item.sku} · {item.availableQty} {item.unit || 'pcs'} available
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '500', marginBottom: 6 },
  field: {
    borderWidth: 1, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2,
    minHeight: 42, justifyContent: 'center',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingBottom: 32, maxHeight: '75%',
  },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.lg, borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 15, fontWeight: '600' },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    margin: spacing.md, paddingHorizontal: spacing.md,
    borderWidth: 1, borderRadius: radius.md, minHeight: 42,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: spacing.sm },
  option: { padding: spacing.lg, borderBottomWidth: 1 },
  optionName: { fontSize: 14, fontWeight: '600' },
  optionMeta: { fontSize: 11, marginTop: 2 },
  empty: { textAlign: 'center', fontSize: 13, padding: 24 },
});
