import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IpoCard } from '../components/IpoCard';
import { PillTabs } from '../components/PillTabs';
import { Chip, Disclaimer, EmptyState } from '../components/ui';
import { useIpos } from '../hooks/useIpos';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import type { Ipo, IpoCategory, IpoStatus } from '../types/ipo';
import { formatDateTime, getStatus, listingGainPercent, parseDate } from '../utils/ipo';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Group = 'ACTIVE' | 'LISTED';
type ActiveStatus = Exclude<IpoStatus, 'LISTED'>;
type StatusChip = 'ALL' | ActiveStatus;
type ListedSort = 'LATEST' | 'GAIN';

const SECTION_ORDER: ActiveStatus[] = ['OPEN', 'UPCOMING', 'CLOSED'];
const SECTION_TITLE: Record<ActiveStatus, string> = {
  OPEN: 'Open now',
  UPCOMING: 'Upcoming',
  CLOSED: 'Closed, awaiting listing',
};

const time = (iso: string) => parseDate(iso).getTime();

function sortActive(status: ActiveStatus, list: Ipo[]): Ipo[] {
  const copy = [...list];
  if (status === 'OPEN') return copy.sort((a, b) => time(a.closeDate) - time(b.closeDate));
  if (status === 'UPCOMING') return copy.sort((a, b) => time(a.openDate) - time(b.openDate));
  return copy.sort((a, b) => time(b.closeDate) - time(a.closeDate));
}

interface IpoSection {
  status: ActiveStatus;
  count: number;
  data: Ipo[];
}

const SCREEN_TITLE: Record<IpoCategory, string> = {
  MAINBOARD: 'Mainboard IPOs',
  SME: 'SME IPOs',
};

/** IPO list for one category (Mainboard or SME): Active tab and Listed tab. */
export default function IpoListScreen({ category }: { category: IpoCategory }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { ipos, isLoading, isError, refetch, isRefetching, source, updatedAt } = useIpos();

  const [chip, setChip] = useState<StatusChip>('ALL');
  const [listedSort, setListedSort] = useState<ListedSort>('LATEST');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Pager-style tab change: both panes stay mounted and slide side by side, so nothing is
  // mounted or unmounted mid-animation (that was what made the swap look choppy).
  const [selected, setSelected] = useState<Group>('ACTIVE');
  const [paneWidth, setPaneWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(0)); // 0 = Active, 1 = Listed

  const switchGroup = (next: Group) => {
    if (next === selected) return;
    setSelected(next);
    progress.stopAnimation();
    Animated.timing(progress, {
      toValue: next === 'LISTED' ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const activeStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.2, 0] }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -paneWidth] }) }],
  };
  const listedStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.2, 1] }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [paneWidth, 0] }) }],
  };

  // IPOs matching the search text (before status grouping).
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inCategory = ipos.filter((ipo) => ipo.category === category);
    if (!q) return inCategory;
    return inCategory.filter((ipo) =>
      `${ipo.name} ${ipo.symbol ?? ''} ${ipo.sector ?? ''}`.toLowerCase().includes(q),
    );
  }, [ipos, query, category]);

  const byStatus = useMemo(() => {
    const map: Record<IpoStatus, Ipo[]> = { OPEN: [], UPCOMING: [], CLOSED: [], LISTED: [] };
    matches.forEach((ipo) => map[getStatus(ipo)].push(ipo));
    return map;
  }, [matches]);

  const activeCount = byStatus.OPEN.length + byStatus.UPCOMING.length + byStatus.CLOSED.length;

  const sections = useMemo<IpoSection[]>(
    () =>
      SECTION_ORDER.filter((s) => chip === 'ALL' || chip === s)
        .map((s) => {
          const sorted = sortActive(s, byStatus[s]);
          return { status: s, count: sorted.length, data: collapsed[s] ? [] : sorted };
        })
        .filter((s) => s.count > 0),
    [byStatus, chip, collapsed],
  );

  const listed = useMemo(() => {
    const list = [...byStatus.LISTED];
    if (listedSort === 'GAIN') {
      return list.sort((a, b) => (listingGainPercent(b) ?? -Infinity) - (listingGainPercent(a) ?? -Infinity));
    }
    return list.sort((a, b) => time(b.listingDate ?? b.openDate) - time(a.listingDate ?? a.openDate));
  }, [byStatus.LISTED, listedSort]);

  const open = (ipo: Ipo) => navigation.navigate('IpoDetail', { id: ipo.id, name: ipo.name });
  const refresh = (
    <RefreshControl
      refreshing={isRefetching}
      onRefresh={() => {
        refetch();
      }}
      tintColor={colors.primary}
    />
  );

  const groupTabs: { value: Group; label: string }[] = [
    { value: 'ACTIVE', label: `Active (${activeCount})` },
    { value: 'LISTED', label: `Listed (${byStatus.LISTED.length})` },
  ];

  const statusChips: { value: StatusChip; label: string }[] = [
    { value: 'ALL', label: 'All' },
    { value: 'OPEN', label: `Open ${byStatus.OPEN.length}` },
    { value: 'UPCOMING', label: `Upcoming ${byStatus.UPCOMING.length}` },
    { value: 'CLOSED', label: `Closed ${byStatus.CLOSED.length}` },
  ];

  const sourceNote =
    source === 'sample'
      ? 'Showing sample data'
      : updatedAt
        ? `Updated ${formatDateTime(updatedAt)}${
            source === 'cache' ? ' (offline)' : source === 'snapshot' ? ' (bundled)' : ''
          }`
        : '';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 12 }]}>
        <View>
          <Text style={[styles.title, { color: colors.headerText }]}>{SCREEN_TITLE[category]}</Text>
          <Text style={[styles.subtitle, { color: colors.headerMuted }]}>{sourceNote}</Text>
        </View>

        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.headerMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search IPO, symbol or sector"
            placeholderTextColor={colors.headerMuted}
            style={[styles.searchInput, { color: colors.headerText }]}
            autoCorrect={false}
          />
          {query ? (
            <Ionicons name="close-circle" size={18} color={colors.headerMuted} onPress={() => setQuery('')} />
          ) : null}
        </View>

        <PillTabs options={groupTabs} value={selected} onChange={switchGroup} />
      </View>

      <View style={styles.panes} onLayout={(e) => setPaneWidth(e.nativeEvent.layout.width)}>
        <Animated.View
          style={[styles.pane, activeStyle]}
          pointerEvents={selected === 'ACTIVE' ? 'auto' : 'none'}
        >
          <View style={styles.chips}>
            {statusChips.map((c) => (
              <Chip key={c.value} label={c.label} active={chip === c.value} onPress={() => setChip(c.value)} />
            ))}
          </View>
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : isError ? (
            <EmptyState icon="cloud-offline-outline" title="Couldn't load IPOs" message="Pull down to retry." />
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(i) => i.id}
              stickySectionHeadersEnabled
              renderItem={({ item }) => <IpoCard ipo={item} onPress={() => open(item)} />}
              renderSectionHeader={({ section }) => {
                const isCollapsed = !!collapsed[section.status];
                return (
                  <Pressable
                    onPress={() => setCollapsed((c) => ({ ...c, [section.status]: !c[section.status] }))}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !isCollapsed }}
                    style={[styles.sectionHeader, { backgroundColor: colors.background }]}
                  >
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      {SECTION_TITLE[section.status]}
                      <Text style={{ color: colors.textMuted, fontWeight: '600' }}>{`  ${section.count}`}</Text>
                    </Text>
                    <Ionicons name={isCollapsed ? 'chevron-forward' : 'chevron-down'} size={18} color={colors.textMuted} />
                  </Pressable>
                );
              }}
              contentContainerStyle={styles.list}
              refreshControl={refresh}
              ListEmptyComponent={
                <EmptyState icon="document-text-outline" title="No IPOs here" message="Nothing matches this filter right now." />
              }
              ListFooterComponent={<Disclaimer />}
            />
          )}
        </Animated.View>

        <Animated.View
          style={[styles.pane, listedStyle]}
          pointerEvents={selected === 'LISTED' ? 'auto' : 'none'}
        >
          <View style={styles.chips}>
            <Chip label="Latest" active={listedSort === 'LATEST'} onPress={() => setListedSort('LATEST')} />
            <Chip label="Top gain" active={listedSort === 'GAIN'} onPress={() => setListedSort('GAIN')} />
          </View>
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : isError ? (
            <EmptyState icon="cloud-offline-outline" title="Couldn't load IPOs" message="Pull down to retry." />
          ) : (
            <FlatList
              data={listed}
              keyExtractor={(i) => i.id}
              renderItem={({ item }) => <IpoCard ipo={item} onPress={() => open(item)} />}
              contentContainerStyle={styles.list}
              refreshControl={refresh}
              ListEmptyComponent={
                <EmptyState icon="document-text-outline" title="No listed IPOs" message="Nothing matches this filter right now." />
              }
              ListFooterComponent={<Disclaimer />}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  panes: { flex: 1, overflow: 'hidden' },
  pane: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 12 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  list: { paddingBottom: 24 },
});
