import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useWatchlist } from '../context/WatchlistContext';
import { useTheme, type Colors } from '../theme';
import type { Ipo, IpoStatus } from '../types/ipo';
import {
  buildShareText,
  daysUntil,
  formatDate,
  formatIssueSize,
  formatPercent,
  formatPriceBand,
  formatRupee,
  formatShortDate,
  formatTime,
  formatTimes,
  getAllotmentState,
  getStatus,
  gmpPercent,
  initials,
  listingGainPercent,
  minInvestment,
} from '../utils/ipo';

export type Tone = 'success' | 'warning' | 'info' | 'neutral';

/** Avatar colour pairs [light bg, light fg, dark bg, dark fg] picked from the company name. */
const AVATARS: [string, string, string, string][] = [
  ['#E0E7FF', '#3730A3', '#2A2F5C', '#C7D2FE'],
  ['#CCFBF1', '#0F766E', '#0F3A35', '#5EEAD4'],
  ['#FEF0C7', '#B54708', '#3D2A08', '#FDB022'],
  ['#FDE7E0', '#C4320A', '#33190F', '#FF8A65'],
  ['#E0F2FE', '#0369A1', '#0C2B40', '#7DD3FC'],
  ['#F3E8FF', '#7E22CE', '#2D1745', '#D8B4FE'],
];

export function avatarFor(name: string, isDark: boolean) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const p = AVATARS[h % AVATARS.length];
  return isDark ? { bg: p[2], fg: p[3] } : { bg: p[0], fg: p[1] };
}

export function toneColors(colors: Colors, tone: Tone) {
  switch (tone) {
    case 'success':
      return { bg: colors.successBg, fg: colors.success };
    case 'warning':
      return { bg: colors.warningBg, fg: colors.warning };
    case 'info':
      return { bg: colors.infoBg, fg: colors.info };
    default:
      return { bg: colors.cardAlt, fg: colors.textMuted };
  }
}

export function statusPill(ipo: Ipo, status: IpoStatus): { label: string; tone: Tone } {
  if (status === 'OPEN') return { label: 'Live', tone: 'success' };
  if (status === 'UPCOMING') return { label: 'Upcoming', tone: 'info' };
  if (status === 'CLOSED') {
    return getAllotmentState(ipo) === 'OUT'
      ? { label: 'Allotment out', tone: 'success' }
      : { label: 'Allotment awaited', tone: 'warning' };
  }
  return { label: ipo.listingDate ? `Listed ${formatShortDate(ipo.listingDate)}` : 'Listed', tone: 'neutral' };
}

export function countdown(ipo: Ipo, status: IpoStatus): { label: string; tone: Tone } | undefined {
  if (status === 'UPCOMING') {
    const d = daysUntil(ipo.openDate);
    return { label: d <= 0 ? 'Opens today' : d === 1 ? 'Opens tomorrow' : `Opens in ${d} days`, tone: 'info' };
  }
  if (status === 'OPEN') {
    const d = daysUntil(ipo.closeDate);
    return { label: d <= 0 ? 'Closes today' : d === 1 ? 'Closes tomorrow' : `Closes in ${d} days`, tone: 'success' };
  }
  if (status === 'CLOSED') {
    if (getAllotmentState(ipo) === 'AWAITED' && ipo.allotmentDate) {
      return { label: `Allotment ${formatShortDate(ipo.allotmentDate)}`, tone: 'warning' };
    }
    if (ipo.listingDate) return { label: `Listing ${formatShortDate(ipo.listingDate)}`, tone: 'info' };
  }
  return undefined;
}

function Cell({
  icon,
  label,
  value,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.cell}>
      <View style={styles.cellLabelRow}>
        <Ionicons name={icon} size={12} color={colors.textMuted} />
        <Text style={[styles.cellLabel, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[styles.cellValue, { color: color ?? colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function IconButton({
  icon,
  color,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: colors.cardAlt, opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={17} color={color ?? colors.primary} />
    </Pressable>
  );
}

export function IpoCard({ ipo, onPress }: { ipo: Ipo; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  const { isWatched, toggle } = useWatchlist();
  const status = getStatus(ipo);
  const watched = isWatched(ipo.id);
  const pill = statusPill(ipo, status);
  const pillColors = toneColors(colors, pill.tone);
  const chip = countdown(ipo, status);
  const chipColors = chip ? toneColors(colors, chip.tone) : undefined;
  const avatar = avatarFor(ipo.name, isDark);

  const gmpPct = gmpPercent(ipo);
  const gain = listingGainPercent(ipo);
  const trend = (n?: number) => (n === undefined ? undefined : n >= 0 ? colors.success : colors.danger);
  const subs = ipo.subscription?.total;
  const showBar = (status === 'OPEN' || status === 'CLOSED') && !!subs && subs > 0;
  const barPct = Math.min(100, ((subs ?? 0) / 5) * 100);

  const share = () => {
    Share.share({ message: buildShareText(ipo) }).catch(() => {});
  };

  // Footer strip
  let footer: { left: string; right?: string; bg: string; fg: string } | undefined;
  if (status === 'LISTED') {
    if (gain !== undefined) {
      footer = {
        left: gain >= 0 ? 'Listed above issue price' : 'Listed below issue price',
        bg: gain >= 0 ? colors.successBg : colors.dangerBg,
        fg: gain >= 0 ? colors.success : colors.danger,
      };
    }
  } else if (ipo.gmp) {
    const positive = ipo.gmp.value >= 0;
    const time = formatTime(ipo.gmp.updatedAt);
    footer = {
      left: `GMP ${formatRupee(ipo.gmp.value)} (${formatPercent(gmpPct)})`,
      right: `Unofficial${time ? ` · updated ${time}` : ''}`,
      bg: positive ? colors.successBg : colors.dangerBg,
      fg: positive ? colors.success : colors.danger,
    };
  } else {
    footer = {
      left: 'GMP not available yet',
      bg: colors.cardAlt,
      fg: colors.textMuted,
    };
  }

  return (
    // No accessibilityRole on the card: it contains other buttons and nested <button> is invalid on web.
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadow },
        ]}
      >
        <View style={styles.body}>
          <View style={styles.topRow}>
            <View style={[styles.avatar, { backgroundColor: avatar.bg }]}>
              <Text style={[styles.avatarText, { color: avatar.fg }]}>{initials(ipo.name)}</Text>
            </View>
            <View style={styles.flex} />
            <View style={[styles.pill, { backgroundColor: pillColors.bg }]}>
              <View style={[styles.pillDot, { backgroundColor: pillColors.fg }]} />
              <Text style={[styles.pillText, { color: pillColors.fg }]}>{pill.label}</Text>
            </View>
            <IconButton icon="share-social-outline" label="Share IPO" onPress={share} />
            <IconButton
              icon={watched ? 'star' : 'star-outline'}
              color={watched ? '#F5B301' : undefined}
              label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
              onPress={() => toggle(ipo.id)}
            />
          </View>

          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {ipo.name}
            <Text style={[styles.tag, { color: colors.textMuted }]}>{`   ${ipo.category === 'SME' ? 'SME' : 'Mainboard'}`}</Text>
          </Text>

          <View style={styles.dateRow}>
            <View style={styles.dateLeft}>
              <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.dateText, { color: colors.textMuted }]} numberOfLines={1}>
                {formatShortDate(ipo.openDate)} – {formatDate(ipo.closeDate)}
              </Text>
            </View>
            {chip && chipColors ? (
              <View style={[styles.chip, { backgroundColor: chipColors.bg }]}>
                <Text style={[styles.chipText, { color: chipColors.fg }]}>{chip.label}</Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.grid, { borderTopColor: colors.border }]}>
            {status === 'LISTED' ? (
              <>
                <Cell icon="pricetag-outline" label="Issue price" value={formatRupee(ipo.priceBandMax)} />
                <Cell
                  icon="flag-outline"
                  label="Listed at"
                  value={ipo.listingPrice ? formatRupee(ipo.listingPrice) : '—'}
                />
                <Cell icon="trending-up-outline" label="Listing gain" value={formatPercent(gain)} color={trend(gain)} />
                <Cell icon="cube-outline" label="Lot size" value={ipo.lotSize > 0 ? String(ipo.lotSize) : '—'} />
                <Cell icon="business-outline" label="Issue size" value={formatIssueSize(ipo.issueSizeCr)} />
                <Cell icon="people-outline" label="Subs" value={formatTimes(subs)} />
              </>
            ) : (
              <>
                <Cell icon="pricetag-outline" label="Offer price" value={formatPriceBand(ipo)} />
                <Cell icon="cube-outline" label="Lot size" value={ipo.lotSize > 0 ? String(ipo.lotSize) : '—'} />
                <Cell icon="people-outline" label="Subs" value={formatTimes(subs)} />
                <Cell
                  icon="trending-up-outline"
                  label="Exp. premium"
                  value={ipo.gmp ? formatRupee(ipo.gmp.value) : '—'}
                  color={trend(ipo.gmp?.value)}
                />
                <Cell icon="business-outline" label="Issue size" value={formatIssueSize(ipo.issueSizeCr)} />
                <Cell
                  icon="wallet-outline"
                  label="Min. amount"
                  value={ipo.lotSize > 0 ? formatRupee(minInvestment(ipo)) : '—'}
                />
              </>
            )}
          </View>

          {showBar ? (
            <View style={[styles.barTrack, { backgroundColor: colors.cardAlt }]}>
              <View style={[styles.barFill, { width: `${barPct}%`, backgroundColor: colors.primary }]} />
            </View>
          ) : null}
        </View>

        {footer ? (
          <View style={[styles.footer, { backgroundColor: footer.bg }]}>
            <Text style={[styles.footerLeft, { color: footer.fg }]} numberOfLines={1}>
              {footer.left}
            </Text>
            {footer.right ? (
              <Text style={[styles.footerRight, { color: colors.textMuted }]} numberOfLines={1}>
                {footer.right}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  body: { padding: 12, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '700' },
  iconBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '800', lineHeight: 21 },
  tag: { fontSize: 11, fontWeight: '700' },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dateText: { fontSize: 12, fontWeight: '500' },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  chipText: { fontSize: 11, fontWeight: '700' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cell: { width: '33.333%', alignItems: 'center', paddingHorizontal: 2, gap: 3 },
  cellLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cellLabel: { fontSize: 10.5 },
  cellValue: { fontSize: 13.5, fontWeight: '800' },
  barTrack: { height: 5, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  footerLeft: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  footerRight: { fontSize: 10.5 },
});
