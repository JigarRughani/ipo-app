import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, Disclaimer, InfoRow, SectionTitle } from '../components/ui';
import { useTheme } from '../theme';
import { formatPercent, formatRupee } from '../utils/ipo';

/** Retail investors can apply up to ₹2,00,000 in an IPO. */
const RETAIL_LIMIT = 200000;

function NumberField({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.inputWrap, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          style={[styles.input, { color: colors.text }]}
          placeholderTextColor={colors.textMuted}
        />
        {suffix ? <Text style={{ color: colors.textMuted }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export default function ToolsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [price, setPrice] = useState('100');
  const [lotSize, setLotSize] = useState('150');
  const [lots, setLots] = useState('1');
  const [sellPrice, setSellPrice] = useState('130');

  const p = parseFloat(price) || 0;
  const ls = parseInt(lotSize, 10) || 0;
  const l = parseInt(lots, 10) || 0;
  const sp = parseFloat(sellPrice) || 0;

  const oneLot = p * ls;
  const invested = oneLot * l;
  const shares = ls * l;
  const sellValue = sp * shares;
  const profit = sellValue - invested;
  const profitPct = invested > 0 ? (profit / invested) * 100 : undefined;
  const maxLots = oneLot > 0 ? Math.floor(RETAIL_LIMIT / oneLot) : 0;
  const profitColor = profit >= 0 ? colors.success : colors.danger;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: colors.text }]}>IPO Calculator</Text>

      <Card>
        <NumberField label="Issue price (per share)" value={price} onChange={setPrice} suffix="₹" />
        <NumberField label="Lot size" value={lotSize} onChange={setLotSize} suffix="shares" />
        <NumberField label="Number of lots" value={lots} onChange={setLots} />
        <NumberField label="Expected sell / listing price" value={sellPrice} onChange={setSellPrice} suffix="₹" />
      </Card>

      <SectionTitle>Result</SectionTitle>
      <Card>
        <InfoRow label="One lot amount" value={formatRupee(oneLot)} />
        <InfoRow label="Total shares" value={String(shares)} />
        <InfoRow label="Amount to invest" value={formatRupee(invested)} />
        <InfoRow label="Max lots (retail ₹2L limit)" value={String(maxLots)} />
        <InfoRow label="Sell value" value={formatRupee(sellValue)} />
        <InfoRow
          label="Profit / Loss"
          value={`${formatRupee(profit)} (${formatPercent(profitPct)})`}
          valueColor={profitColor}
          last
        />
      </Card>

      <Text style={[styles.note, { color: colors.textMuted }]}>
        Estimate only. Excludes brokerage, taxes and allotment uncertainty — most applicants do not receive an allotment in
        oversubscribed IPOs.
      </Text>
      <Disclaimer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 12 },
  field: { marginBottom: 12 },
  label: { fontSize: 12, marginBottom: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  input: { flex: 1, paddingVertical: 10, fontSize: 16, fontWeight: '600' },
  note: { fontSize: 12, marginTop: 12, lineHeight: 18 },
});
