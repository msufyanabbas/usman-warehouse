import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme, spacing } from '../../theme';

export interface ActionButton {
  label: string;
  onPress: () => void;
  variant: 'primary' | 'success' | 'danger' | 'ghost';
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
}

interface Props {
  buttons: ActionButton[];
}

export default function DocumentActions({ buttons }: Props) {
  const { colors } = useTheme();

  const getStyle = (variant: string) => ({
    primary: { bg: colors.accent, text: '#fff', border: colors.accent },
    success: { bg: colors.greenDim, text: colors.green, border: colors.green },
    danger: { bg: colors.redDim, text: colors.red, border: colors.red },
    ghost: { bg: colors.bg3, text: colors.text2, border: colors.border },
  }[variant] || { bg: colors.bg3, text: colors.text2, border: colors.border });

  return (
    <View style={[styles.footer, { backgroundColor: colors.bg2, borderTopColor: colors.border }]}>
      {buttons.map((btn, i) => {
        const s = getStyle(btn.variant);
        return (
          <TouchableOpacity
            key={i}
            style={[
              styles.btn,
              { backgroundColor: s.bg, borderColor: s.border },
              (btn.disabled || btn.loading) && styles.disabled,
            ]}
            onPress={btn.onPress}
            disabled={btn.disabled || btn.loading}
          >
            {btn.loading ? <ActivityIndicator size="small" color={s.text} /> : btn.icon}
            <Text style={[styles.btnText, { color: s.text }]}>{btn.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10, padding: spacing.md, borderTopWidth: 1, flexWrap: 'wrap' },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, borderWidth: 1, minWidth: 100 },
  btnText: { fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
