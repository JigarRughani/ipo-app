/**
 * Finds each company's real logo from its website and adds it to data/ipos.json as `logoUrl`.
 *
 * Runs after scripts/update-ipos.js (see .github/workflows/update-ipos.yml). It needs the `sharp`
 * image library to check that a logo really is visible on a white card (white-on-transparent logos
 * made for dark headers are skipped), so install it first: `npm install --no-save sharp`.
 *
 * Results are cached per website in data/logos.json, which update-ipos.js merges on later runs.
 * Logos set by hand in data/overrides.json always win. Never fails the workflow.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IPOS_FILE = path.join(ROOT, 'data', 'ipos.json');
const LOGOS_FILE = path.join(ROOT, 'data', 'logos.json');
const OVERRIDES_FILE = path.join(ROOT, 'data', 'overrides.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const RETRY_MISSING_AFTER_DAYS = 3;
const MAX_CANDIDATES = 5;
const NOT_THE_LOGO = /client|partner|footer|sponsor|payment|bank|award|certif|app-?store|play-?store|facebook|twitter|linkedin|instagram|youtube|whatsapp|banner|slider|hero/i;
const GENERIC_WORDS = new Set([
  'limited', 'india', 'indian', 'private', 'industries', 'technologies', 'technology', 'holdings',
  'company', 'group', 'corp', 'corporation', 'enterprises', 'systems', 'services', 'global', 'international',
]);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function absUrl(u, base) {
  try {
    return new URL(String(u).replace(/&amp;/g, '&'), base).href;
  } catch {
    return null;
  }
}

function nameTokens(name, website) {
  const words = String(name)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w));
  try {
    const host = new URL(website).hostname.replace(/^www\./, '').split('.')[0];
    if (host.length >= 4) words.push(host.toLowerCase());
  } catch {
    // ignore bad URL
  }
  return [...new Set(words)];
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}=["']([^"']*)["']`, 'i'));
  return m ? m[1] : '';
}

/** Candidate logo URLs from a home page, best first. */
function findCandidates(html, base, tokens) {
  const candidates = [];

  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o) => {
        if (!o || typeof o !== 'object') return;
        if (o.logo) {
          const l = typeof o.logo === 'string' ? o.logo : o.logo.url || o.logo.contentUrl;
          if (typeof l === 'string' && l) candidates.push({ url: absUrl(l, base), score: 10 });
        }
        for (const v of Object.values(o)) walk(v);
      };
      walk(JSON.parse(m[1]));
    } catch {
      // ignore broken JSON-LD
    }
  }

  const header = html.match(/<(header|nav)\b[\s\S]*?<\/\1>/i);
  const headerStart = header ? header.index : -1;
  const headerEnd = header ? header.index + header[0].length : -1;

  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = attr(tag, 'src') || attr(tag, 'data-src') || attr(tag, 'data-lazy-src');
    if (!src || src.startsWith('data:')) continue;
    const file = decodeURIComponent(src.split('?')[0].split('/').pop() || '');
    if (/\.(ico|gif)$/i.test(file) || NOT_THE_LOGO.test(file) || NOT_THE_LOGO.test(attr(tag, 'class'))) continue;
    const text = `${file} ${attr(tag, 'alt')} ${attr(tag, 'class')} ${attr(tag, 'id')} ${attr(tag, 'title')}`.toLowerCase();
    if (!/logo|brand/.test(text)) continue;
    const named = tokens.some((t) => text.includes(t));
    const inHeader = m.index >= headerStart && m.index < headerEnd;
    // A logo must either carry the company's name or sit in the page header/menu.
    if (!named && !inHeader) continue;
    candidates.push({ url: absUrl(src, base), score: (named ? 3 : 0) + (inHeader ? 2 : 0) + 1 });
  }

  const seen = new Set();
  return candidates
    .filter((c) => c.url && !seen.has(c.url) && seen.add(c.url))
    .map((c, i) => ({ ...c, order: i }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, MAX_CANDIDATES)
    .map((c) => c.url);
}

/** True if the image downloads, has a sensible shape and is clearly visible on a white background. */
async function isGoodLogo(sharp, url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
    if (!res.ok || !/^image\//i.test(res.headers.get('content-type') || '')) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3_000_000) return false;
    const img = sharp(buf, { density: 144 });
    const meta = await img.metadata();
    if (!meta.width || !meta.height) return false;
    const ratio = meta.width / meta.height;
    if (ratio < 0.5 || ratio > 8) return false;
    if (meta.format !== 'svg' && meta.width < 80) return false;
    const { data, info } = await sharp(buf, { density: 144 })
      .resize(128, 128, { fit: 'inside' })
      .flatten({ background: '#ffffff' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // Count pixels that clearly stand out from the white card. A white logo made for a dark header
    // flattens to (almost) pure white, so it has no such pixels and is skipped.
    let ink = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      const lowest = Math.min(data[i], data[i + 1], data[i + 2]);
      if (255 - lowest > 70) ink++;
    }
    return ink / (info.width * info.height) >= 0.03;
  } catch {
    return false;
  }
}

async function findLogo(sharp, ipo) {
  const res = await fetch(ipo.website, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return null;
  const html = (await res.text()).slice(0, 800000);
  const candidates = findCandidates(html, res.url, nameTokens(ipo.name, ipo.website));
  for (const url of candidates) {
    if (await isGoodLogo(sharp, url)) return url;
  }
  return null;
}

async function main() {
  let sharp;
  try {
    sharp = require('sharp');
  } catch {
    console.warn('Logos: sharp is not installed (npm install --no-save sharp). Skipping.');
    return;
  }

  const feed = readJson(IPOS_FILE, null);
  if (!feed || !Array.isArray(feed.ipos)) return;
  const cache = readJson(LOGOS_FILE, {});
  const overrides = readJson(OVERRIDES_FILE, {});
  const now = Date.now();
  let looked = 0;
  let found = 0;

  for (const ipo of feed.ipos) {
    if (!ipo.website) continue;
    const o = overrides[ipo.symbol] || overrides[ipo.id];
    if (o && o.logoUrl) continue;
    const entry = cache[ipo.website];
    const stale = entry && !entry.logoUrl && now - Date.parse(entry.checkedAt) > RETRY_MISSING_AFTER_DAYS * 864e5;
    if (!entry || stale) {
      looked++;
      let logoUrl = null;
      try {
        logoUrl = await findLogo(sharp, ipo);
      } catch (e) {
        console.warn(`Logo ${ipo.name}: ${e.message}`);
      }
      cache[ipo.website] = { logoUrl, checkedAt: new Date().toISOString() };
      if (logoUrl) found++;
    }
  }

  for (const ipo of feed.ipos) {
    const entry = ipo.website && cache[ipo.website];
    const o = overrides[ipo.symbol] || overrides[ipo.id];
    if (entry && entry.logoUrl && !(o && o.logoUrl)) ipo.logoUrl = entry.logoUrl;
  }

  fs.writeFileSync(LOGOS_FILE, JSON.stringify(cache, null, 2) + '\n');
  fs.writeFileSync(IPOS_FILE, JSON.stringify(feed, null, 2) + '\n');
  console.log(`Logos: looked up ${looked}, found ${found}, total with logo ${feed.ipos.filter((i) => i.logoUrl).length}`);
}

main().catch((e) => {
  console.warn(`Logos: FAILED - ${e.message}`);
});
