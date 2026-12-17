import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IpoCard } from '../components/IpoCard';
import { EmptyState } from '../components/ui';
import { useWatchlist } from '../context/WatchlistContext';
import { useIpos } from '../hooks/useIpos';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

export default function WatchlistScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { ids } = useWatchlist();
  const { ipos } = useIpos();

  const items = useMemo(() => ipos.filter((i) => ids.includes(i.id)), [ipos, ids]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
      <Text style={[styles.title, { color: colors.text }]}>Watchlist</Text>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => (
          <IpoCard ipo={item} onPress={() => navigation.navigate('IpoDetail', { id: item.id, name: item.name })} />
        )}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="star-outline"
            title="No saved IPOs"
            message="Tap the star on any IPO to keep track of it here."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 12 },
  list: { paddingBottom: 24 },
});
