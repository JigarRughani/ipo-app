import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export interface Colors {
  background: string;
  card: string;
  cardAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryText: string;
  success: string;
  successBg: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningBg: string;
  info: string;
  infoBg: string;
  header: string;
  headerText: string;
  headerMuted: string;
  shadow: string;
}

const light: Colors = {
  header: '#4F46E5',
  headerText: '#FFFFFF',
  headerMuted: 'rgba(255,255,255,0.78)',
  shadow: '#101828',
  background: '#F4F6FB',
  card: '#FFFFFF',
  cardAlt: '#EEF1F8',
  text: '#101828',
  textMuted: '#667085',
  border: '#E4E7EC',
  primary: '#4F46E5',
  primaryText: '#FFFFFF',
  success: '#12805C',
  successBg: '#DDF5EA',
  danger: '#C4320A',
  dangerBg: '#FDE6DE',
  warning: '#B54708',
  warningBg: '#FEF0C7',
  info: '#175CD3',
  infoBg: '#D9E8FF',
};

const dark: Colors = {
  header: '#2E2A78',
  headerText: '#FFFFFF',
  headerMuted: 'rgba(255,255,255,0.72)',
  shadow: '#000000',
  background: '#0B0F19',
  card: '#151B2B',
  cardAlt: '#1D2538',
  text: '#F2F4F7',
  textMuted: '#98A2B3',
  border: '#27304A',
  primary: '#818CF8',
  primaryText: '#0B0F19',
  success: '#4ADE9E',
  successBg: '#10372A',
  danger: '#FF8A65',
  dangerBg: '#3E1D12',
  warning: '#FDB022',
  warningBg: '#3D2A08',
  info: '#7CB2FF',
  infoBg: '#10294F',
};

export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  colors: Colors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
const STORAGE_KEY = 'theme-mode-v1';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(STORAGE_KEY, m).catch(() => {});
  }, []);

  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const value = useMemo<ThemeContextValue>(
    () => ({ colors: isDark ? dark : light, isDark, mode, setMode }),
    [isDark, mode, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
