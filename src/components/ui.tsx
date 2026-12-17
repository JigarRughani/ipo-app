import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';

type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const map = {
    success: [colors.successBg, colors.success],
    danger: [colors.dangerBg, colors.danger],
    warning: [colors.warningBg, colors.warning],
    info: [colors.infoBg, colors.info],
    neutral: [colors.cardAlt, colors.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.sectionTitle, { color: colors.text }]}>{children}</Text>;
}

export function InfoRow({
  label,
  value,
  valueColor,
  last,
}: {
  label: string;
  value: string;
  valueColor?: string;
  last?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.infoRow,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: valueColor ?? colors.text }]}>{value}</Text>
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.cardAlt }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && { backgroundColor: colors.primary }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? colors.primaryText : colors.textMuted },
              ]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.card,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ icon, title, message }: { icon: keyof typeof Ionicons.glyphMap; title: string; message?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={44} color={colors.textMuted} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? <Text style={[styles.emptyMsg, { color: colors.textMuted }]}>{message}</Text> : null}
    </View>
  );
}

export function Disclaimer() {
  const { colors } = useTheme();
  return (
    <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
      Disclaimer: This app is for information only and is not investment advice. GMP is unofficial
      grey-market data and may be inaccurate. Please read the RHP and consult a SEBI-registered
      advisor before investing. Data comes from third-party sources and may be delayed or incorrect.
    </Text>
  );
}

const DISCLAIMER_POINTS = [
  'For information only. This is not investment advice or a recommendation to apply.',
  'GMP is an unofficial grey-market price, not recognised or verified by SEBI, NSE or BSE. It can change before listing and does not guarantee the listing price.',
  'Calculator figures are what-if estimates, not forecasts. They ignore brokerage, taxes and allotment.',
  'Data comes from third-party sources (NSE India, investorgain.com, Yahoo Finance) and may be delayed or incorrect.',
  'Read the RHP and consult a SEBI-registered advisor before investing.',
];

/** Bullet list of the standard disclaimer points, for use inside a Card. */
export function DisclaimerList() {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {DISCLAIMER_POINTS.map((point) => (
        <View key={point} style={styles.disclaimerRow}>
          <Text style={[styles.disclaimerBullet, { color: colors.textMuted }]}>•</Text>
          <Text style={[styles.disclaimerPoint, { color: colors.textMuted }]}>{point}</Text>
        </View>
      ))}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  icon,
}: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
      ]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={18} color={colors.primaryText} /> : null}
      <Text style={[styles.buttonText, { color: colors.primaryText }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 18, marginBottom: 8 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, gap: 12 },
  infoLabel: { fontSize: 14, flexShrink: 1 },
  infoValue: { fontSize: 14, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '600' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  emptyMsg: { fontSize: 14, textAlign: 'center' },
  disclaimerRow: { flexDirection: 'row', gap: 8 },
  disclaimerBullet: { fontSize: 12, lineHeight: 18 },
  disclaimerPoint: { flex: 1, fontSize: 12, lineHeight: 18 },
  disclaimer: { fontSize: 11, lineHeight: 16, marginTop: 20, marginBottom: 8 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
});
