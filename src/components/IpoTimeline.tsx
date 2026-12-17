import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import type { Ipo } from '../types/ipo';
import { daysUntil, formatShortDate, getStatus } from '../utils/ipo';

interface Step {
  key: string;
  label: string;
  date: string;
}

/** Horizontal progress timeline: Opens, Closes, Allotment, Refund, Listing. */
export function IpoTimeline({ ipo }: { ipo: Ipo }) {
  const { colors } = useTheme();
  const status = getStatus(ipo);

  const steps: Step[] = [
    { key: 'open', label: 'Opens', date: ipo.openDate },
    { key: 'close', label: 'Closes', date: ipo.closeDate },
    { key: 'allot', label: 'Allotment', date: ipo.allotmentDate ?? '' },
    { key: 'refund', label: 'Refund', date: ipo.refundDate ?? '' },
    { key: 'list', label: 'Listing', date: ipo.listingDate ?? '' },
  ].filter((s) => !!s.date);

  // A step is done once its date has passed. The issue is still open on its closing day, so the
  // closing step only completes the day after. Everything is done once the IPO has listed.
  const done = steps.map((s) => {
    if (status === 'LISTED') return true;
    const d = daysUntil(s.date);
    return s.key === 'open' ? d <= 0 : d < 0;
  });
  const nowIndex = done.findIndex((d) => !d);

  return (
    <View style={styles.row} accessibilityLabel="IPO timeline">
      {steps.map((s, i) => {
        const isDone = done[i];
        const isNow = i === nowIndex;
        const active = isDone || isNow;
        return (
          <View key={s.key} style={styles.step}>
            {i > 0 ? (
              <View
                style={[styles.line, { backgroundColor: active ? colors.primary : colors.border }]}
              />
            ) : null}
            <View
              style={[
                styles.dot,
                isDone && { backgroundColor: colors.primary },
                isNow && { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.primary },
                !active && { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
              ]}
            >
              {isDone ? <Ionicons name="checkmark" size={12} color={colors.primaryText} /> : null}
              {isNow ? <View style={[styles.inner, { backgroundColor: colors.primary }]} /> : null}
            </View>
            <Text style={[styles.label, { color: active ? colors.text : colors.textMuted }]} numberOfLines={1}>
              {s.label}
            </Text>
            <Text style={[styles.date, { color: colors.textMuted }]} numberOfLines={1}>
              {formatShortDate(s.date)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: 5 },
  line: { position: 'absolute', top: 9, right: '50%', width: '100%', height: 2 },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  inner: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 10.5, fontWeight: '700' },
  date: { fontSize: 10 },
});
