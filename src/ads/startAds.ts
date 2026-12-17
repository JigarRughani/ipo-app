import { getAdsModule } from './adsModule';

let started: Promise<boolean> | null = null;

/**
 * Gather consent, then initialise the Google Mobile Ads SDK. Runs once; every caller gets the
 * same promise. Resolves to true when ads may be requested.
 */
export function startAds(): Promise<boolean> {
  if (!started) {
    started = (async () => {
      const ads = getAdsModule();
      if (!ads) return false;
      try {
        const { canRequestAds } = await ads.AdsConsent.gatherConsent();
        if (!canRequestAds) return false;
        await ads.default().initialize();
        return true;
      } catch {
        return false;
      }
    })();
  }
  return started;
}
