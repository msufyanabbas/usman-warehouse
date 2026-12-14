import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { FileSpreadsheet, Upload, X } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as XLSX from 'xlsx';
import { useBulkImportInventory } from '../../hooks/useApi';
import { useTheme, spacing, radius } from '../../theme';

/** Matches the columns the bulk-import endpoint reads off each row. */
const COLUMNS = [
  'name', 'sku', 'schemeNo', 'projectName',
  'totalQuantity', 'condition', 'location',
];

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Reads a spreadsheet into inventory rows.
 *
 * Nothing is sent until the file has been read and counted, so a wrong file is
 * caught here rather than halfway through a server-side import.
 */
export default function BulkImportScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const bulkImport = useBulkImportInventory();

  const [rows, setRows] = useState<any[]>([]);
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);

  const pickFile = async () => {
    setReading(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [XLSX_MIME, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values'],
        // The picker hands back a content:// URI otherwise, which cannot be read
        // as a file; copying puts a real one in the cache.
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const encoded = await new File(asset.uri).base64();
      const book = XLSX.read(encoded, { type: 'base64' });
      const sheet = book.Sheets[book.SheetNames[0]];
      const parsed = XLSX.utils.sheet_to_json(sheet) as any[];

      if (!parsed.length) {
        Alert.alert('Empty File', 'The first sheet has no rows under its header.');
        return;
      }

      setRows(parsed);
      setFileName(asset.name || 'spreadsheet');
    } catch (e: any) {
      Alert.alert('Could Not Read File', e?.message || 'The file could not be parsed.');
    } finally {
      setReading(false);
    }
  };

  const clear = () => { setRows([]); setFileName(''); };

  const handleImport = () => {
    Alert.alert(
      'Import Items',
      `Add ${rows.length} item${rows.length === 1 ? '' : 's'} to inventory? This cannot be undone in bulk.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Import',
          onPress: async () => {
            try {
              // The hook wraps the array in `{ items }` itself.
              await bulkImport.mutateAsync(rows);
              navigation.goBack();
            } catch {
              // The mutation hook has already surfaced the message.
            }
          },
        },
      ],
    );
  };

  // Rows without a name or SKU have nothing for the server to key on; showing
  // the count here beats a validation error after the upload.
  const incomplete = rows.filter(r => !String(r.name ?? '').trim() || !String(r.sku ?? '').trim());

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Expected columns</Text>
        <Text style={[styles.body, { color: colors.text2 }]}>
          The first row of the sheet is the header. Column names are read exactly
          as written below; anything else is ignored.
        </Text>
        <View style={styles.colRow}>
          {COLUMNS.map(c => (
            <View key={c} style={[styles.colChip, { backgroundColor: colors.bg3, borderColor: colors.border }]}>
              <Text style={[styles.colChipText, { color: colors.text2 }]}>{c}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.text3 }]}>
          .xlsx or .csv. `name` and `sku` are required on every row.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.pickBtn, { borderColor: colors.accent, backgroundColor: colors.accentDim }]}
        onPress={pickFile}
        disabled={reading}
      >
        <FileSpreadsheet size={18} color={colors.accent} />
        <Text style={[styles.pickBtnText, { color: colors.accent }]}>
          {reading ? 'Reading…' : rows.length ? 'Choose a different file' : 'Choose Excel or CSV file'}
        </Text>
      </TouchableOpacity>

      {rows.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
          <View style={styles.previewHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {rows.length} row{rows.length === 1 ? '' : 's'} found
              </Text>
              <Text style={[styles.hint, { color: colors.text3 }]} numberOfLines={1}>{fileName}</Text>
            </View>
            <TouchableOpacity onPress={clear} hitSlop={8}>
              <X size={18} color={colors.text3} />
            </TouchableOpacity>
          </View>

          {rows.slice(0, 5).map((row, i) => (
            <View key={i} style={[styles.previewRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.previewName, { color: colors.text }]} numberOfLines={1}>
                {String(row.name ?? '—')}
              </Text>
              <Text style={[styles.previewSku, { color: colors.text3 }]} numberOfLines={1}>
                {String(row.sku ?? '—')} · {String(row.totalQuantity ?? 0)}
              </Text>
            </View>
          ))}
          {rows.length > 5 && (
            <Text style={[styles.hint, { color: colors.text3, marginTop: 8 }]}>
              …and {rows.length - 5} more
            </Text>
          )}

          {incomplete.length > 0 && (
            <View style={[styles.warn, { backgroundColor: colors.yellowDim }]}>
              <Text style={[styles.warnText, { color: colors.yellow }]}>
                {incomplete.length} row{incomplete.length === 1 ? ' is' : 's are'} missing a name or
                SKU. Fix the sheet and choose it again — the server will reject them.
              </Text>
            </View>
          )}
        </View>
      )}

      {rows.length > 0 && (
        <TouchableOpacity
          style={[
            styles.importBtn,
            { backgroundColor: colors.accent },
            (bulkImport.isPending || incomplete.length > 0) && { opacity: 0.5 },
          ]}
          onPress={handleImport}
          disabled={bulkImport.isPending || incomplete.length > 0}
        >
          <Upload size={16} color="#fff" />
          <Text style={styles.importBtnText}>
            {bulkImport.isPending ? 'Importing…' : `Import ${rows.length} Items`}
          </Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, marginBottom: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  body: { fontSize: 13, lineHeight: 19 },
  colRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  colChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1 },
  colChipText: { fontSize: 11, fontWeight: '600' },
  hint: { fontSize: 11, marginTop: 10, lineHeight: 16 },
  pickBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md,
    padding: 16, marginBottom: 16,
  },
  pickBtnText: { fontSize: 14, fontWeight: '600' },
  previewHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  previewRow: { paddingVertical: 8, borderBottomWidth: 1 },
  previewName: { fontSize: 13, fontWeight: '600' },
  previewSku: { fontSize: 11, marginTop: 2 },
  warn: { borderRadius: radius.md, padding: 12, marginTop: 12 },
  warnText: { fontSize: 12, lineHeight: 17 },
  importBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: radius.md, padding: 14,
  },
  importBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
