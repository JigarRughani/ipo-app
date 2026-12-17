import AsyncStorage from '@react-native-async-storage/async-storage';
import snapshotJson from '../../data/ipos.json';
import { BUNDLED_SOURCE, DATA_URL, FETCH_TIMEOUT_MS } from '../config';
import { buildSampleFeed } from '../data/sampleData';
import type { IpoFeed } from '../types/ipo';

const CACHE_KEY = 'ipo-feed-cache-v1';

export type FeedSource = 'remote' | 'cache' | 'snapshot' | 'sample';

export interface FeedResult {
  feed: IpoFeed;
  source: FeedSource;
}

function isFeed(value: unknown): value is IpoFeed {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray((value as IpoFeed).ipos)
  );
}

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readCache(): Promise<IpoFeed | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isFeed(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Load the IPO feed.
 *  1. If DATA_URL is configured, fetch it (and cache it for offline use).
 *  2. On failure fall back to the cached copy.
 *  3. Finally fall back to the bundled sample data.
 */
export async function getIpoFeed(): Promise<FeedResult> {
  if (DATA_URL) {
    try {
      const res = await fetchWithTimeout(`${DATA_URL}?t=${Date.now()}`, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!isFeed(json)) throw new Error('Invalid feed format');
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(json)).catch(() => {});
      return { feed: json, source: 'remote' };
    } catch {
      const cached = await readCache();
      if (cached) return { feed: cached, source: 'cache' };
    }
  }
  const snapshot = snapshotJson as unknown;
  if (BUNDLED_SOURCE === 'snapshot' && isFeed(snapshot) && snapshot.ipos.length > 0) {
    return { feed: snapshot, source: 'snapshot' };
  }
  return { feed: buildSampleFeed(), source: 'sample' };
}
