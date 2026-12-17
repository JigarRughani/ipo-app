import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface BarDatum {
  label: string;
  value: number;
}

/** Simple vertical bar chart built from Views (no native chart dependency). */
export function BarChart({
  data,
  height = 120,
  format = (v: number) => String(v),
  colorFor,
}: {
  data: BarDatum[];
  height?: number;
  format?: (v: number) => string;
  colorFor?: (v: number) => string;
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));

  return (
    <View style={[styles.row, { height: height + 36 }]}>
      {data.map((d, i) => {
        const h = Math.max(3, (Math.abs(d.value) / max) * height);
        const color = colorFor ? colorFor(d.value) : colors.primary;
        return (
          <View key={`${d.label}-${i}`} style={styles.col}>
            <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
              {format(d.value)}
            </Text>
            <View style={{ height, justifyContent: 'flex-end' }}>
              <View style={{ height: h, backgroundColor: color, borderRadius: 4 }} />
            </View>
            <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
              {d.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Horizontal progress bar used for subscription categories. */
export function HBar({
  label,
  value,
  max,
  suffix = 'x',
}: {
  label: string;
  value: number;
  max: number;
  suffix?: string;
}) {
  const { colors } = useTheme();
  const pct = Math.min(100, (value / Math.max(max, 1)) * 100);
  return (
    <View style={styles.hbarWrap}>
      <View style={styles.hbarHeader}>
        <Text style={[styles.hbarLabel, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.hbarValue, { color: colors.text }]}>
          {value.toFixed(2)}
          {suffix}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.cardAlt }]}>
        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.primary, borderRadius: 4 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  col: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end', gap: 4 },
  value: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  label: { fontSize: 11, textAlign: 'center' },
  hbarWrap: { marginBottom: 12 },
  hbarHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  hbarLabel: { fontSize: 13 },
  hbarValue: { fontSize: 13, fontWeight: '700' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
