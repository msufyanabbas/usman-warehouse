import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'dark' | 'light' | 'system';

// ── Dark theme colors ────────────────────────────────────────────────────────
const darkColors = {
  bg: '#0a0b0e',
  bg2: '#111318',
  bg3: '#181b22',
  bg4: '#1e2230',
  border: '#252a38',
  borderLight: '#2e3448',
  text: '#e8eaf0',
  text2: '#9aa0b8',
  text3: '#5c6480',
  accent: '#4f7cff',
  accentDim: 'rgba(79,124,255,0.12)',
  green: '#22c55e',
  greenDim: 'rgba(34,197,94,0.12)',
  yellow: '#f59e0b',
  yellowDim: 'rgba(245,158,11,0.12)',
  red: '#ef4444',
  redDim: 'rgba(239,68,68,0.12)',
  purple: '#a855f7',
  purpleDim: 'rgba(168,85,247,0.12)',
};

// ── Light theme colors ───────────────────────────────────────────────────────
const lightColors = {
  bg: '#f4f5f7',
  bg2: '#ffffff',
  bg3: '#f0f1f4',
  bg4: '#e4e6ed',
  border: '#e0e2ea',
  borderLight: '#cdd0db',
  text: '#0f1117',
  text2: '#4a5066',
  text3: '#8b90a8',
  accent: '#4f7cff',
  accentDim: 'rgba(79,124,255,0.10)',
  green: '#16a34a',
  greenDim: 'rgba(22,163,74,0.10)',
  yellow: '#d97706',
  yellowDim: 'rgba(217,119,6,0.10)',
  red: '#dc2626',
  redDim: 'rgba(220,38,38,0.10)',
  purple: '#9333ea',
  purpleDim: 'rgba(147,51,234,0.10)',
};

export type ColorScheme = typeof darkColors;

interface ThemeContextType {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  colors: ColorScheme;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [loaded, setLoaded] = useState(false);

  // Load saved preference
  useEffect(() => {
    AsyncStorage.getItem('wh_theme').then(saved => {
      if (saved) setModeState(saved as ThemeMode);
      setLoaded(true);
    });
  }, []);

  const setMode = async (m: ThemeMode) => {
    setModeState(m);
    await AsyncStorage.setItem('wh_theme', m);
  };

  const resolved = mode === 'system'
    ? (systemScheme === 'light' ? 'light' : 'dark')
    : mode;

  const colors = resolved === 'light' ? lightColors : darkColors;
  const isDark = resolved === 'dark';

  if (!loaded) return null;

  return (
    <ThemeContext.Provider value={{ mode, setMode, colors, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}