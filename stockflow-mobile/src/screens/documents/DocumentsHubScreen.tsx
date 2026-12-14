import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import {
  FileText, ClipboardList, ArrowLeftRight, RotateCcw, ChevronRight,
} from 'lucide-react-native';
import { usePendingRtn } from '../../hooks/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';

interface DocType {
  route: string;
  label: string;
  sub: string;
  Icon: any;
  tint: string;
  managerOnly: boolean;
}

export default function DocumentsHubScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'manager';
  const { data: pendingRtn = [] } = usePendingRtn(isManager);

  const DOC_TYPES: DocType[] = [
    {
      route: 'GrnList',
      label: 'Goods Receipt',
      sub: 'Record stock arriving from a supplier',
      Icon: FileText,
      tint: colors.accent,
      managerOnly: true,
    },
    {
      route: 'AsnList',
      label: 'Assignment Forms',
      sub: 'Issue stock out to a worker',
      Icon: ClipboardList,
      tint: colors.purple,
      managerOnly: true,
    },
    {
      route: 'TrfList',
      label: 'Transfer Forms',
      sub: 'Move stock between sites or stores',
      Icon: ArrowLeftRight,
      tint: colors.yellow,
      managerOnly: true,
    },
    {
      // Workers raise their own returns, so this one is for everyone.
      route: 'RtnList',
      label: 'Return Documents',
      sub: 'Hand stock back to the warehouse',
      Icon: RotateCcw,
      tint: colors.green,
      managerOnly: false,
    },
  ];

  const visible = DOC_TYPES.filter(d => !d.managerOnly || isManager);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.intro, { color: colors.text3 }]}>
        Formal warehouse paperwork. Each document records who moved what, and
        updates inventory when it is finalised.
      </Text>

      {visible.map(d => {
        const badge = d.route === 'RtnList' ? (pendingRtn as any[]).length : 0;
        return (
          <TouchableOpacity
            key={d.route}
            style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}
            onPress={() => navigation.navigate(d.route)}
            activeOpacity={0.7}
          >
            <View style={[styles.iconWrap, { backgroundColor: d.tint + '20' }]}>
              <d.Icon size={22} color={d.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.text }]}>{d.label}</Text>
                {badge > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.yellow }]}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.sub, { color: colors.text2 }]}>{d.sub}</Text>
            </View>
            <ChevronRight size={18} color={colors.text3} />
          </TouchableOpacity>
        );
      })}

      {!isManager && (
        <Text style={[styles.note, { color: colors.text3 }]}>
          Receipts, assignments and transfers are raised by managers.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: 32 },
  intro: { fontSize: 12, lineHeight: 18, marginBottom: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    padding: spacing.md, borderRadius: radius.lg, borderWidth: 1,
    marginBottom: 10,
  },
  iconWrap: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 12, marginTop: 2 },
  badge: {
    minWidth: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  note: { fontSize: 12, textAlign: 'center', marginTop: 12 },
});
