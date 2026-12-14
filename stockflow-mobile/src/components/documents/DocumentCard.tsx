import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme, spacing, radius } from '../../theme';

interface DocumentCardProps {
  docNo: string;           // e.g. GRN-2026-0001
  title?: string;          // e.g. supplier name or site id
  subtitle?: string;       // e.g. project name
  date?: string;           // formatted date string
  itemCount?: number;      // number of line items
  status: string;
  statusColors: Record<string, string>;
  statusLabels: Record<string, string>;
  onPress: () => void;
  rightInfo?: string;      // extra info top right (e.g. total qty)
}

export default function DocumentCard({
  docNo, title, subtitle, date, itemCount,
  status, statusColors, statusLabels, onPress, rightInfo,
}: DocumentCardProps) {
  const { colors } = useTheme();
  const statusColor = statusColors[status] || colors.text3;
  const statusLabel = statusLabels[status] || status;

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.docNo, { color: colors.accent }]}>{docNo}</Text>
          {title && <Text style={[styles.title, { color: colors.text }]}>{title}</Text>}
          {subtitle && <Text style={[styles.subtitle, { color: colors.text2 }]}>{subtitle}</Text>}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
          {rightInfo && <Text style={[styles.rightInfo, { color: colors.text3 }]}>{rightInfo}</Text>}
        </View>
      </View>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {itemCount !== undefined && (
          <Text style={[styles.footerText, { color: colors.text3 }]}>
            {itemCount} item{itemCount !== 1 ? 's' : ''}
          </Text>
        )}
        {date && <Text style={[styles.footerText, { color: colors.text3 }]}>{date}</Text>}
        <ChevronRight size={14} color={colors.text3} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: 10,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.md,
    paddingBottom: 10,
  },
  docNo: { fontSize: 12, fontWeight: '700', fontFamily: 'monospace', marginBottom: 4 },
  title: { fontSize: 15, fontWeight: '700' },
  subtitle: { fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  rightInfo: { fontSize: 11 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  footerText: { fontSize: 11 },
});
