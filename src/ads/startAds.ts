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
        try {
          const { canRequestAds } = await ads.AdsConsent.gatherConsent();
          if (!canRequestAds) return false;
        } catch (e) {
          // Typically "no consent form configured for this app ID": create a GDPR message in
          // AdMob > Privacy & messaging. While developing we still show Google's test ads.
          console.warn('Ads: consent step failed:', e);
          if (!__DEV__) return false;
        }
        await ads.default().initialize();
        return true;
      } catch (e) {
        console.warn('Ads: could not start:', e);
        return false;
      }
    })();
  }
  return started;
}
