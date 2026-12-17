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
export function logoSources(ipo: Pick<Ipo, 'logoUrl' | 'website'>): string[] {
  const sources: string[] = [];
  if (ipo.logoUrl) {
    sources.push(
      `https://images.weserv.nl/?url=${encodeURIComponent(ipo.logoUrl)}&output=png&w=400&h=200&fit=contain`,
    );
  }
  const host = hostOf(ipo.website);
  if (host) sources.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`);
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
  ipo: Pick<Ipo, 'name' | 'logoUrl' | 'website'>;
  size: number;
  radius: number;
  /** Background of the initials fallback */
  bg: string;
  /** Text colour of the initials fallback */
  fg: string;
  fontSize: number;
}) {
  const sources = logoSources(ipo);
  const key = sources.join('|');
  const [failed, setFailed] = useState<{ key: string; count: number }>({ key: '', count: 0 });
  const tried = failed.key === key ? failed.count : 0;
  const uri = sources[tried];
  // A real company logo is usually a wide wordmark, so it gets a wider box. The small site icon stays square.
  const isWordmark = !!ipo.logoUrl && tried === 0;
  const boxWidth = isWordmark ? Math.round(size * 2.2) : size;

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
