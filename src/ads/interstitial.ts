import type { InterstitialAd } from 'react-native-google-mobile-ads';
import { ADMOB_INTERSTITIAL_UNIT_ID } from '../config';
import { getAdsModule } from './adsModule';
import { startAds } from './startAds';

/** An interstitial is shown after every Nth IPO detail screen the user leaves. */
const SHOW_EVERY_N_DETAIL_VIEWS = 3;

let ad: InterstitialAd | null = null;
let loaded = false;
let requesting = false;
let preparing = false;
let detailViews = 0;

function requestAd() {
  if (!ad || loaded || requesting) return;
  requesting = true;
  ad.load();
}

async function prepare() {
  if (preparing) return;
  if (ad) {
    requestAd();
    return;
  }
  preparing = true;
  try {
    if (!(await startAds())) return;
    const ads = getAdsModule();
    if (!ads) return;
    const { InterstitialAd: Interstitial, AdEventType, TestIds } = ads;
    const created = Interstitial.createForAdRequest(ADMOB_INTERSTITIAL_UNIT_ID || TestIds.INTERSTITIAL);
    created.addAdEventListener(AdEventType.LOADED, () => {
      loaded = true;
      requesting = false;
    });
    created.addAdEventListener(AdEventType.ERROR, () => {
      loaded = false;
      requesting = false;
    });
    created.addAdEventListener(AdEventType.CLOSED, () => {
      loaded = false;
      requestAd();
    });
    ad = created;
    requestAd();
  } finally {
    preparing = false;
  }
}

/** Start loading an interstitial in the background so it is ready when needed. */
export function prepareInterstitial(): void {
  prepare().catch(() => {});
}

/**
 * Call when the user leaves an IPO detail screen. Every Nth time, shows the interstitial if
 * one is loaded; otherwise does nothing (the user is never made to wait for an ad).
 */
export function onDetailScreenClosed(): void {
  detailViews += 1;
  if (detailViews % SHOW_EVERY_N_DETAIL_VIEWS !== 0) return;
  if (!ad || !loaded) return;
  loaded = false;
  ad.show().catch(() => {});
}
