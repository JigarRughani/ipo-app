import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onDetailScreenClosed, prepareInterstitial } from '../ads/interstitial';
import { AdBanner } from '../components/AdBanner';
import { AllotmentPanel } from '../components/AllotmentPanel';
import { BarChart } from '../components/Charts';
import { CompanyLogo } from '../components/CompanyLogo';
import { countdown, statusPill } from '../components/IpoCard';
import { IpoTimeline } from '../components/IpoTimeline';
import { ProfitCalculator } from '../components/ProfitCalculator';
import { Card, DisclaimerList, EmptyState, InfoRow, PrimaryButton } from '../components/ui';
import { useWatchlist } from '../context/WatchlistContext';
import { useIpo } from '../hooks/useIpos';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import {
  buildShareText,
  formatDateTime,
  formatIssueSize,
  formatPercent,
  formatPriceBand,
  formatRupee,
  formatTime,
  getStatus,
  gmpPercent,
  listingGainPercent,
  minInvestment,
} from '../utils/ipo';

async function openUrl(url?: string) {
  if (!url) return;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open link', url);
  }
}

/** "+₹1,248" / "-₹87" */
function signedRupee(value: number, fractionDigits = 0): string {
  return `${value > 0 ? '+' : ''}${formatRupee(value, fractionDigits)}`;
}

function CardTitle({ title, right }: { title: string; right?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.cardTitleRow}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
      {right ? <Text style={[styles.cardTitleRight, { color: colors.textMuted }]}>{right}</Text> : null}
    </View>
  );
}

function HeaderButton({
  icon,
  label,
  onPress,
  color = '#FFFFFF',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.headerBtn, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  );
}

function Metric({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.metricValue, { color: color ?? colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? <Text style={[styles.metricSub, { color: color ?? colors.textMuted }]}>{sub}</Text> : null}
    </View>
  );
}

function BarRow({
  label,
  value,
  max,
  color,
  valueText,
  valueColor,
  labelWidth = 66,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  valueText: string;
  valueColor?: string;
  labelWidth?: number;
}) {
  const { colors } = useTheme();
  const pct = Math.max(2, Math.min(100, (value / Math.max(max, 0.0001)) * 100));
  return (
    <View style={styles.barRow}>
      <Text style={[styles.barLabel, { color: colors.textMuted, width: labelWidth }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.barTrack, { backgroundColor: colors.cardAlt }]}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: 999, backgroundColor: color }} />
      </View>
      <Text style={[styles.barValue, { color: valueColor ?? colors.text }]} numberOfLines={1}>
        {valueText}
      </Text>
    </View>
  );
}

export default function IpoDetailScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<RootStackParamList, 'IpoDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { ipo, isLoading } = useIpo(route.params.id);
  const { isWatched, toggle } = useWatchlist();
  const watched = isWatched(route.params.id);

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
  };

  // Load an interstitial while the user reads, and offer it (every few views) after they leave.
  useEffect(() => {
    prepareInterstitial();
    return onDetailScreenClosed;
  }, []);

  if (isLoading || !ipo) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={styles.plainTop}>
          <Pressable onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
        </View>
        {isLoading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
        ) : (
          <>
            <EmptyState icon="alert-circle-outline" title="IPO not found" />
            <View style={{ paddingHorizontal: 16 }}>
              <PrimaryButton title="Go back" onPress={goBack} />
            </View>
          </>
        )}
      </View>
    );
  }

  const status = getStatus(ipo);
  const listed = status === 'LISTED';
  const gmpPct = gmpPercent(ipo);
  const gain = listingGainPercent(ipo);
  const pill = statusPill(ipo, status);
  const chip = countdown(ipo, status);
  const tone = (n?: number) => (n === undefined ? colors.text : n >= 0 ? colors.success : colors.danger);

  const subtitle = [ipo.category === 'SME' ? 'SME' : 'Mainboard', ipo.exchange, ipo.issueType].filter(Boolean).join(' · ');

  const lot = ipo.lotSize;
  const gmpValue = ipo.gmp?.value;
  const sub = ipo.subscription;
  const hasCategories = !!sub && (sub.qib > 0 || sub.nii > 0 || sub.retail > 0);
  const subMax = sub ? Math.max(sub.qib, sub.nii, sub.retail, sub.total, 1) : 1;

  const history = ipo.gmp?.history.slice(-7) ?? [];

  const details: [string, string][] = (
    [
      ['Issue size', ipo.issueSizeCr ? formatIssueSize(ipo.issueSizeCr) : ''],
      ['Lot size', lot > 0 ? `${lot} shares` : ''],
      ['Issue type', ipo.issueType ?? ''],
      ['Exchange', ipo.exchange],
      ['Sector', ipo.sector ?? ''],
      ['Face value', ipo.faceValue ? formatRupee(ipo.faceValue) : ''],
      ['Registrar', ipo.registrar ?? ''],
      ['Lead managers', ipo.leadManagers?.join(', ') ?? ''],
    ] as [string, string][]
  ).filter(([, v]) => !!v);

  const share = () => {
    Share.share({ message: buildShareText(ipo) }).catch(() => {});
  };

  const cardStyle = [styles.card, { shadowColor: colors.shadow }];

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 8 }]}>
          <View style={styles.topRow}>
            <HeaderButton icon="arrow-back" label="Back" onPress={goBack} />
            <View style={styles.topActions}>
              <HeaderButton icon="share-social-outline" label="Share" onPress={share} />
              <HeaderButton
                icon={watched ? 'star' : 'star-outline'}
                label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
                onPress={() => toggle(ipo.id)}
                color={watched ? '#F5B301' : '#FFFFFF'}
              />
            </View>
          </View>

          <View style={styles.identity}>
            <CompanyLogo ipo={ipo} size={50} radius={14} bg="#FFFFFF" fg={colors.header} fontSize={18} />
            <View style={styles.identityText}>
              <Text style={[styles.name, { color: colors.headerText }]}>{ipo.name}</Text>
              <Text style={[styles.subtitle, { color: colors.headerMuted }]} numberOfLines={2}>
                {subtitle}
              </Text>
            </View>
          </View>

          <View style={styles.chips}>
            <View style={[styles.headerChip, { backgroundColor: '#FFFFFF' }]}>
              <Text style={[styles.headerChipText, { color: colors.header }]}>{pill.label}</Text>
            </View>
            {chip ? (
              <View style={[styles.headerChip, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                <Text style={[styles.headerChipText, { color: '#FFFFFF' }]}>{chip.label}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.body}>
          <Card style={cardStyle}>
            <View style={styles.metrics}>
              {listed ? (
                <>
                  <Metric label="Issue price" value={formatRupee(ipo.priceBandMax)} />
                  <Metric
                    label="Listed at"
                    value={ipo.listingPrice ? formatRupee(ipo.listingPrice, Number.isInteger(ipo.listingPrice) ? 0 : 2) : '—'}
                  />
                  <Metric label="Listing gain" value={formatPercent(gain)} color={gain === undefined ? undefined : tone(gain)} />
                </>
              ) : (
                <>
                  <Metric label="Price band" value={formatPriceBand(ipo)} />
                  <Metric label="Min. investment" value={lot > 0 ? formatRupee(minInvestment(ipo)) : '—'} />
                  <Metric
                    label="GMP"
                    value={gmpValue !== undefined ? formatRupee(gmpValue, Number.isInteger(gmpValue) ? 0 : 1) : '—'}
                    sub={gmpValue !== undefined ? formatPercent(gmpPct) : undefined}
                    color={gmpValue !== undefined ? tone(gmpValue) : undefined}
                  />
                </>
              )}
            </View>
          </Card>

          <Card style={cardStyle}>
            <CardTitle title="Timeline" />
            <IpoTimeline ipo={ipo} />
          </Card>

          {!listed && lot > 0 ? (
            <Card style={cardStyle}>
              <CardTitle title="Profit calculator" right="Estimate" />
              <ProfitCalculator ipo={ipo} />
            </Card>
          ) : null}

          {listed && ipo.listingPrice ? (
            <Card style={cardStyle}>
              <CardTitle title="Listing result" right="Per share" />
              <View style={{ gap: 10 }}>
                <BarRow
                  label="Issue price"
                  value={ipo.priceBandMax}
                  max={Math.max(ipo.priceBandMax, ipo.listingPrice)}
                  color={colors.textMuted}
                  valueText={formatRupee(ipo.priceBandMax)}
                  labelWidth={78}
                />
                <BarRow
                  label="Listed at"
                  value={ipo.listingPrice}
                  max={Math.max(ipo.priceBandMax, ipo.listingPrice)}
                  color={tone(gain)}
                  valueText={formatRupee(ipo.listingPrice, Number.isInteger(ipo.listingPrice) ? 0 : 2)}
                  valueColor={tone(gain)}
                  labelWidth={78}
                />
              </View>
              <Text style={[styles.note, { color: colors.textMuted, borderTopColor: colors.border }]}>
                {lot > 0
                  ? `If you applied for 1 lot of ${lot} shares: about ${signedRupee(
                      Math.round((ipo.listingPrice - ipo.priceBandMax) * lot),
                    )} at the listing price, before charges. `
                  : ''}
                Past listing performance does not indicate future results.
              </Text>
            </Card>
          ) : null}

          {status !== 'UPCOMING' ? (
            <Card style={cardStyle}>
              <CardTitle title="Subscription" right={sub ? `${listed ? 'Final · ' : 'Updated '}${formatTime(sub.updatedAt)}` : undefined} />
              {sub && (hasCategories || sub.total > 0) ? (
                <View style={{ gap: 10 }}>
                  {hasCategories ? (
                    <>
                      <BarRow label="QIB" value={sub.qib} max={subMax} color={colors.primary} valueText={`${sub.qib.toFixed(2)}x`} />
                      <BarRow label="NII / HNI" value={sub.nii} max={subMax} color={colors.primary} valueText={`${sub.nii.toFixed(2)}x`} />
                      <BarRow label="Retail" value={sub.retail} max={subMax} color={colors.primary} valueText={`${sub.retail.toFixed(2)}x`} />
                    </>
                  ) : null}
                  <BarRow label="Total" value={sub.total} max={subMax} color={colors.header} valueText={`${sub.total.toFixed(2)}x`} />
                </View>
              ) : (
                <Text style={[styles.muted, { color: colors.textMuted }]}>Subscription numbers are not reported for this IPO yet.</Text>
              )}
            </Card>
          ) : null}

          {!listed && ipo.gmp ? (
            <Card style={cardStyle}>
              <CardTitle title="GMP trend" right="₹ per share" />
              {history.length > 1 ? (
                <BarChart
                  data={history.map((h) => ({ label: h.date.slice(5), value: h.value }))}
                  height={70}
                  format={(v) => `${v}`}
                  colorFor={(v) => (v >= 0 ? colors.success : colors.danger)}
                />
              ) : (
                <Text style={[styles.muted, { color: colors.textMuted }]}>
                  The trend chart appears once there are two or more days of GMP data.
                </Text>
              )}
              <Text style={[styles.note, { color: colors.textMuted, borderTopColor: colors.border }]}>
                Last updated {formatDateTime(ipo.gmp.updatedAt)}. GMP is a grey-market price. It is not recognised or
                verified by SEBI, NSE or BSE.
              </Text>
            </Card>
          ) : null}

          {details.length > 0 ? (
            <Card style={cardStyle}>
              <CardTitle title="Details" />
              {details.map(([label, value], i) => (
                <InfoRow key={label} label={label} value={value} last={i === details.length - 1} />
              ))}
            </Card>
          ) : null}

          {ipo.about ? (
            <Card style={cardStyle}>
              <CardTitle title="About the company" />
              <Text style={[styles.body14, { color: colors.text }]}>{ipo.about}</Text>
            </Card>
          ) : null}

          {ipo.objectives?.length ? (
            <Card style={cardStyle}>
              <CardTitle title="Objectives of the issue" />
              {ipo.objectives.map((o) => (
                <Text key={o} style={[styles.body14, { color: colors.text }]}>
                  • {o}
                </Text>
              ))}
            </Card>
          ) : null}

          {ipo.strengths?.length || ipo.risks?.length ? (
            <Card style={cardStyle}>
              {ipo.strengths?.length ? (
                <>
                  <CardTitle title="Strengths" />
                  {ipo.strengths.map((o) => (
                    <Text key={o} style={[styles.body14, { color: colors.success }]}>
                      + <Text style={{ color: colors.text }}>{o}</Text>
                    </Text>
                  ))}
                </>
              ) : null}
              {ipo.risks?.length ? (
                <>
                  <CardTitle title="Risks" />
                  {ipo.risks.map((o) => (
                    <Text key={o} style={[styles.body14, { color: colors.danger }]}>
                      − <Text style={{ color: colors.text }}>{o}</Text>
                    </Text>
                  ))}
                </>
              ) : null}
            </Card>
          ) : null}

          {ipo.financials?.length ? (
            <Card style={cardStyle}>
              <CardTitle title="Financials" right="₹ Cr" />
              <View style={styles.tableRow}>
                <Text style={[styles.th, styles.c1, { color: colors.textMuted }]}>Year</Text>
                <Text style={[styles.th, { color: colors.textMuted }]}>Revenue</Text>
                <Text style={[styles.th, { color: colors.textMuted }]}>Profit</Text>
                <Text style={[styles.th, { color: colors.textMuted }]}>Assets</Text>
              </View>
              {ipo.financials.map((f) => (
                <View key={f.year} style={[styles.tableRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Text style={[styles.td, styles.c1, { color: colors.text }]}>{f.year}</Text>
                  <Text style={[styles.td, { color: colors.text }]}>{f.revenue.toLocaleString('en-IN')}</Text>
                  <Text style={[styles.td, { color: colors.text }]}>{f.profit.toLocaleString('en-IN')}</Text>
                  <Text style={[styles.td, { color: colors.text }]}>{f.assets.toLocaleString('en-IN')}</Text>
                </View>
              ))}
              {ipo.financials.length > 1 ? (
                <>
                  <Text style={[styles.chartTitle, { color: colors.textMuted }]}>Revenue</Text>
                  <BarChart
                    data={ipo.financials.map((f) => ({ label: f.year, value: f.revenue }))}
                    format={(v) => v.toLocaleString('en-IN')}
                  />
                  <Text style={[styles.chartTitle, { color: colors.textMuted }]}>Profit</Text>
                  <BarChart
                    data={ipo.financials.map((f) => ({ label: f.year, value: f.profit }))}
                    format={(v) => v.toLocaleString('en-IN')}
                    colorFor={(v) => (v >= 0 ? colors.success : colors.danger)}
                  />
                </>
              ) : null}
            </Card>
          ) : null}

          {status === 'CLOSED' || status === 'LISTED' ? (
            <View>
              <AllotmentPanel ipo={ipo} showTimeline={false} />
            </View>
          ) : null}

          {ipo.rhpUrl ? <PrimaryButton title="Open RHP / Prospectus" icon="document-text-outline" onPress={() => openUrl(ipo.rhpUrl)} /> : null}

          <AdBanner small />

          <Card style={cardStyle}>
            <CardTitle title="Disclaimer" />
            <DisclaimerList />
          </Card>
        </View>
      </ScrollView>

      <View
        style={[
          styles.cta,
          { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        <Pressable
          onPress={share}
          accessibilityRole="button"
          style={({ pressed }) => [styles.ctaBtn, { backgroundColor: colors.cardAlt, opacity: pressed ? 0.8 : 1 }]}
        >
          <Ionicons name="share-social-outline" size={18} color={colors.primary} />
          <Text style={[styles.ctaText, { color: colors.primary }]}>Share</Text>
        </Pressable>
        <Pressable
          onPress={() => toggle(ipo.id)}
          accessibilityRole="button"
          accessibilityState={{ selected: watched }}
          style={({ pressed }) => [styles.ctaBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name={watched ? 'star' : 'star-outline'} size={18} color={colors.primaryText} />
          <Text style={[styles.ctaText, { color: colors.primaryText }]}>{watched ? 'In watchlist' : 'Add to watchlist'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  plainTop: { paddingHorizontal: 16, paddingVertical: 8 },
  header: { paddingHorizontal: 14, paddingBottom: 52, gap: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identityText: { flex: 1 },
  name: { fontSize: 19, fontWeight: '800', lineHeight: 24 },
  subtitle: { fontSize: 12, marginTop: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  headerChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  headerChipText: { fontSize: 11, fontWeight: '700' },
  body: { paddingHorizontal: 12, marginTop: -36, gap: 12 },
  card: {
    borderRadius: 18,
    gap: 12,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800' },
  cardTitleRight: { fontSize: 11, fontWeight: '600' },
  metrics: { flexDirection: 'row', gap: 6 },
  metric: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 10.5 },
  metricValue: { fontSize: 16, fontWeight: '800', marginTop: 3 },
  metricSub: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  note: { fontSize: 11, lineHeight: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  muted: { fontSize: 13, lineHeight: 19 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { fontSize: 12 },
  barTrack: { flex: 1, height: 8, borderRadius: 999, overflow: 'hidden' },
  barValue: { width: 62, textAlign: 'right', fontSize: 12, fontWeight: '800' },
  body14: { fontSize: 14, lineHeight: 21 },
  chartTitle: { fontSize: 12, marginTop: 6 },
  tableRow: { flexDirection: 'row', paddingVertical: 10 },
  th: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  td: { flex: 1, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  c1: { textAlign: 'left' },
  cta: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  ctaBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  ctaText: { fontSize: 14, fontWeight: '800' },
});
