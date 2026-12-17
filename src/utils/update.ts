import type { AppConfig } from '../types/appConfig';
import { compareVersions } from './version';

export type UpdateDecision =
  | { kind: 'none' }
  | { kind: 'optional' | 'force'; latestVersion: string; url: string; message: string };

/**
 * Decides whether this install must update (below minVersion), may update (below latestVersion),
 * or nothing. Anything missing or malformed means "no prompt", so a bad config never blocks users.
 */
export function decideUpdate(
  config: AppConfig | null,
  platform: string,
  currentVersion: string,
): UpdateDecision {
  const rules = platform === 'ios' ? config?.ios : platform === 'android' ? config?.android : undefined;
  if (!rules || !rules.updateUrl || !/^https?:\/\//i.test(rules.updateUrl)) return { kind: 'none' };

  const message = typeof config?.message === 'string' ? config.message : '';
  const belowMin = compareVersions(currentVersion, rules.minVersion);
  if (belowMin !== null && belowMin < 0) {
    return { kind: 'force', latestVersion: rules.latestVersion, url: rules.updateUrl, message };
  }
  const belowLatest = compareVersions(currentVersion, rules.latestVersion);
  if (belowLatest !== null && belowLatest < 0) {
    return { kind: 'optional', latestVersion: rules.latestVersion, url: rules.updateUrl, message };
  }
  return { kind: 'none' };
}
