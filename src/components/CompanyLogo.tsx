import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Ipo } from '../types/ipo';
import { initials } from '../utils/ipo';

/** Host name from a website URL, without a "www." prefix. */
function hostOf(website?: string): string | undefined {
  const m = website?.trim().match(/^(?:https?:\/\/)?(?:www\.)?([^/?#\s]+)/i);
  return m ? m[1].toLowerCase() : undefined;
}

/** Where to load the logo from, or undefined when we know nothing about the company's website. */
export function logoUri(ipo: Pick<Ipo, 'logoUrl' | 'website'>): string | undefined {
  if (ipo.logoUrl) return ipo.logoUrl;
  const host = hostOf(ipo.website);
  return host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128` : undefined;
}

/**
 * Company logo in a rounded square. Falls back to the coloured initials when there is no logo
 * or it fails to load, so an IPO never shows a blank avatar.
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
  const uri = logoUri(ipo);
  const [failedUri, setFailedUri] = useState<string | undefined>();
  const showLogo = !!uri && failedUri !== uri;

  if (showLogo) {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: '#FFFFFF' }, styles.logoBorder]}>
        <Image
          source={{ uri }}
          onError={() => setFailedUri(uri)}
          resizeMode="contain"
          accessibilityLabel={`${ipo.name} logo`}
          style={{ width: size * 0.64, height: size * 0.64 }}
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
  logoBorder: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.08)' },
});
