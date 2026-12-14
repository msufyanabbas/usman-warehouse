import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, spacing } from '../../theme';

interface Props {
  signatures: string[];
}

export default function SignatureFooter({ signatures }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { borderTopColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text3 }]}>SIGNATURES</Text>
      <View style={styles.row}>
        {signatures.map((sig, i) => (
          <View key={i} style={styles.sigBlock}>
            <View style={[styles.line, { borderTopColor: colors.text }]} />
            <Text style={[styles.sigLabel, { color: colors.text2 }]}>{sig}</Text>
            <Text style={[styles.sigSub, { color: colors.text3 }]}>Signature &amp; Date</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderTopWidth: 1, paddingTop: spacing.md, marginTop: 8 },
  title: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 16 },
  sigBlock: { flex: 1 },
  line: { borderTopWidth: 1, marginBottom: 8 },
  sigLabel: { fontSize: 12, fontWeight: '600' },
  sigSub: { fontSize: 11, fontStyle: 'italic', marginTop: 2 },
});
