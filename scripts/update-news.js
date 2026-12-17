#!/usr/bin/env node
/**
 * Builds data/news.json: recent IPO-related headlines from public publisher RSS feeds.
 *
 *   node scripts/update-news.js
 *
 * Only the headline, publisher name, link and publish time are stored. The app opens the
 * article on the publisher's website. A failure never wipes previously generated data.
 */
const fs = require('fs');
const path = require('path');

const OUT_FILE = path.resolve(__dirname, '..', 'data', 'news.json');

const FEEDS = [
  { source: 'Business Standard', url: 'https://www.business-standard.com/rss/markets/ipos-10601.rss' },
  { source: 'Business Standard', url: 'https://www.business-standard.com/rss/markets-106.rss' },
  { source: 'Economic Times', url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms' },
  { source: 'Mint', url: 'https://www.livemint.com/rss/markets' },
];

/** A headline is kept only if its title or summary mentions one of these. */
const IPO_WORDS = /\b(ipos?|gmp|grey[- ]market|drhp|rhp|public issue|anchor investors?|sme platform)\b/i;

const MAX_ITEMS = 60;
const MAX_AGE_DAYS = 14;
const FETCH_TIMEOUT_MS = 15000;

const decodeEntities = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  if (!m) return '';
  let v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  v = cdata ? cdata[1] : decodeEntities(v);
  return v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseFeed(xml, source) {
  const items = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const title = tag(block, 'title');
    const url = tag(block, 'link') || tag(block, 'guid');
    const date = new Date(tag(block, 'pubDate'));
    if (!title || !/^https?:\/\//i.test(url) || Number.isNaN(date.getTime())) continue;
    const summary = tag(block, 'description');
    if (!IPO_WORDS.test(`${title} ${summary}`)) continue;
    items.push({ title, source, url, publishedAt: date.toISOString() });
  }
  return items;
}

async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; IPO-Tracker/1.0)', accept: 'application/rss+xml, text/xml, */*' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

const normalise = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function main() {
  const all = [];
  let okFeeds = 0;
  for (const feed of FEEDS) {
    try {
      const xml = await fetchText(feed.url);
      const found = parseFeed(xml, feed.source);
      okFeeds += 1;
      console.log(`${feed.source}: ${found.length} IPO headlines (${feed.url})`);
      all.push(...found);
    } catch (err) {
      console.warn(`${feed.source}: failed (${err.message}) - ${feed.url}`);
    }
  }

  if (okFeeds === 0) {
    console.error('No news feed reachable. Keeping the previous data/news.json.');
    process.exit(1);
  }

  // Keep headlines from earlier runs that have since dropped out of the feeds.
  try {
    const previous = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')).items || [];
    for (const p of previous) {
      if (p && p.title && p.url && p.source && p.publishedAt) {
        all.push({ title: p.title, source: p.source, url: p.url, publishedAt: p.publishedAt });
      }
    }
  } catch {
    // first run, or unreadable file
  }

  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  const seenUrl = new Set();
  const seenTitle = new Set();
  const items = all
    .filter((i) => new Date(i.publishedAt).getTime() >= cutoff)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((i) => {
      const key = normalise(i.title);
      if (seenUrl.has(i.url) || seenTitle.has(key)) return false;
      seenUrl.add(i.url);
      seenTitle.add(key);
      return true;
    })
    .slice(0, MAX_ITEMS)
    .map((i, n) => ({ id: String(n + 1), ...i }));

  if (items.length === 0) {
    console.error('Feeds were reachable but no IPO headlines were found. Keeping the previous data/news.json.');
    process.exit(1);
  }

  fs.writeFileSync(OUT_FILE, `${JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2)}\n`);
  console.log(`Wrote ${items.length} headlines to ${path.relative(process.cwd(), OUT_FILE)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
