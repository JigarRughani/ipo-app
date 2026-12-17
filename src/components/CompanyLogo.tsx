import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Ipo } from '../types/ipo';
import { initials } from '../utils/ipo';

/** Host name from a website URL, without a "www." prefix. */
function hostOf(website?: string): string | undefined {
  const m = website?.trim().match(/^(?:https?:\/\/)?(?:www\.)?([^/?#\s]+)/i);
  return m ? m[1].toLowerCase() : undefined;
}

/**
 * Image sources to try, best first: the company's real logo (converted to a PNG by the free
 * images.weserv.nl proxy, because React Native cannot draw SVG logos), then the site icon.
 */
export function logoSources(ipo: Pick<Ipo, 'logoUrl' | 'iconUrl' | 'website'>): { uri: string; wide: boolean }[] {
  const proxy = (url: string, w: number, h: number) =>
    `https://images.weserv.nl/?url=${encodeURIComponent(url)}&output=png&w=${w}&h=${h}&fit=contain`;
  const sources: { uri: string; wide: boolean }[] = [];
  // The real logo is usually a wide wordmark, so it gets a wide box; icons stay square.
  if (ipo.logoUrl) sources.push({ uri: proxy(ipo.logoUrl, 400, 200), wide: true });
  if (ipo.iconUrl) sources.push({ uri: proxy(ipo.iconUrl, 256, 256), wide: false });
  const host = hostOf(ipo.website);
  if (host) {
    sources.push({ uri: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`, wide: false });
  }
  return sources;
}

/**
 * Company logo in a rounded square. Falls back to the site icon and then to the coloured initials
 * when there is no logo or it fails to load, so an IPO never shows a blank avatar.
 */
export function CompanyLogo({
  ipo,
  size,
  radius,
  bg,
  fg,
  fontSize,
}: {
  ipo: Pick<Ipo, 'name' | 'logoUrl' | 'iconUrl' | 'website'>;
  size: number;
  radius: number;
  /** Background of the initials fallback */
  bg: string;
  /** Text colour of the initials fallback */
  fg: string;
  fontSize: number;
}) {
  const sources = logoSources(ipo);
  const key = sources.map((s) => s.uri).join('|');
  const [failed, setFailed] = useState<{ key: string; count: number }>({ key: '', count: 0 });
  const tried = failed.key === key ? failed.count : 0;
  const current = sources[tried];
  const uri = current?.uri;
  const boxWidth = current?.wide ? Math.round(size * 2.2) : size;

  if (uri) {
    return (
      <View
        style={[styles.box, styles.logoBox, { width: boxWidth, height: size, borderRadius: radius }]}
      >
        <Image
          key={uri}
          source={{ uri }}
          onError={() => setFailed({ key, count: tried + 1 })}
          resizeMode="contain"
          accessibilityLabel={`${ipo.name} logo`}
          style={{ width: boxWidth - size * 0.14, height: size * 0.86 }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize, fontWeight: '800' }}>{initials(ipo.name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  logoBox: { backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.08)' },
});
