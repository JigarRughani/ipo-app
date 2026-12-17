import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdBanner } from '../components/AdBanner';
import { Disclaimer, EmptyState } from '../components/ui';
import { useNews } from '../hooks/useNews';
import { useTheme } from '../theme';
import type { NewsItem } from '../types/news';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '';
  const minutes = Math.max(0, Math.floor(diff / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

async function openArticle(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open link', url);
  }
}

function NewsRow({ item }: { item: NewsItem }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => openArticle(item.url)}
      accessibilityRole="link"
      accessibilityLabel={`${item.title}. ${item.source}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadow, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.headline, { color: colors.text }]} numberOfLines={3}>
        {item.title}
      </Text>
      <View style={styles.meta}>
        <Text style={[styles.source, { color: colors.primary }]} numberOfLines={1}>
          {item.source}
        </Text>
        <Text style={[styles.time, { color: colors.textMuted }]}>· {timeAgo(item.publishedAt)}</Text>
        <View style={styles.spacer} />
        <Ionicons name="open-outline" size={15} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

export default function NewsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { items, isLoading, isRefetching, refetch } = useNews();

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
      <Text style={[styles.title, { color: colors.text }]}>IPO News</Text>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <NewsRow item={item} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : (
            <EmptyState icon="newspaper-outline" title="No news yet" message="Pull down to refresh. IPO headlines appear here." />
          )
        }
        ListFooterComponent={
          items.length > 0 ? (
            <View style={styles.footer}>
              <AdBanner />
              <Disclaimer />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 12 },
  list: { paddingBottom: 24 },
  footer: { marginTop: 6 },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
    gap: 10,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  headline: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  source: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  time: { fontSize: 12 },
  spacer: { flex: 1 },
});
