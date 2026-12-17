import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, DisclaimerList, InfoRow, Segmented, SectionTitle } from '../components/ui';
import { useIpos } from '../hooks/useIpos';
import { useTheme, type ThemeMode } from '../theme';
import { formatDateTime } from '../utils/ipo';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { updatedAt } = useIpos();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
    >
      <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

      <SectionTitle>Appearance</SectionTitle>
      <Segmented options={MODES} value={mode} onChange={setMode} />

      <SectionTitle>About</SectionTitle>
      <Card>
        <InfoRow label="App" value="IPO Tracker" />
        <InfoRow label="Version" value="1.0.0" />
        <InfoRow label="Data updated" value={updatedAt ? formatDateTime(updatedAt) : '—'} last />
      </Card>
      <SectionTitle>Disclaimer</SectionTitle>
      <Card>
        <DisclaimerList />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800' },
});
