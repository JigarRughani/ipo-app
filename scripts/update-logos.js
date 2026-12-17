/**
 * Finds each company's real logo from its website and adds it to data/ipos.json.
 *   logoUrl - the company logo (usually a wide wordmark)
 *   iconUrl - when no logo is found, the site's large square home-screen icon (much sharper than a favicon)
 *
 * Runs after scripts/update-ipos.js (see .github/workflows/update-ipos.yml). It needs the `sharp`
 * image library to check that an image really is visible on a white card (white-on-transparent logos
 * made for dark headers are skipped), so install it first: `npm install --no-save sharp`.
 *
 * Results are cached per website in data/logos.json, which update-ipos.js merges on later runs.
 * Logos set by hand in data/overrides.json always win. Never fails the workflow.
 *
 * Usage: node scripts/update-logos.js [--verbose]   (verbose prints why each company got its result)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IPOS_FILE = path.join(ROOT, 'data', 'ipos.json');
const LOGOS_FILE = path.join(ROOT, 'data', 'logos.json');
const OVERRIDES_FILE = path.join(ROOT, 'data', 'overrides.json');

const CACHE_VERSION = 2; // bump to look every site up again after improving the search
const VERBOSE = process.argv.includes('--verbose');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const RETRY_MISSING_AFTER_DAYS = 3;
const MAX_CANDIDATES = 6;
const NOT_THE_LOGO = /client|partner|footer|sponsor|payment|bank|award|certif|app-?store|play-?store|facebook|twitter|linkedin|instagram|youtube|whatsapp|banner|slider|hero|carousel|product|bottle/i;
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

function log(...args) {
  if (VERBOSE) console.log(...args);
}

function absUrl(u, base) {
  try {
    return new URL(String(u).trim().replace(/&amp;/g, '&'), base).href;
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
  const m = tag.match(new RegExp(`[\\s"']${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? m[1] ?? m[2] ?? '' : '';
}

/** The biggest image listed in a srcset / data-srcset value. */
function bestOfSrcset(value) {
  let best = null;
  let bestSize = -1;
  for (const part of String(value).split(/,\s+/)) {
    const m = part.trim().match(/^(\S+)(?:\s+(\d+(?:\.\d+)?)[wx])?$/);
    if (!m) continue;
    const size = m[2] ? parseFloat(m[2]) : 0;
    if (size > bestSize) {
      best = m[1];
      bestSize = size;
    }
  }
  return best;
}

function imageSource(tag) {
  const candidates = [
    attr(tag, 'srcset') && bestOfSrcset(attr(tag, 'srcset')),
    attr(tag, 'data-srcset') && bestOfSrcset(attr(tag, 'data-srcset')),
    attr(tag, 'data-lazy-srcset') && bestOfSrcset(attr(tag, 'data-lazy-srcset')),
    attr(tag, 'src'),
    attr(tag, 'data-src'),
    attr(tag, 'data-lazy-src'),
    attr(tag, 'data-original'),
  ];
  return candidates.find((c) => c && !c.startsWith('data:')) || '';
}

function fileNameOf(url) {
  try {
    return decodeURIComponent(String(url).split(/[?#]/)[0].split('/').pop() || '');
  } catch {
    return '';
  }
}

/** Logo candidates from a home page, best first, each with the rule that found it. */
function findLogoCandidates(html, base, tokens) {
  const found = [];
  const add = (url, score, why) => {
    const abs = url && absUrl(url, base);
    if (abs) found.push({ url: abs, score, why });
  };

  // 1. The logo the page declares in its structured data.
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o) => {
        if (!o || typeof o !== 'object') return;
        if (o.logo) {
          const l = typeof o.logo === 'string' ? o.logo : o.logo.url || o.logo.contentUrl;
          if (typeof l === 'string' && l) add(l, 10, 'structured data');
        }
        for (const v of Object.values(o)) walk(v);
      };
      walk(JSON.parse(m[1]));
    } catch {
      // ignore broken JSON-LD
    }
  }

  // 2. Images that look like the logo: named after the company, or in the page header / menu.
  const header = html.match(/<(header|nav)\b[\s\S]*?<\/\1>/i);
  const headerStart = header ? header.index : -1;
  const headerEnd = header ? header.index + header[0].length : -1;

  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = imageSource(tag);
    if (!src) continue;
    const file = fileNameOf(src);
    if (/\.(ico|gif)$/i.test(file)) continue;
    const alt = attr(tag, 'alt').toLowerCase();
    const own = `${file} ${alt} ${attr(tag, 'class')} ${attr(tag, 'id')} ${attr(tag, 'title')} ${attr(tag, 'aria-label')}`.toLowerCase();
    if (NOT_THE_LOGO.test(file) || NOT_THE_LOGO.test(attr(tag, 'class'))) continue;
    // The wrapping <a> / <div> often carries the "logo" class instead of the image.
    const before = html.slice(Math.max(0, m.index - 300), m.index);
    const openTags = before.match(/<(?:a|div|span|figure|picture)\b[^>]*>/gi) || [];
    const parent = (openTags[openTags.length - 1] || '').toLowerCase();
    const logoish = /logo|brand|site-title|site-name/.test(own) || /(?:class|id)\s*=\s*["'][^"']*(?:logo|brand|site-title)[^"']*["']/.test(parent);
    const named = tokens.some((t) => own.includes(t));
    const altNamed = tokens.some((t) => alt.includes(t));
    const inHeader = m.index >= headerStart && m.index < headerEnd;
    const ok = (logoish && (named || inHeader)) || (inHeader && altNamed);
    if (!ok) continue;
    add(src, (named ? 3 : 0) + (inHeader ? 2 : 0) + (logoish ? 1 : 0), `image${inHeader ? ' in header' : ''}${named ? ' named after company' : ''}`);
  }

  // 3. The share image, only when it looks like a logo and not a photo.
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/og:image|twitter:image/i.test(tag)) continue;
    const content = attr(tag, 'content');
    const file = fileNameOf(content);
    if (!/\.(png|svg|webp)$/i.test(file) || NOT_THE_LOGO.test(file)) continue;
    if (/logo|brand/i.test(file) || tokens.some((t) => file.toLowerCase().includes(t))) add(content, 2, 'share image');
  }

  const seen = new Set();
  return found
    .filter((c) => !seen.has(c.url) && seen.add(c.url))
    .map((c, i) => ({ ...c, order: i }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, MAX_CANDIDATES);
}

/** Large square icons (apple-touch-icon etc.), biggest first. Used only when no logo is found. */
function findIconCandidates(html, base) {
  const icons = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = attr(tag, 'rel').toLowerCase();
    if (!/icon/.test(rel)) continue;
    const href = attr(tag, 'href');
    if (!href || /\.ico(\?|$)/i.test(href)) continue;
    const sizes = attr(tag, 'sizes').match(/(\d+)x\d+/);
    const size = sizes ? parseInt(sizes[1], 10) : /apple-touch/.test(rel) ? 180 : 0;
    if (size >= 96) icons.push({ url: absUrl(href, base), size });
  }
  return icons
    .filter((i) => i.url)
    .sort((a, b) => b.size - a.size)
    .slice(0, 3)
    .map((i) => ({ url: i.url, why: `${i.size}px icon` }));
}

/** True if the image downloads, has a sensible shape and is clearly visible on a white background. */
async function isGoodImage(sharp, url, { minRatio, maxRatio, minWidth }) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
    if (!res.ok || !/^image\//i.test(res.headers.get('content-type') || '')) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3_000_000) return false;
    const meta = await sharp(buf, { density: 144 }).metadata();
    if (!meta.width || !meta.height) return false;
    const ratio = meta.width / meta.height;
    if (ratio < minRatio || ratio > maxRatio) return false;
    if (meta.format !== 'svg' && meta.width < minWidth) return false;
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

async function lookUp(sharp, ipo) {
  const res = await fetch(ipo.website, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    log(`  ${ipo.name}: website answered HTTP ${res.status}`);
    return {};
  }
  const html = (await res.text()).slice(0, 1_500_000);
  const tokens = nameTokens(ipo.name, ipo.website);

  for (const c of findLogoCandidates(html, res.url, tokens)) {
    if (await isGoodImage(sharp, c.url, { minRatio: 0.5, maxRatio: 8, minWidth: 80 })) {
      log(`  ${ipo.name}: logo (${c.why}) ${c.url}`);
      return { logoUrl: c.url };
    }
  }
  for (const c of findIconCandidates(html, res.url)) {
    if (await isGoodImage(sharp, c.url, { minRatio: 0.8, maxRatio: 1.25, minWidth: 96 })) {
      log(`  ${ipo.name}: no logo, using ${c.why} ${c.url}`);
      return { iconUrl: c.url };
    }
  }
  log(`  ${ipo.name}: nothing usable on ${ipo.website}`);
  return {};
}

const NAME_SUFFIXES = new Set(['limited', 'ltd', 'pvt', 'private', 'public', 'co', 'company', 'and', 'the']);
const GUESS_TLDS = ['com', 'in', 'co.in'];
const WEBSITES_KEY = '_websites'; // in data/logos.json: { [ipo id]: { website?, checkedAt } }

/** Candidate domains for a company name, most likely first ("Sagar Defence Engineering Limited" -> sagardefence.com ...). */
function guessDomains(name) {
  const words = String(name)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !NAME_SUFFIXES.has(w));
  const core = words.filter((w) => !GENERIC_WORDS.has(w));
  const variants = [];
  const add = (list) => {
    if (list.length) variants.push(list.join(''));
  };
  add(words);
  add(core);
  add(core.slice(0, 2));
  add(words.slice(0, 2));
  add(core.slice(0, 1).concat(words.includes('india') ? ['india'] : []));
  const slugs = [...new Set(variants)].filter((s) => s.length >= 5);
  const domains = [];
  for (const tld of GUESS_TLDS) for (const s of slugs) domains.push(`${s}.${tld}`);
  return domains;
}

/**
 * Finds a company's website for IPOs that have none yet: tries likely domains and accepts one only if
 * its home page mentions every distinctive word of the company name (so a parked or look-alike domain
 * is rejected). Returns null when unsure; add the site to data/overrides.json by hand in that case.
 */
async function guessWebsite(ipo) {
  const tokens = [
    ...new Set(
      String(ipo.name)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !GENERIC_WORDS.has(w) && !NAME_SUFFIXES.has(w)),
    ),
  ];
  // A short one-word name ("Airpro") matches too many unrelated sites: leave those to overrides.json.
  if (!tokens.length || (tokens.length === 1 && tokens[0].length < 8)) {
    log(`  ${ipo.name}: name too generic to guess a website`);
    return null;
  }
  for (const domain of guessDomains(ipo.name)) {
    try {
      const res = await fetch(`https://${domain}`, {
        headers: { 'user-agent': UA, accept: 'text/html' },
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      });
      if (!res.ok) continue;
      const html = (await res.text()).slice(0, 600_000);
      // Only the places a site names itself: title, meta tags, image names / alt texts.
      const self = [
        (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '',
        ...(html.match(/<meta\b[^>]*>/gi) || []),
        ...(html.match(/<img\b[^>]*>/gi) || []),
      ]
        .join(' ')
        .toLowerCase();
      if (tokens.every((t) => self.includes(t))) {
        log(`  ${ipo.name}: website guessed ${new URL(res.url).origin}`);
        return new URL(res.url).origin;
      }
    } catch {
      // domain does not exist or is unreachable: try the next one
    }
  }
  log(`  ${ipo.name}: no website guessed`);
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

  // IPOs with no website yet (not trading, so Yahoo has nothing): guess it from the company name.
  const guesses = cache[WEBSITES_KEY] || {};
  let guessed = 0;
  for (const ipo of feed.ipos) {
    if (ipo.website) continue;
    const prev = guesses[ipo.id];
    if (prev && prev.website) {
      ipo.website = prev.website;
      continue;
    }
    if (prev && now - Date.parse(prev.checkedAt) < RETRY_MISSING_AFTER_DAYS * 864e5) continue;
    let website = null;
    try {
      website = await guessWebsite(ipo);
    } catch (e) {
      console.warn(`Website ${ipo.name}: ${e.message}`);
    }
    guesses[ipo.id] = { ...(website ? { website } : {}), checkedAt: new Date().toISOString() };
    if (website) {
      ipo.website = website;
      guessed++;
    }
  }
  cache[WEBSITES_KEY] = guesses;
  if (guessed) console.log(`Websites guessed: ${guessed}`);

  for (const ipo of feed.ipos) {
    if (!ipo.website) continue;
    const o = overrides[ipo.symbol] || overrides[ipo.id];
    if (o && o.logoUrl) continue;
    const entry = cache[ipo.website];
    const outdated = entry && entry.v !== CACHE_VERSION;
    const emptyAndOld =
      entry && !entry.logoUrl && !entry.iconUrl && now - Date.parse(entry.checkedAt) > RETRY_MISSING_AFTER_DAYS * 864e5;
    if (!entry || outdated || emptyAndOld) {
      looked++;
      let result = {};
      try {
        result = await lookUp(sharp, ipo);
      } catch (e) {
        console.warn(`Logo ${ipo.name}: ${e.message}`);
      }
      cache[ipo.website] = { v: CACHE_VERSION, ...result, checkedAt: new Date().toISOString() };
    }
  }

  for (const ipo of feed.ipos) {
    const entry = ipo.website && cache[ipo.website];
    const o = overrides[ipo.symbol] || overrides[ipo.id];
    if (!entry || (o && o.logoUrl)) continue;
    if (entry.logoUrl) ipo.logoUrl = entry.logoUrl;
    else if (entry.iconUrl) ipo.iconUrl = entry.iconUrl;
  }

  fs.writeFileSync(LOGOS_FILE, JSON.stringify(cache, null, 2) + '\n');
  fs.writeFileSync(IPOS_FILE, JSON.stringify(feed, null, 2) + '\n');
  const withLogo = feed.ipos.filter((i) => i.logoUrl).length;
  const withIcon = feed.ipos.filter((i) => !i.logoUrl && i.iconUrl).length;
  console.log(`Logos: looked up ${looked}; ${withLogo} with logo, ${withIcon} with large icon, ${feed.ipos.length - withLogo - withIcon} without`);
}

if (require.main === module) {
  main().catch((e) => {
    console.warn(`Logos: FAILED - ${e.message}`);
  });
}

module.exports = { guessWebsite, guessDomains };
