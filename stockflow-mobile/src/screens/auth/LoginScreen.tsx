import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, TextInput,
} from 'react-native';
import { Warehouse, Eye, EyeOff, ArrowRight } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { useTheme, spacing, radius } from '../../theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const { colors } = useTheme();

  const handleLogin = async () => {
    if (!email || !password) { setError('Please fill in all fields'); return; }
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      if (!err.response) {
        setError('Cannot reach server. Check your network and backend URL.');
      } else {
        const msg = err.response?.data?.message;
        setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Invalid credentials');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Logo */}
        <View style={styles.logoWrap}>
          <View style={[styles.logoBox, { backgroundColor: colors.accent, shadowColor: colors.accent }]}>
            <Warehouse size={28} color="#fff" />
          </View>
          <Text style={[styles.logoTitle, { color: colors.text }]}>StockFlow</Text>
          <Text style={[styles.logoSub, { color: colors.text2 }]}>Warehouse Management</Text>
        </View>

        {/* Card */}
        <View style={[styles.card, { backgroundColor: colors.bg2, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Sign in</Text>
          <Text style={[styles.cardSub, { color: colors.text2 }]}>Enter your credentials to continue</Text>

          {/* Email */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.text2 }]}>Email address</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.bg3, borderColor: colors.border, color: colors.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="you@company.com"
              placeholderTextColor={colors.text3}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.text2 }]}>Password</Text>
            <View style={styles.pwRow}>
              <TextInput
                style={[styles.input, { flex: 1, paddingRight: 44, backgroundColor: colors.bg3, borderColor: colors.border, color: colors.text }]}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.text3}
                secureTextEntry={!showPw}
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPw(!showPw)}>
                {showPw
                  ? <EyeOff size={18} color={colors.text3} />
                  : <Eye size={18} color={colors.text3} />
                }
              </TouchableOpacity>
            </View>
          </View>

          {/* Error */}
          {error !== '' && (
            <View style={[styles.errorBox, { backgroundColor: colors.redDim, borderColor: 'rgba(239,68,68,0.2)' }]}>
              <Text style={[styles.errorText, { color: colors.red }]}>{error}</Text>
            </View>
          )}

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.accent }, loading && { opacity: 0.6 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.submitText}>{loading ? 'Signing in…' : 'Sign in'}</Text>
            {!loading && <ArrowRight size={18} color="#fff" />}
          </TouchableOpacity>
        </View>

        <Text style={[styles.hint, { color: colors.text3 }]}>Contact your administrator to get access</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  logoWrap: { alignItems: 'center', marginBottom: 36 },
  logoBox: {
    width: 72, height: 72, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
  },
  logoTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  logoSub: { fontSize: 13, marginTop: 4 },
  card: {
    borderRadius: 16, borderWidth: 1, padding: spacing.xxl,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  cardSub: { fontSize: 13, marginBottom: 24 },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: '500', marginBottom: 6 },
  input: {
    borderWidth: 1, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, minHeight: 44,
  },
  pwRow: { position: 'relative', flexDirection: 'row', alignItems: 'center' },
  eyeBtn: {
    position: 'absolute', right: 12,
    height: 44, alignItems: 'center', justifyContent: 'center',
  },
  errorBox: {
    borderWidth: 1, borderRadius: radius.md,
    padding: 12, marginBottom: 16,
  },
  errorText: { fontSize: 13, lineHeight: 18 },
  submitBtn: {
    borderRadius: radius.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 13, marginTop: 4,
  },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hint: { textAlign: 'center', fontSize: 12, marginTop: 20 },
});