import React, { ReactNode } from 'react';
import {
  View, Text, TouchableOpacity, TextInput, ActivityIndicator,
  StyleSheet, ViewStyle, TextStyle, Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { useTheme } from '../theme';
import { spacing, radius, typography } from '../theme';

// ── Card ──────────────────────────────────────────────────────────────────
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme();
  return (
    <View style={[{
      backgroundColor: colors.bg2, borderRadius: radius.lg,
      borderWidth: 1, borderColor: colors.border,
      padding: spacing.lg, marginBottom: spacing.md,
    }, style]}>
      {children}
    </View>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────
type BadgeVariant = 'green' | 'yellow' | 'red' | 'blue' | 'purple' | 'gray';

export function Badge({ label, variant = 'gray' }: { label: string; variant?: BadgeVariant }) {
  const { colors } = useTheme();
  const variantStyles: Record<BadgeVariant, { bg: string; text: string }> = {
    green: { bg: colors.greenDim, text: colors.green },
    yellow: { bg: colors.yellowDim, text: colors.yellow },
    red: { bg: colors.redDim, text: colors.red },
    blue: { bg: colors.accentDim, text: colors.accent },
    purple: { bg: colors.purpleDim, text: colors.purple },
    gray: { bg: 'rgba(128,128,128,0.12)', text: colors.text3 },
  };
  const vs = variantStyles[variant];
  return (
    <View style={{ backgroundColor: vs.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, alignSelf: 'flex-start' }}>
      <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: vs.text }}>{label.toUpperCase()}</Text>
    </View>
  );
}

export function statusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    pending: 'yellow', approved: 'green', rejected: 'red', cancelled: 'gray',
    active: 'green', returned: 'gray', transferred: 'blue',
    new: 'green', good: 'blue', fair: 'yellow', poor: 'red',
    admin: 'purple', manager: 'yellow', worker: 'green',
  };
  return <Badge label={status} variant={map[status] || 'gray'} />;
}

// ── Button ────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'ghost' | 'danger' | 'success' | 'warning';

export function Button({
  label, onPress, variant = 'primary', disabled = false, loading = false,
  size = 'md', icon,
}: {
  label: string; onPress: () => void; variant?: BtnVariant;
  disabled?: boolean; loading?: boolean; size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
}) {
  const { colors } = useTheme();
  const variantStyle: Record<BtnVariant, { bg: string; text: string; border?: string }> = {
    primary: { bg: colors.accent, text: '#fff' },
    ghost: { bg: 'transparent', text: colors.text2, border: colors.border },
    danger: { bg: colors.redDim, text: colors.red, border: 'rgba(239,68,68,0.2)' },
    success: { bg: colors.greenDim, text: colors.green, border: 'rgba(34,197,94,0.2)' },
    warning: { bg: colors.yellowDim, text: colors.yellow, border: 'rgba(245,158,11,0.2)' },
  };
  const sizeStyle = { sm: { px: 10, py: 6, fs: 12 }, md: { px: 16, py: 10, fs: 14 }, lg: { px: 20, py: 13, fs: 15 } }[size];
  const vs = variantStyle[variant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[{
        backgroundColor: vs.bg, paddingHorizontal: sizeStyle.px, paddingVertical: sizeStyle.py,
        borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
      },
      vs.border ? { borderWidth: 1, borderColor: vs.border } : {},
      (disabled || loading) && { opacity: 0.4 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={vs.text} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon}
          <Text style={{ color: vs.text, fontSize: sizeStyle.fs, fontWeight: '600' }}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────
export function Input({
  label, value, onChangeText, placeholder, secureTextEntry, keyboardType,
  multiline, numberOfLines, required, editable = true, style,
}: {
  label?: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; secureTextEntry?: boolean; keyboardType?: any;
  multiline?: boolean; numberOfLines?: number; required?: boolean;
  /** A locked document still shows its figures, it just cannot be typed into. */
  editable?: boolean; style?: TextStyle;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && (
        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.text2, marginBottom: 6 }}>
          {label}{required && <Text style={{ color: colors.red }}> *</Text>}
        </Text>
      )}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.text3}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={numberOfLines}
        editable={editable}
        style={[{
          backgroundColor: editable ? colors.bg3 : colors.bg4, borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md, paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2, color: editable ? colors.text : colors.text2,
          fontSize: 14,
          minHeight: 42, justifyContent: 'center',
          ...(multiline ? { height: 80, textAlignVertical: 'top' as const } : {}),
        }, style]}
      />
    </View>
  );
}

// ── Select ────────────────────────────────────────────────────────────────
export function Select({
  label, value, options, onChange, placeholder, disabled = false,
}: {
  label?: string; value: string;
  options: { label: string; value: string }[];
  onChange: (v: string) => void; placeholder?: string;
  /** Matches Input's `editable`: shows the choice, refuses to reopen the sheet. */
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = React.useState(false);
  const selected = options.find(o => o.value === value);

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && (
        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.text2, marginBottom: 6 }}>{label}</Text>
      )}
      <TouchableOpacity
        style={{
          backgroundColor: disabled ? colors.bg4 : colors.bg3, borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md, paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2, minHeight: 42, justifyContent: 'center',
        }}
        onPress={() => setOpen(true)}
        disabled={disabled}
      >
        <Text style={{ color: selected ? (disabled ? colors.text2 : colors.text) : colors.text3, fontSize: 14 }}>
          {selected?.label || placeholder || 'Select…'}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.bg2, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, maxHeight: '70%' }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text, padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              {label || 'Select'}
            </Text>
            <ScrollView>
              {placeholder && (
                <TouchableOpacity
                  style={{ padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}
                  onPress={() => { onChange(''); setOpen(false); }}
                >
                  <Text style={{ color: colors.text3 }}>{placeholder}</Text>
                </TouchableOpacity>
              )}
              {options.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    { padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
                    opt.value === value && { backgroundColor: colors.accentDim },
                  ]}
                  onPress={() => { onChange(opt.value); setOpen(false); }}
                >
                  <Text style={{ color: opt.value === value ? colors.accent : colors.text }}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={{ padding: spacing.lg, alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border }}
              onPress={() => setOpen(false)}
            >
              <Text style={{ color: colors.text2, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Date Picker ───────────────────────────────────────────────────────────
/**
 * The API takes and returns dates as 'YYYY-MM-DD' (some endpoints send a full
 * ISO timestamp), and that is what callers keep in state — this only changes
 * how one is chosen.
 *
 * Both conversions go through the local calendar on purpose. `new Date('2026-08-25')`
 * parses as UTC midnight, which is the day before in any negative offset, and
 * `toISOString()` shifts back the other way; a date picked in Riyadh would
 * save as the day before. Building from the parts avoids the round trip.
 */
const dateFromIso = (value?: string) => {
  const [y, m, d] = String(value || '').slice(0, 10).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date();
};

const isoFromDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function DatePicker({
  label, value, onChange, placeholder = 'Select a date', editable = true, required,
}: {
  label?: string;
  /** 'YYYY-MM-DD', or '' when nothing has been chosen. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Matches Input's `editable`: shows the date, refuses to open the picker. */
  editable?: boolean;
  required?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const [open, setOpen] = React.useState(false);
  // iOS spins through dates under the finger, so it edits a draft that only
  // reaches the caller on Done. Android's dialog commits once and needs none.
  const [draft, setDraft] = React.useState(() => dateFromIso(value));

  const show = () => { setDraft(dateFromIso(value)); setOpen(true); };

  const onAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
    setOpen(false);
    if (event.type === 'set' && selected) onChange(isoFromDate(selected));
  };

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && (
        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.text2, marginBottom: 6 }}>
          {label}{required && <Text style={{ color: colors.red }}> *</Text>}
        </Text>
      )}

      <TouchableOpacity
        style={{
          backgroundColor: editable ? colors.bg3 : colors.bg4, borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md, paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2, minHeight: 42, justifyContent: 'center',
        }}
        onPress={show}
        disabled={!editable}
      >
        <Text style={{ color: value ? (editable ? colors.text : colors.text2) : colors.text3, fontSize: 14 }}>
          {value ? format(dateFromIso(value), 'd MMM yyyy') : placeholder}
        </Text>
      </TouchableOpacity>

      {/* Android puts up its own dialog, so the component is mounted bare and
          unmounted the moment it reports back. */}
      {open && Platform.OS === 'android' && (
        <DateTimePicker
          value={dateFromIso(value)}
          mode="date"
          display="default"
          onChange={onAndroidChange}
        />
      )}

      {/* iOS has no dialog of its own — it renders inline, so it gets the same
          bottom sheet every other choice in the app uses. */}
      {Platform.OS === 'ios' && open && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.bg2, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32 }}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border,
              }}>
                <TouchableOpacity onPress={() => setOpen(false)}>
                  <Text style={{ color: colors.text2, fontSize: 15 }}>Cancel</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                  {label || 'Select Date'}
                </Text>
                <TouchableOpacity onPress={() => { onChange(isoFromDate(draft)); setOpen(false); }}>
                  <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '600' }}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                themeVariant={isDark ? 'dark' : 'light'}
                onChange={(_e, selected) => selected && setDraft(selected)}
                style={{ alignSelf: 'stretch' }}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

// ── Header Button ─────────────────────────────────────────────────────────
/** An icon action for a stack header, set through `navigation.setOptions`. */
export function HeaderButton({
  Icon, onPress, color, disabled, accessibilityLabel,
}: {
  Icon: any; onPress: () => void; color?: string;
  disabled?: boolean; accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={{ paddingLeft: 16, opacity: disabled ? 0.4 : 1 }}
    >
      <Icon size={20} color={color || colors.accent} />
    </TouchableOpacity>
  );
}

// ── Bottom Sheet ──────────────────────────────────────────────────────────
export function BottomSheet({
  visible, onClose, title, children, footer,
}: {
  visible: boolean; onClose: () => void; title: string;
  children: ReactNode; footer?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ backgroundColor: colors.bg2, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '85%' }}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginTop: 10, marginBottom: 4 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>{title}</Text>
              <TouchableOpacity onPress={onClose}>
                <Text style={{ color: colors.text2, fontSize: 22, lineHeight: 26 }}>×</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer && (
              <View style={{ flexDirection: 'row', gap: 10, padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border }}>
                {footer}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────
export function StatCard({ label, value, color, bg }: {
  label: string; value: string | number; color?: string; bg?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={{
      flex: 1, borderRadius: radius.md, padding: spacing.md,
      borderWidth: 1, borderColor: colors.border, minWidth: 80,
      backgroundColor: bg || colors.bg3,
    }}>
      <Text style={{ fontSize: 22, fontWeight: '700', lineHeight: 26, color: color || colors.text }}>{value}</Text>
      <Text style={{ fontSize: 11, color: colors.text2, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
    </View>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────
export function EmptyState({ message, sub }: { message: string; sub?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 48 }}>
      <Text style={{ fontSize: 40, marginBottom: 12 }}>📦</Text>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text2 }}>{message}</Text>
      {sub && <Text style={{ fontSize: 12, color: colors.text3, marginTop: 6, textAlign: 'center' }}>{sub}</Text>}
    </View>
  );
}

// ── Loading ───────────────────────────────────────────────────────────────
export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 48 }}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}