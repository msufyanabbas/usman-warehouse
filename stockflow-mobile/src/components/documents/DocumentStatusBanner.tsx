import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react-native';
import { useTheme, radius } from '../../theme';

interface Props {
  status: string;
  rejectionReason?: string;
  approvedBy?: string;
}

interface BannerConfig {
  color: string;
  icon: React.ReactNode;
  text: string;
}

export default function DocumentStatusBanner({ status, rejectionReason, approvedBy }: Props) {
  const { colors } = useTheme();

  if (status === 'draft') return null;

  // Typed as a lookup so an unknown status falls through to the neutral banner
  // instead of failing to index a fixed-key literal.
  const configs: Record<string, BannerConfig> = {
    pending_approval: {
      color: colors.yellow,
      icon: <Clock size={16} color={colors.yellow} />,
      text: 'Pending manager approval',
    },
    approved: {
      color: colors.green,
      icon: <CheckCircle size={16} color={colors.green} />,
      text: `Approved${approvedBy ? ` by ${approvedBy}` : ''}`,
    },
    rejected: {
      color: colors.red,
      icon: <XCircle size={16} color={colors.red} />,
      text: `Rejected${rejectionReason ? `: "${rejectionReason}"` : ''}`,
    },
    completed: {
      color: colors.green,
      icon: <CheckCircle size={16} color={colors.green} />,
      text: 'Completed',
    },
    // There is no `blue` in the palette; the Badge component maps its blue
    // variant onto the accent, so `issued` follows suit.
    issued: {
      color: colors.accent,
      icon: <CheckCircle size={16} color={colors.accent} />,
      text: 'Issued',
    },
  };

  const config = configs[status] ?? {
    color: colors.text3,
    icon: <AlertCircle size={16} color={colors.text3} />,
    text: status,
  };

  return (
    <View style={[styles.banner, { backgroundColor: config.color + '20' }]}>
      {config.icon}
      <Text style={[styles.text, { color: config.color }]}>{config.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, marginBottom: 12 },
  text: { fontSize: 13, fontWeight: '600', flex: 1 },
});
