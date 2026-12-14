import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal, ScrollView,
  ActivityIndicator, StyleSheet,
} from 'react-native';
import { Search, X, Plus } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';
import { useProductSearch } from '../../hooks/useApi';

/** A catalogue row as `/products/search` returns it. */
export interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  unit?: string;
  brand?: string;
  model?: string;
}

interface Props {
  label?: string;
  /** The item code already on the line. */
  value: string;
  /** A code typed rather than picked — a delivery can bring something new. */
  onChangeText: (code: string) => void;
  onSelect: (product: CatalogProduct) => void;
  editable?: boolean;
  placeholder?: string;
}

/** Holds off the query until typing pauses, so a search is one request. */
function useDebounced(value: string, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Item code with the product catalogue behind it.
 *
 * Unlike `ItemPicker`, which offers a fixed list of stock that already exists,
 * this searches the catalogue on the server as you type — and still lets the
 * code be typed freely, because a GRN is how goods enter the system and a
 * delivery can carry something the catalogue has never seen. Picking a product
 * only saves the typing; nothing is linked, and the code is what gets stored.
 */
export default function ProductAutocomplete({
  label, value, onChangeText, onSelect, editable = true,
  placeholder = 'SKU / Item code',
}: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const query = search.trim();
  const debounced = useDebounced(query);
  // Closing drops the query so a reopened picker does not flash stale results.
  const { data: results = [], isFetching } = useProductSearch(open ? debounced : '');

  const close = () => { setOpen(false); setSearch(''); };

  const pick = (product: CatalogProduct) => { onSelect(product); close(); };

  const keepTyped = () => { onChangeText(query); close(); };

  // Offering "use what I typed" on top of an exact SKU match would just be two
  // buttons doing the same thing.
  const exactMatch = (results as CatalogProduct[]).some(
    p => p.sku?.trim().toLowerCase() === query.toLowerCase(),
  );

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && <Text style={[styles.label, { color: colors.text2 }]}>{label}</Text>}

      <TouchableOpacity
        style={[styles.field, {
          backgroundColor: editable ? colors.bg3 : colors.bg4,
          borderColor: colors.border,
        }]}
        onPress={() => { setSearch(value); setOpen(true); }}
        disabled={!editable}
      >
        <Text
          style={{
            fontSize: 14,
            color: value ? (editable ? colors.text : colors.text2) : colors.text3,
          }}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.bg2 }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {label || 'Item Code'}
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
                placeholder="Search the catalogue, or type a new code…"
                placeholderTextColor={colors.text3}
                autoCorrect={false}
                autoCapitalize="characters"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => query && keepTyped()}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {isFetching && <ActivityIndicator size="small" color={colors.text3} />}
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              {/* A delivery can bring something the catalogue has never seen. */}
              {!!query && !exactMatch && (
                <TouchableOpacity
                  style={[styles.option, styles.newOption, { borderBottomColor: colors.border }]}
                  onPress={keepTyped}
                >
                  <Plus size={16} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optionName, { color: colors.accent }]}>
                      Use "{query}"
                    </Text>
                    <Text style={[styles.optionMeta, { color: colors.text3 }]}>
                      Not in the catalogue — record it as typed
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {(results as CatalogProduct[]).map(product => (
                <TouchableOpacity
                  key={product.id}
                  style={[styles.option, { borderBottomColor: colors.border }]}
                  onPress={() => pick(product)}
                >
                  <Text style={[styles.optionName, { color: colors.text }]}>
                    {product.name}
                  </Text>
                  <Text style={[styles.optionMeta, { color: colors.text3 }]}>
                    {[product.sku, product.brand, product.model].filter(Boolean).join(' · ')}
                  </Text>
                </TouchableOpacity>
              ))}

              {!query && (
                <Text style={[styles.hint, { color: colors.text3 }]}>
                  Type a name or code to search the product catalogue.
                </Text>
              )}
              {!!query && !isFetching && results.length === 0 && (
                <Text style={[styles.hint, { color: colors.text3 }]}>
                  Nothing in the catalogue matches — the code above is still fine
                  to use.
                </Text>
              )}
            </ScrollView>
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
  newOption: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionName: { fontSize: 14, fontWeight: '600' },
  optionMeta: { fontSize: 11, marginTop: 2 },
  hint: { textAlign: 'center', fontSize: 13, padding: 24 },
});
