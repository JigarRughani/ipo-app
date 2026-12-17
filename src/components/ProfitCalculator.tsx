import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Ipo } from '../types/ipo';
import { useTheme } from '../theme';
import { formatPercent, formatRupee, formatTime } from '../utils/ipo';

const RETAIL_LIMIT = 200000;
const MAX_LOTS = 99;

/** Rupee value without trailing zeros, up to 2 decimals (used for chips and the input). */
function priceText(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${formatRupee(value, Number.isInteger(value) ? 0 : 2)}`;
}

function Stepper({
  value,
  onChange,
  min,
  max,
}: {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
}) {
  const { colors } = useTheme();
  const button = (icon: 'remove' | 'add', next: number, disabled: boolean, label: string) => (
    <Pressable
      onPress={() => onChange(next)}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.stepBtn, { backgroundColor: colors.card, opacity: disabled ? 0.4 : 1 }]}
    >
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={[styles.stepper, { backgroundColor: colors.cardAlt }]}>
      {button('remove', value - 1, value <= min, 'Fewer lots')}
      <Text style={[styles.stepValue, { color: colors.text }]}>{value}</Text>
      {button('add', value + 1, value >= max, 'More lots')}
    </View>
  );
}

/** "If I apply for N lots and sell at X" estimator, pre-filled from the IPO's own numbers. */
export function ProfitCalculator({ ipo }: { ipo: Ipo }) {
  const { colors } = useTheme();
  const price = ipo.priceBandMax;
  const lot = ipo.lotSize;
  const gmpValue = ipo.gmp?.value;

  const [lots, setLots] = useState(1);
  // null = follow the default (issue price + GMP), so the field updates if fresh data arrives.
  const [custom, setCustom] = useState<string | null>(null);
  // Text of the % field while the user is typing; null = show the value derived from the sell price.
  const [pctDraft, setPctDraft] = useState<string | null>(null);
  const [customMode, setCustomMode] = useState(false);

  const defaultSell = price + (gmpValue ?? 0);
  const sellText = custom ?? priceText(defaultSell);
  const sell = parseFloat(sellText);
  const sellValid = Number.isFinite(sell) && sell > 0;

  const changePct = sellValid && price > 0 ? (sell / price - 1) * 100 : undefined;
  const pctText = pctDraft ?? (changePct === undefined ? '' : priceText(changePct));

  const setSellPrice = (text: string) => {
    setCustom(text);
    setPctDraft(null);
  };
  const onPctChange = (raw: string) => {
    // digits, one leading minus, decimals
    const cleaned = raw.replace(/[^0-9.-]/g, '').replace(/(?!^)-/g, '');
    setPctDraft(cleaned);
    const p = parseFloat(cleaned);
    if (Number.isFinite(p) && p > -100) setCustom(priceText(price * (1 + p / 100)));
  };

  const oneLot = price * lot;
  const invested = oneLot * lots;
  const shares = lot * lots;
  const sellValue = sellValid ? sell * shares : 0;
  const profit = sellValue - invested;
  const profitPct = invested > 0 ? (profit / invested) * 100 : undefined;
  const maxLots = oneLot > 0 ? Math.max(1, Math.floor(RETAIL_LIMIT / oneLot)) : 1;
  const tone = profit >= 0 ? colors.success : colors.danger;

  const chips: { key: string; label: string; value: number }[] = [
    { key: 'issue', label: `Issue ${formatRupee(price, Number.isInteger(price) ? 0 : 2)}`, value: price },
  ];
  if (gmpValue !== undefined) {
    chips.push({ key: 'gmp', label: `GMP ${formatRupee(price + gmpValue, 0)}`, value: price + gmpValue });
  }
  chips.push(
    { key: 'up', label: '+10%', value: price * 1.1 },
    { key: 'down', label: '−10%', value: price * 0.9 },
  );

  const updatedTime = ipo.gmp ? formatTime(ipo.gmp.updatedAt) : '';

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={[styles.label, { color: colors.text }]}>Lots</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            1 lot = {formatRupee(oneLot)} · {lot} shares
            {maxLots > 1 ? ` · max ${maxLots} under ₹2L` : ''}
          </Text>
        </View>
        <Stepper value={lots} onChange={setLots} min={1} max={MAX_LOTS} />
      </View>

      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={[styles.label, { color: colors.text }]}>Sell price</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>Choose an option below</Text>
        </View>
        <Text style={[styles.sellValue, { color: colors.text }]}>
          {sellValid ? formatRupee(sell, Number.isInteger(sell) ? 0 : 2) : '—'}
        </Text>
      </View>

      <View style={styles.chips}>
        {chips.map((c) => {
          const on = !customMode && sellValid && Math.abs(sell - c.value) < 0.005;
          return (
            <Pressable
              key={c.key}
              onPress={() => {
                setCustomMode(false);
                setSellPrice(priceText(c.value));
              }}
              accessibilityRole="button"
              style={[styles.chip, { backgroundColor: on ? colors.primary : colors.cardAlt }]}
            >
              <Text style={[styles.chipText, { color: on ? colors.primaryText : colors.textMuted }]}>{c.label}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setCustomMode(true)}
          accessibilityRole="button"
          accessibilityState={{ selected: customMode }}
          style={[styles.chip, { backgroundColor: customMode ? colors.primary : colors.cardAlt }]}
        >
          <Text style={[styles.chipText, { color: customMode ? colors.primaryText : colors.textMuted }]}>Custom %</Text>
        </Pressable>
      </View>

      {customMode ? (
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.label, { color: colors.text }]}>Custom %</Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>e.g. 25 or -10</Text>
          </View>
          <View style={[styles.input, { borderColor: sellValid ? colors.border : colors.danger, backgroundColor: colors.background }]}>
            <TextInput
              value={pctText}
              onChangeText={onPctChange}
              onBlur={() => setPctDraft(null)}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
              autoFocus
              selectTextOnFocus
              maxLength={8}
              accessibilityLabel="Gain or loss percent over issue price"
              style={[styles.inputText, { color: colors.text }]}
            />
            <Text style={[styles.inputSuffix, { color: colors.textMuted }]}>%</Text>
          </View>
        </View>
      ) : null}

      <View style={[styles.result, { backgroundColor: colors.cardAlt }]}>
        <View style={styles.resultRow}>
          <Text style={[styles.resultLabel, { color: colors.textMuted }]}>Amount to invest</Text>
          <Text style={[styles.resultValue, { color: colors.text }]}>{formatRupee(invested)}</Text>
        </View>
        <View style={styles.resultRow}>
          <Text style={[styles.resultLabel, { color: colors.textMuted }]}>Sell value</Text>
          <Text style={[styles.resultValue, { color: colors.text }]}>
            {sellValid ? formatRupee(sellValue, Number.isInteger(sellValue) ? 0 : 2) : '—'}
          </Text>
        </View>
        <View style={[styles.resultRow, styles.resultTotal, { borderTopColor: colors.border }]}>
          <Text style={[styles.resultLabel, { color: colors.textMuted }]}>{profit < 0 ? 'Loss' : 'Profit'}</Text>
          <Text style={[styles.resultBig, { color: sellValid ? tone : colors.textMuted }]}>
            {sellValid ? `${signed(profit)} (${formatPercent(profitPct)})` : '—'}
          </Text>
        </View>
      </View>

      <Text style={[styles.note, { color: colors.textMuted, borderTopColor: colors.border }]}>
        {ipo.gmp
          ? `GMP is unofficial and can change before listing.${ipo.gmp.source ? ` Source: ${ipo.gmp.source}` : ''}${
              updatedTime ? `, updated ${updatedTime}` : ''
            }. `
          : 'GMP is not available yet, so the sell price starts at the issue price. '}
        Excludes brokerage and taxes, and allotment is not guaranteed. GMP does not guarantee the listing price.
        Profit shown is a what-if estimate, not a forecast.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowText: { flex: 1 },
  label: { fontSize: 13, fontWeight: '700' },
  hint: { fontSize: 11, marginTop: 2 },
  sellValue: { fontSize: 18, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 3, gap: 4 },
  stepBtn: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 34, textAlign: 'center', fontSize: 15, fontWeight: '800' },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minWidth: 112,
    height: 40,
  },
  inputText: { flex: 1, fontSize: 15, fontWeight: '800', padding: 0, textAlign: 'right' },
  inputSuffix: { fontSize: 12, fontWeight: '600', marginLeft: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipText: { fontSize: 11, fontWeight: '700' },
  result: { borderRadius: 14, padding: 12, gap: 8 },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  resultTotal: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  resultLabel: { fontSize: 12.5 },
  resultValue: { fontSize: 13, fontWeight: '700' },
  resultBig: { fontSize: 14.5, fontWeight: '800' },
  note: { fontSize: 11, lineHeight: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
