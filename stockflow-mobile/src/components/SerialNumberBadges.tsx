import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../theme';

interface Props {
  /** Stored comma-separated on every document; an array is accepted too. */
  value: string | string[] | undefined;
  /** Beyond this the rest collapse into a "+N more" chip. */
  maxShow?: number;
}

/**
 * Serial numbers as individual chips rather than one comma-run, matching the
 * web forms. A line covering several units carries one serial per unit, and a
 * long run of them is unreadable as plain text — worse on a phone, where it
 * wraps mid-serial.
 */
export default function SerialNumberBadges({ value, maxShow = 10 }: Props) {
  const { colors } = useTheme();

  if (!value) return null;

  const serials = (Array.isArray(value) ? value : String(value).split(','))
    .map(s => String(s).trim())
    .filter(Boolean);

  if (serials.length === 0) return null;

  const shown = serials.slice(0, maxShow);
  const remaining = serials.length - shown.length;

  return (
    <View style={styles.container}>
      {shown.map((serial, i) => (
        <View
          key={`${serial}-${i}`}
          style={[styles.badge, {
            backgroundColor: colors.accentDim,
            borderColor: colors.accent + '40',
          }]}
        >
          <Text style={[styles.text, { color: colors.accent }]}>{serial}</Text>
        </View>
      ))}
      {remaining > 0 && (
        <View style={[styles.badge, { backgroundColor: colors.bg3, borderColor: colors.border }]}>
          <Text style={[styles.text, { color: colors.text3 }]}>+{remaining} more</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  badge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, borderWidth: 1,
  },
  text: {
    fontSize: 11, fontWeight: '600',
    // 'monospace' is an Android family name; iOS needs a real face.
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
});
