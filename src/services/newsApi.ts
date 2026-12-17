import AsyncStorage from '@react-native-async-storage/async-storage';
import snapshotJson from '../../data/news.json';
import { FETCH_TIMEOUT_MS, NEWS_URL } from '../config';
import type { NewsFeed } from '../types/news';

const CACHE_KEY = 'news-feed-cache-v1';

function isNewsFeed(value: unknown): value is NewsFeed {
  return !!value && typeof value === 'object' && Array.isArray((value as NewsFeed).items);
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

async function readCache(): Promise<NewsFeed | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isNewsFeed(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Load the news feed: remote, then cached copy, then the copy bundled at build time. */
export async function getNewsFeed(): Promise<NewsFeed> {
  if (NEWS_URL) {
    try {
      const res = await fetchWithTimeout(`${NEWS_URL}?t=${Date.now()}`, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!isNewsFeed(json)) throw new Error('Invalid news format');
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(json)).catch(() => {});
      return json;
    } catch {
      const cached = await readCache();
      if (cached) return cached;
    }
  }
  const snapshot = snapshotJson as unknown;
  return isNewsFeed(snapshot) ? snapshot : { updatedAt: '', items: [] };
}
