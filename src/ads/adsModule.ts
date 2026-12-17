import type * as AdsLib from 'react-native-google-mobile-ads';

export type AdsModule = typeof AdsLib;

let cached: AdsModule | null | undefined;

/**
 * The AdMob library has native code. If the installed app was built before it was added
 * (or runs somewhere without it), loading it fails. Return null instead of crashing the app.
 */
export function getAdsModule(): AdsModule | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('react-native-google-mobile-ads') as AdsModule;
  } catch {
    cached = null;
  }
  return cached;
}
