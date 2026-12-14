import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Sun, Moon, Monitor } from 'lucide-react-native';
import { useTheme, ThemeMode } from '../theme';

export default function ThemeToggle() {
  const { mode, setMode, colors } = useTheme();

  const options: { value: ThemeMode; Icon: any }[] = [
    { value: 'light', Icon: Sun },
    { value: 'system', Icon: Monitor },
    { value: 'dark', Icon: Moon },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg3, borderColor: colors.border }]}>
      {options.map(({ value, Icon }) => (
        <TouchableOpacity
          key={value}
          onPress={() => setMode(value)}
          style={[
            styles.btn,
            mode === value && { backgroundColor: colors.bg2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 2 },
          ]}
        >
          <Icon
            size={14}
            color={mode === value ? colors.accent : colors.text3}
            strokeWidth={mode === value ? 2.5 : 1.8}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 99,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  btn: {
    width: 28, height: 28,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
});