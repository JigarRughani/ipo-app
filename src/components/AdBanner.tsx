import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getAdsModule } from '../ads/adsModule';
import { startAds } from '../ads/startAds';
import { ADMOB_BANNER_UNIT_ID } from '../config';

/**
 * One AdMob banner. Renders nothing until consent is handled and the SDK is ready, and
 * collapses again if no ad can be loaded, so it never leaves an empty gap.
 * (The web preview uses AdBanner.web.tsx, which renders nothing.)
 */
export function AdBanner({ small = false }: { small?: boolean }) {
  const [state, setState] = useState<'waiting' | 'show' | 'hide'>('waiting');

  useEffect(() => {
    let alive = true;
    startAds().then((ok) => {
      if (alive) setState(ok ? 'show' : 'hide');
    });
    return () => {
      alive = false;
    };
  }, []);

  const ads = getAdsModule();
  if (state !== 'show' || !ads) return null;

  const { BannerAd, BannerAdSize, TestIds } = ads;
  return (
    <View style={small ? styles.wrapInline : styles.wrap}>
      <BannerAd
        unitId={ADMOB_BANNER_UNIT_ID || TestIds.BANNER}
        size={small ? BannerAdSize.BANNER : BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setState('hide')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginBottom: 12 },
  // Inside a column that already has a gap between its children.
  wrapInline: { alignItems: 'center' },
});
