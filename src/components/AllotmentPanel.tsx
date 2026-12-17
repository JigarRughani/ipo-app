import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { BSE_ALLOTMENT_URL, REGISTRAR_LINKS } from '../config';
import { useTheme } from '../theme';
import type { Ipo } from '../types/ipo';
import { daysUntil, formatDate, getStatus } from '../utils/ipo';
import { Badge, Card, InfoRow, PrimaryButton, SectionTitle } from './ui';

async function openUrl(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open link', url);
  }
}

interface Step {
  label: string;
  date?: string;
}

function buildHeadline(ipo: Ipo): { text: string; tone: 'success' | 'warning' | 'info' | 'neutral' } {
  const status = getStatus(ipo);
  if (status === 'UPCOMING') return { text: `Issue opens ${formatDate(ipo.openDate)}`, tone: 'info' };
  if (status === 'OPEN') return { text: `Bidding open until ${formatDate(ipo.closeDate)}`, tone: 'success' };
  if (status === 'LISTED') return { text: `Listed on ${formatDate(ipo.listingDate)}`, tone: 'neutral' };

  // Closed, waiting for allotment / listing
  if (ipo.allotmentDate && daysUntil(ipo.allotmentDate) > 0) {
    return { text: `Allotment expected on ${formatDate(ipo.allotmentDate)}`, tone: 'warning' };
  }
  return { text: 'Allotment should be out. Check your status below.', tone: 'success' };
}

export function AllotmentPanel({ ipo, showTimeline = true }: { ipo: Ipo; showTimeline?: boolean }) {
  const { colors } = useTheme();
  const status = getStatus(ipo);
  const headline = buildHeadline(ipo);
  const canCheck = status === 'CLOSED' || status === 'LISTED';

  const steps: Step[] = [
    { label: 'Issue opens', date: ipo.openDate },
    { label: 'Issue closes', date: ipo.closeDate },
    { label: 'Allotment finalised', date: ipo.allotmentDate },
    { label: 'Refund / shares credited', date: ipo.refundDate },
    { label: 'Listing', date: ipo.listingDate },
  ].filter((s): s is Step & { date: string } => !!s.date);

  const knownUrl = ipo.allotmentUrl ?? (ipo.registrar ? REGISTRAR_LINKS[ipo.registrar] : undefined);
  const registrarEntries = Object.entries(REGISTRAR_LINKS);

  return (
    <>
      <SectionTitle>Allotment status</SectionTitle>
      <Card>
        <View style={styles.headlineRow}>
          <Badge label={status === 'CLOSED' ? 'CLOSED' : status} tone={headline.tone} />
          <Text style={[styles.headline, { color: colors.text }]}>{headline.text}</Text>
        </View>
      </Card>

      {showTimeline ? (
      <>
      <SectionTitle>Timeline</SectionTitle>
      <Card>
        {steps.map((s, i) => {
          const done = daysUntil(s.date as string) <= 0;
          const last = i === steps.length - 1;
          return (
            <View key={s.label} style={styles.step}>
              <View style={styles.rail}>
                <Ionicons
                  name={done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={done ? colors.success : colors.textMuted}
                />
                {!last ? <View style={[styles.line, { backgroundColor: colors.border }]} /> : null}
              </View>
              <View style={styles.stepBody}>
                <Text style={[styles.stepLabel, { color: colors.text }]}>{s.label}</Text>
                <Text style={[styles.stepDate, { color: done ? colors.success : colors.textMuted }]}>
                  {formatDate(s.date)}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
      <Text style={[styles.note, { color: colors.textMuted }]}>
        Allotment, refund and listing dates follow the standard T+3 schedule and may change. The registrar confirms the final dates.
      </Text>
      </>
      ) : null}

      <SectionTitle>Check your allotment</SectionTitle>
      <Card>
        <InfoRow label="Registrar" value={ipo.registrar ?? 'Not listed'} last />
      </Card>
      <Text style={[styles.note, { color: colors.textMuted }]}>
        Use your PAN, application number or DP/client ID on the official website.
        {canCheck ? '' : ' Allotment results are only available after the issue closes.'}
      </Text>

      {knownUrl ? (
        <View style={styles.buttons}>
          <PrimaryButton
            title={`Check on ${ipo.registrar ?? 'registrar'} site`}
            icon="open-outline"
            onPress={() => openUrl(knownUrl)}
          />
        </View>
      ) : (
        <>
          <Text style={[styles.pick, { color: colors.text }]}>Choose the registrar named in your application:</Text>
          <View style={styles.chips}>
            {registrarEntries.map(([name, url]) => (
              <Pressable
                key={name}
                onPress={() => openUrl(url)}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Text style={[styles.chipText, { color: colors.primary }]}>{name}</Text>
                <Ionicons name="open-outline" size={14} color={colors.primary} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      <View style={styles.buttons}>
        <Pressable
          onPress={() => openUrl(BSE_ALLOTMENT_URL)}
          accessibilityRole="button"
          style={[styles.outline, { borderColor: colors.primary }]}
        >
          <Ionicons name="open-outline" size={16} color={colors.primary} />
          <Text style={[styles.chipText, { color: colors.primary }]}>BSE allotment status</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  headlineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headline: { flex: 1, fontSize: 14, fontWeight: '700' },
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 20 },
  line: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
  stepBody: { flex: 1, paddingBottom: 14, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  stepLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  stepDate: { fontSize: 13, fontWeight: '600' },
  note: { fontSize: 12, lineHeight: 18, marginTop: 8 },
  pick: { fontSize: 13, fontWeight: '700', marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  buttons: { marginTop: 12 },
  outline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
});
