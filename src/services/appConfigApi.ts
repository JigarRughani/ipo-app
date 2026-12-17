import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_CONFIG_URL } from '../config';
import type { AppConfig } from '../types/appConfig';

const CACHE_KEY = 'app-config-cache-v1';
const TIMEOUT_MS = 8000;

function isAppConfig(value: unknown): value is AppConfig {
  return !!value && typeof value === 'object';
}

/**
 * Update rules: from the network, otherwise the last copy we saw (so a force update still applies
 * offline once it has been seen), otherwise null = no update prompts. Never throws.
 */
export async function getAppConfig(): Promise<AppConfig | null> {
  if (!APP_CONFIG_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${APP_CONFIG_URL}?t=${Date.now()}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: unknown = await res.json();
    if (!isAppConfig(json)) throw new Error('Invalid config');
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(json)).catch(() => {});
    return json;
  } catch {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      const cached: unknown = raw ? JSON.parse(raw) : null;
      return isAppConfig(cached) ? cached : null;
    } catch {
      return null;
    }
  } finally {
    clearTimeout(timer);
  }
}
