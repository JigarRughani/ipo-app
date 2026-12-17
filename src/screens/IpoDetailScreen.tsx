import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart, HBar } from '../components/Charts';
import { Badge, Card, Disclaimer, EmptyState, InfoRow, PrimaryButton, SectionTitle, Segmented } from '../components/ui';
import { AllotmentPanel } from '../components/AllotmentPanel';
import { useWatchlist } from '../context/WatchlistContext';
import { useIpo } from '../hooks/useIpos';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import {
  formatDate,
  formatDateTime,
  formatIssueSize,
  formatLotSize,
  formatPercent,
  formatPriceBand,
  formatRupee,
  formatTimes,
  getStatus,
  gmpPercent,
  listingGainPercent,
  minInvestment,
} from '../utils/ipo';

type Tab = 'OVERVIEW' | 'GMP' | 'FINANCIALS' | 'ALLOTMENT';
const TABS: { value: Tab; label: string }[] = [
  { value: 'OVERVIEW', label: 'Overview' },
  { value: 'GMP', label: 'GMP & Subs' },
  { value: 'FINANCIALS', label: 'Financials' },
  { value: 'ALLOTMENT', label: 'Allotment' },
];

const REC_TONE = { APPLY: 'success', NEUTRAL: 'warning', AVOID: 'danger' } as const;

async function openUrl(url?: string) {
  if (!url) return;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open link', url);
  }
}

export default function IpoDetailScreen() {
  const { colors } = useTheme();
  const route = useRoute<RouteProp<RootStackParamList, 'IpoDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { ipo, isLoading } = useIpo(route.params.id);
  const { isWatched, toggle } = useWatchlist();
  const [tab, setTab] = useState<Tab>('OVERVIEW');

  const watched = isWatched(route.params.id);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Ionicons
          name={watched ? 'star' : 'star-outline'}
          size={24}
          color={watched ? '#F5B301' : colors.textMuted}
          onPress={() => toggle(route.params.id)}
          accessibilityLabel={watched ? 'Remove from watchlist' : 'Add to watchlist'}
        />
      ),
    });
  }, [navigation, watched, colors.textMuted, toggle, route.params.id]);

  if (isLoading) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  if (!ipo) return <EmptyState icon="alert-circle-outline" title="IPO not found" />;

  const status = getStatus(ipo);
  const gmpPct = gmpPercent(ipo);
  const gain = listingGainPercent(ipo);
  const green = (n?: number) => (n === undefined ? colors.text : n >= 0 ? colors.success : colors.danger);
  const expectedListing = ipo.gmp ? ipo.priceBandMax + ipo.gmp.value : undefined;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.name, { color: colors.text }]}>{ipo.name}</Text>
      <View style={styles.badges}>
        <Badge label={status} tone={status === 'OPEN' ? 'success' : status === 'UPCOMING' ? 'info' : status === 'CLOSED' ? 'warning' : 'neutral'} />
        <Badge label={ipo.category === 'SME' ? 'SME' : 'Mainboard'} />
        <Badge label={ipo.exchange} />
        {ipo.recommendation ? <Badge label={ipo.recommendation} tone={REC_TONE[ipo.recommendation]} /> : null}
      </View>

      <Card style={styles.hero}>
        <View style={styles.heroRow}>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: colors.textMuted }]}>Price band</Text>
            <Text style={[styles.heroValue, { color: colors.text }]}>{formatPriceBand(ipo)}</Text>
          </View>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: colors.textMuted }]}>Min. investment</Text>
            <Text style={[styles.heroValue, { color: colors.text }]}>
              {ipo.lotSize > 0 ? formatRupee(minInvestment(ipo)) : '—'}
            </Text>
          </View>
        </View>
        <View style={styles.heroRow}>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: colors.textMuted }]}>
              {status === 'LISTED' ? 'Listing gain' : 'GMP'}
            </Text>
            <Text style={[styles.heroValue, { color: status === 'LISTED' ? green(gain) : green(ipo.gmp?.value) }]}>
              {status === 'LISTED'
                ? formatPercent(gain)
                : ipo.gmp
                  ? `${formatRupee(ipo.gmp.value)} (${formatPercent(gmpPct)})`
                  : '—'}
            </Text>
          </View>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: colors.textMuted }]}>Subscription</Text>
            <Text style={[styles.heroValue, { color: colors.text }]}>{formatTimes(ipo.subscription?.total)}</Text>
          </View>
        </View>
      </Card>

      <View style={{ marginTop: 14 }}>
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </View>

      {tab === 'OVERVIEW' && (
        <>
          <SectionTitle>IPO details</SectionTitle>
          <Card>
            <InfoRow label="Open date" value={formatDate(ipo.openDate)} />
            <InfoRow label="Close date" value={formatDate(ipo.closeDate)} />
            <InfoRow label="Allotment date" value={formatDate(ipo.allotmentDate)} />
            <InfoRow label="Refund date" value={formatDate(ipo.refundDate)} />
            <InfoRow label="Listing date" value={formatDate(ipo.listingDate)} />
            <InfoRow label="Lot size" value={formatLotSize(ipo.lotSize)} />
            <InfoRow label="Issue size" value={formatIssueSize(ipo.issueSizeCr)} />
            <InfoRow label="Issue type" value={ipo.issueType ?? '—'} />
            <InfoRow label="Face value" value={ipo.faceValue ? formatRupee(ipo.faceValue) : '—'} />
            <InfoRow label="Registrar" value={ipo.registrar ?? '—'} />
            <InfoRow label="Lead managers" value={ipo.leadManagers?.join(', ') ?? '—'} last />
          </Card>

          {ipo.about ? (
            <>
              <SectionTitle>About the company</SectionTitle>
              <Card>
                <Text style={[styles.body, { color: colors.text }]}>{ipo.about}</Text>
              </Card>
            </>
          ) : null}

          {ipo.objectives?.length ? (
            <>
              <SectionTitle>Objectives of the issue</SectionTitle>
              <Card>
                {ipo.objectives.map((o) => (
                  <Text key={o} style={[styles.bullet, { color: colors.text }]}>• {o}</Text>
                ))}
              </Card>
            </>
          ) : null}

          {ipo.strengths?.length ? (
            <>
              <SectionTitle>Strengths</SectionTitle>
              <Card>
                {ipo.strengths.map((o) => (
                  <Text key={o} style={[styles.bullet, { color: colors.success }]}>
                    + <Text style={{ color: colors.text }}>{o}</Text>
                  </Text>
                ))}
              </Card>
            </>
          ) : null}

          {ipo.risks?.length ? (
            <>
              <SectionTitle>Risks</SectionTitle>
              <Card>
                {ipo.risks.map((o) => (
                  <Text key={o} style={[styles.bullet, { color: colors.danger }]}>
                    − <Text style={{ color: colors.text }}>{o}</Text>
                  </Text>
                ))}
              </Card>
            </>
          ) : null}

          {ipo.rhpUrl ? (
            <View style={{ marginTop: 16 }}>
              <PrimaryButton title="Open RHP / Prospectus" icon="document-text-outline" onPress={() => openUrl(ipo.rhpUrl)} />
            </View>
          ) : null}
        </>
      )}

      {tab === 'GMP' && (
        <>
          <SectionTitle>Grey Market Premium</SectionTitle>
          {ipo.gmp ? (
            <Card>
              <InfoRow label="Current GMP" value={`${formatRupee(ipo.gmp.value)} (${formatPercent(gmpPct)})`} valueColor={green(ipo.gmp.value)} />
              <InfoRow label="Expected listing price" value={expectedListing !== undefined ? formatRupee(expectedListing) : '—'} />
              <InfoRow label="Last updated" value={formatDateTime(ipo.gmp.updatedAt)} />
              <InfoRow label="Source (unofficial)" value={ipo.gmp.source ?? '—'} last />
              {ipo.gmp.history.length > 1 ? (
                <View style={{ marginTop: 14 }}>
                  <Text style={[styles.chartTitle, { color: colors.textMuted }]}>GMP trend (₹)</Text>
                  <BarChart
                    data={ipo.gmp.history.map((h) => ({ label: h.date.slice(5), value: h.value }))}
                    format={(v) => `${v}`}
                    colorFor={(v) => (v >= 0 ? colors.success : colors.danger)}
                  />
                </View>
              ) : null}
            </Card>
          ) : (
            <EmptyState icon="trending-up-outline" title="GMP not available yet" />
          )}

          <SectionTitle>Subscription status</SectionTitle>
          {ipo.subscription ? (
            <Card>
              {(() => {
                const s = ipo.subscription!;
                const max = Math.max(s.qib, s.nii, s.retail, s.total, 1);
                return (
                  <>
                    <HBar label="QIB" value={s.qib} max={max} />
                    <HBar label="NII / HNI" value={s.nii} max={max} />
                    <HBar label="Retail" value={s.retail} max={max} />
                    <HBar label="Total" value={s.total} max={max} />
                    <Text style={[styles.updated, { color: colors.textMuted }]}>Updated {formatDateTime(s.updatedAt)}</Text>
                  </>
                );
              })()}
            </Card>
          ) : (
            <EmptyState icon="people-outline" title="Subscription data not available yet" />
          )}

          {status === 'LISTED' && ipo.listingPrice ? (
            <>
              <SectionTitle>Listing performance</SectionTitle>
              <Card>
                <InfoRow label="Issue price" value={formatRupee(ipo.priceBandMax)} />
                <InfoRow label="Listing price" value={formatRupee(ipo.listingPrice)} />
                <InfoRow label="Listing gain" value={formatPercent(gain)} valueColor={green(gain)} last />
              </Card>
            </>
          ) : null}
        </>
      )}

      {tab === 'FINANCIALS' && (
        <>
          <SectionTitle>Financials (₹ Cr)</SectionTitle>
          {ipo.financials?.length ? (
            <>
              <Card>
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
              </Card>
              <SectionTitle>Revenue</SectionTitle>
              <Card>
                <BarChart data={ipo.financials.map((f) => ({ label: f.year, value: f.revenue }))} format={(v) => v.toLocaleString('en-IN')} />
              </Card>
              <SectionTitle>Profit</SectionTitle>
              <Card>
                <BarChart
                  data={ipo.financials.map((f) => ({ label: f.year, value: f.profit }))}
                  format={(v) => v.toLocaleString('en-IN')}
                  colorFor={(v) => (v >= 0 ? colors.success : colors.danger)}
                />
              </Card>
            </>
          ) : (
            <EmptyState icon="bar-chart-outline" title="Financials not available" />
          )}
        </>
      )}

      {tab === 'ALLOTMENT' && (
        <AllotmentPanel ipo={ipo} />
      )}

      <Disclaimer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  name: { fontSize: 22, fontWeight: '800' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, marginBottom: 14 },
  hero: { gap: 14 },
  heroRow: { flexDirection: 'row', gap: 12 },
  heroCell: { flex: 1 },
  heroLabel: { fontSize: 12, marginBottom: 2 },
  heroValue: { fontSize: 16, fontWeight: '800' },
  body: { fontSize: 14, lineHeight: 21 },
  bullet: { fontSize: 14, lineHeight: 21, marginBottom: 4 },
  chartTitle: { fontSize: 12, marginBottom: 6 },
  updated: { fontSize: 11, marginTop: 2 },
  tableRow: { flexDirection: 'row', paddingVertical: 10 },
  th: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  td: { flex: 1, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  c1: { textAlign: 'left' },
});
