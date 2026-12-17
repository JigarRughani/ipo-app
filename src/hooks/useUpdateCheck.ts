import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { getAppConfig } from '../services/appConfigApi';
import { decideUpdate, type UpdateDecision } from '../utils/update';

const DISMISSED_KEY = 'update-dismissed-v1';
/** After "Later", the optional dialog stays hidden for this long (or until a newer version is released). */
const REMIND_AFTER_MS = 24 * 60 * 60 * 1000;

interface Dismissed {
  version: string;
  at: number;
}

async function wasDismissedRecently(version: string): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(DISMISSED_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Dismissed;
    return saved.version === version && Date.now() - saved.at < REMIND_AFTER_MS;
  } catch {
    return false;
  }
}

/** Checks data/app-config.json once when the app starts and says whether an update prompt is due. */
export function useUpdateCheck() {
  const [decision, setDecision] = useState<UpdateDecision>({ kind: 'none' });

  useEffect(() => {
    let alive = true;
    (async () => {
      const current = Constants.expoConfig?.version;
      if (!current) return;
      const config = await getAppConfig();
      const next = decideUpdate(config, Platform.OS, current);
      if (next.kind === 'optional' && (await wasDismissedRecently(next.latestVersion))) return;
      if (alive) setDecision(next);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  /** "Later" on the optional dialog. A forced update can't be dismissed. */
  const dismiss = useCallback(() => {
    setDecision((d) => {
      if (d.kind === 'optional') {
        const saved: Dismissed = { version: d.latestVersion, at: Date.now() };
        AsyncStorage.setItem(DISMISSED_KEY, JSON.stringify(saved)).catch(() => {});
        return { kind: 'none' };
      }
      return d;
    });
  }, []);

  return { decision, dismiss };
}
