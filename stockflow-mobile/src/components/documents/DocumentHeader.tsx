import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, spacing, radius } from '../../theme';

interface DocumentHeaderProps {
  docNo: string;
  docNoLabel: string;   // e.g. "GRN NO." / "ASSIGNMENT NO."
  title: string;        // e.g. "STOCK RECEIVING"
  /** Kept on the contract for call sites; the banner renders the colour/label. */
  status: string;
  statusColor: string;
  statusLabel: string;
  isNew?: boolean;
}

export default function DocumentHeader({
  docNo, docNoLabel, title, statusColor, statusLabel, isNew,
}: DocumentHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
      {/* Title bar */}
      <View style={styles.titleBar}>
        <Text style={styles.titleText}>{title}</Text>
      </View>
      {/* Accent strip */}
      <View style={styles.accentStrip}>
        <View style={styles.accentLeft} />
        <View style={styles.accentRight} />
      </View>
      {/* Doc number */}
      <View style={styles.docNoRow}>
        <Text style={[styles.docNoLabel, { color: colors.text3 }]}>{docNoLabel}</Text>
        <Text style={[styles.docNo, { color: isNew ? colors.text3 : colors.red }]}>
          {isNew ? 'Auto-generated' : docNo}
        </Text>
      </View>
      {/* Status */}
      <View style={[styles.statusRow, { borderTopColor: colors.border }]}>
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>
    </View>
  );
}

// The title bar and accent strip are brand constants, not theme tokens — they
// read the same in dark and light so the document looks like its printed
// counterpart either way.
const BRAND_NAVY = '#1a1a3e';
const BRAND_PURPLE = '#6B2FD9';
const BRAND_CYAN = '#00C2FF';

const styles = StyleSheet.create({
  container: { borderRadius: radius.lg, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  titleBar: { padding: 14, alignItems: 'center', backgroundColor: BRAND_NAVY },
  titleText: { color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 1.5 },
  accentStrip: { flexDirection: 'row', height: 4 },
  accentLeft: { flex: 1, backgroundColor: BRAND_PURPLE },
  accentRight: { flex: 1, backgroundColor: BRAND_CYAN },
  docNoRow: { padding: spacing.md, paddingBottom: 8 },
  docNoLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  docNo: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  statusRow: { paddingHorizontal: spacing.md, paddingVertical: 10, borderTopWidth: 1 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 12, fontWeight: '700' },
});
