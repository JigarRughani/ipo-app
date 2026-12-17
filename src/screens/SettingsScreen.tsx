import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, Disclaimer, InfoRow, Segmented, SectionTitle } from '../components/ui';
import { DATA_URL } from '../config';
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
  const { source, updatedAt, ipos } = useIpos();

  const sourceLabel =
    source === 'remote'
      ? 'Live feed'
      : source === 'cache'
        ? 'Cached feed (offline)'
        : source === 'snapshot'
          ? 'Bundled NSE snapshot'
          : 'Bundled sample data';

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
    >
      <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

      <SectionTitle>Appearance</SectionTitle>
      <Segmented options={MODES} value={mode} onChange={setMode} />

      <SectionTitle>Data</SectionTitle>
      <Card>
        <InfoRow label="Source" value={sourceLabel} />
        <InfoRow label="IPOs loaded" value={String(ipos.length)} />
        <InfoRow label="Last updated" value={formatDateTime(updatedAt)} />
        <InfoRow label="Feed URL" value={DATA_URL || 'Not configured'} last />
      </Card>
      <Text style={[styles.note, { color: colors.textMuted }]}>
        Set DATA_URL in src/config.ts to point the app to your own ipos.json feed.
      </Text>

      <SectionTitle>About</SectionTitle>
      <Card>
        <InfoRow label="App" value="IPO Tracker" />
        <InfoRow label="Version" value="1.0.0" last />
      </Card>
      <Text style={[styles.note, { color: colors.textMuted }]}>
        Data sources: NSE India (IPO dates, prices and subscription), investorgain.com (GMP) and Yahoo Finance (listing
        prices). This app is not affiliated with NSE, BSE, SEBI or any IPO registrar.
      </Text>

      <Disclaimer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800' },
  note: { fontSize: 12, marginTop: 8, lineHeight: 18 },
});
