#!/usr/bin/env node
/**
 * Builds data/ipos.json from NSE's public (undocumented) IPO endpoints, then merges
 * manual data from data/overrides.json (lot size, registrar, GMP, ...).
 *
 *   node scripts/update-ipos.js
 *
 * Runs on any machine with Node 18+ and in GitHub Actions (see .github/workflows/update-ipos.yml).
 * NOTE: these endpoints are not an official API. They can change or block requests at any time,
 * so the script is defensive: a failure of one source never wipes previously generated data.
 */
const fs = require('fs');
const path = require('path');
const { fetchGmpRows, normalizeName, SOURCE_NAME: GMP_SOURCE_NAME } = require('./gmp-source');

const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'ipos.json');
const OVERRIDES_FILE = path.join(ROOT, 'data', 'overrides.json');

const BASE = 'https://www.nseindia.com';
const HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  accept: 'application/json, text/plain, */*',
  'accept-language': 'en-US,en;q=0.9',
  referer: `${BASE}/market-data/all-upcoming-issues-ipo`,
};

/** Past issues are kept for this many days after their open date. */
const PAST_WINDOW_DAYS = 45;

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

let cookie = '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function warmUp() {
  try {
    const res = await fetch(`${BASE}/market-data/all-upcoming-issues-ipo`, { headers: HEADERS });
    const set = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    cookie = set.map((c) => c.split(';')[0]).join('; ');
  } catch (e) {
    console.warn('warm-up failed (continuing):', e.message);
  }
}

async function getJson(endpoint, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(`${BASE}${endpoint}`, { headers: cookie ? { ...HEADERS, cookie } : HEADERS });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return JSON.parse(await res.text());
    } catch (e) {
      lastErr = e;
      await sleep(800 * (i + 1));
    }
  }
  throw new Error(`${endpoint}: ${lastErr && lastErr.message}`);
}

function toIso(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "15-Dec-2026" / "15-DEC-2026" -> "2026-12-15". Returns undefined for "-" or invalid input. */
function parseNseDate(s) {
  if (!s || typeof s !== 'string') return undefined;
  const m = s.trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!m) return undefined;
  const month = MONTHS[m[2].toLowerCase()];
  if (month === undefined) return undefined;
  return toIso(Number(m[3]), month, Number(m[1]));
}

function isoToDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addBusinessDays(iso, n) {
  const d = isoToDate(iso);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
}

function parsePriceBand(text) {
  const nums = (String(text || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return { min: 0, max: 0 };
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

/** InvITs / REITs are not company IPOs; skip them. */
function isTrustUnit(name) {
  return /\b(InvIT|REIT)\b/i.test(String(name || ''));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Extract category-wise subscription from /api/ipo-detail. */
function parseSubscription(detail) {
  const list = detail && detail.activeCat && detail.activeCat.dataList;
  if (!Array.isArray(list)) return undefined;
  const bySr = {};
  let total;
  for (const row of list) {
    const times = num(row.noOfTotalMeant);
    if (row.srNo === '1' || row.srNo === '2' || row.srNo === '3') bySr[row.srNo] = times;
    if (/^total/i.test(row.category || '') && times !== undefined) total = times;
  }
  if (total === undefined && bySr['1'] === undefined && bySr['2'] === undefined && bySr['3'] === undefined) {
    return undefined;
  }
  return {
    qib: bySr['1'] ?? 0,
    nii: bySr['2'] ?? 0,
    retail: bySr['3'] ?? 0,
    total: total ?? 0,
    updatedAt: new Date().toISOString(),
  };
}

function withTimeline(ipo) {
  // SEBI T+3 timeline (weekends only; exchange holidays are not accounted for).
  if (!ipo.allotmentDate) ipo.allotmentDate = addBusinessDays(ipo.closeDate, 1);
  if (!ipo.refundDate) ipo.refundDate = addBusinessDays(ipo.closeDate, 2);
  if (!ipo.listingDate) ipo.listingDate = addBusinessDays(ipo.closeDate, 3);
  return ipo;
}

function baseIpo({ name, symbol, isSme, open, close, band, shares, issueType }) {
  return {
    id: String(symbol).toLowerCase(),
    name,
    symbol,
    category: isSme ? 'SME' : 'MAINBOARD',
    exchange: isSme ? 'NSE SME' : 'NSE',
    openDate: open,
    closeDate: close,
    priceBandMin: band.min,
    priceBandMax: band.max,
    lotSize: 0, // unknown from NSE feed; supply in data/overrides.json
    issueSizeCr: shares && band.max ? round2((shares * band.max) / 1e7) : 0,
    issueType,
  };
}

async function loadSource(label, fn) {
  try {
    const rows = await fn();
    console.log(`${label}: ${rows.length}`);
    return rows;
  } catch (e) {
    console.warn(`${label}: FAILED - ${e.message}`);
    return null;
  }
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function applyOverrides(ipo, overrides) {
  const o = overrides[ipo.symbol] || overrides[ipo.id];
  if (!o) return ipo;
  const merged = { ...ipo, ...o };
  if (o.gmp) {
    const hist = Array.isArray(o.gmp.history) ? o.gmp.history : [];
    merged.gmp = { value: o.gmp.value, updatedAt: o.gmp.updatedAt || new Date().toISOString(), history: hist };
  }
  return merged;
}

const GMP_HISTORY_DAYS = 15;

/**
 * Adds GMP, lot size, issue size and exact timeline dates from the GMP source, and adds IPOs
 * that NSE does not list (for example BSE SME issues). Never throws: on failure the NSE data stays.
 */
/**
 * Listing price = the first trading day's opening price (the price discovered in the special
 * pre-open session). Read from Yahoo Finance's free chart endpoint (unofficial, no key).
 * NSE mainboard: SYMBOL.NS, NSE SME: SYMBOL-SM.NS. BSE-only SME IPOs have no NSE symbol and are skipped.
 * Returns { date, open } of the first candle on/after the issue close date, or null.
 */
async function fetchFirstDay(ipo) {
  const suffixes = ipo.category === 'SME' ? ['-SM.NS', '.NS'] : ['.NS'];
  for (const suffix of suffixes) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ipo.symbol + suffix)}?range=1y&interval=1d`;
    try {
      const res = await fetch(url, { headers: { 'user-agent': HEADERS['user-agent'] } });
      if (!res.ok) continue;
      const result = ((await res.json()).chart || {}).result;
      const r = result && result[0];
      const open = r && r.indicators && r.indicators.quote && r.indicators.quote[0] && r.indicators.quote[0].open;
      if (!r || !r.timestamp || !open) continue;
      for (let i = 0; i < r.timestamp.length; i++) {
        const d = new Date(r.timestamp[i] * 1000).toISOString().slice(0, 10);
        if (open[i] == null) continue;
        // The first candle must come after the issue closed, otherwise this is an older stock with the same symbol.
        if (d <= ipo.closeDate) return null;
        return { date: d, open: round2(open[i]) };
      }
    } catch (e) {
      console.warn(`listing price ${ipo.symbol}: ${e.message}`);
    }
  }
  return null;
}

/** Fills listingPrice (and the actual listing date) for IPOs that have already started trading. */
async function mergeListingPrices(map, previous, todayIso) {
  let found = 0;
  for (const ipo of map.values()) {
    if (!ipo.symbol || !ipo.listingDate || ipo.listingDate > todayIso) continue;
    const prev = previous.get(ipo.id);
    if (prev && prev.listingPrice) {
      ipo.listingPrice = prev.listingPrice;
      if (prev.listingDate) ipo.listingDate = prev.listingDate;
      continue;
    }
    const first = await fetchFirstDay(ipo);
    await sleep(200);
    if (!first) continue;
    ipo.listingPrice = first.open;
    if (!ipo._listingOfficial) ipo.listingDate = first.date;
    found++;
  }
  console.log(`Listing prices found: ${found}`);
}

/** Yahoo needs a cookie + crumb before it serves company profiles. */
async function yahooSession() {
  const ua = HEADERS['user-agent'];
  const first = await fetch('https://fc.yahoo.com', { headers: { 'user-agent': ua }, redirect: 'manual' });
  const cookies = typeof first.headers.getSetCookie === 'function' ? first.headers.getSetCookie() : [];
  const cookie = cookies.map((c) => c.split(';')[0]).join('; ');
  const res = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', { headers: { 'user-agent': ua, cookie } });
  if (!res.ok) throw new Error(`crumb HTTP ${res.status}`);
  const crumb = (await res.text()).trim();
  if (!crumb || crumb.includes('<')) throw new Error('no crumb');
  return { cookie, crumb };
}

async function fetchWebsite(ipo, session) {
  const suffixes = ipo.category === 'SME' ? ['-SM.NS', '.NS'] : ['.NS'];
  for (const suffix of suffixes) {
    const url =
      `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ipo.symbol + suffix)}` +
      `?modules=assetProfile&crumb=${encodeURIComponent(session.crumb)}`;
    try {
      const res = await fetch(url, { headers: { 'user-agent': HEADERS['user-agent'], cookie: session.cookie } });
      if (!res.ok) continue;
      const json = await res.json();
      const site = json?.quoteSummary?.result?.[0]?.assetProfile?.website;
      if (typeof site === 'string' && /^https?:\/\//i.test(site)) return site;
    } catch (e) {
      console.warn(`website ${ipo.symbol}: ${e.message}`);
    }
  }
  return null;
}

/**
 * Company websites (used by the app to show the company icon). Looked up once for IPOs that are
 * already trading, then reused from the previous run. Never fails the run.
 */
async function mergeWebsites(map, previous, todayIso) {
  let session = null;
  let sessionFailed = false;
  let found = 0;
  for (const ipo of map.values()) {
    const prev = previous.get(ipo.id);
    if (prev && prev.website) {
      ipo.website = prev.website;
      continue;
    }
    if (!ipo.symbol || !ipo.listingDate || ipo.listingDate > todayIso || sessionFailed) continue;
    try {
      if (!session) session = await yahooSession();
    } catch (e) {
      console.warn(`website lookup: FAILED - ${e.message}`);
      sessionFailed = true;
      continue;
    }
    const site = await fetchWebsite(ipo, session);
    await sleep(200);
    if (site) {
      ipo.website = site;
      found++;
    }
  }
  console.log(`Websites found: ${found}`);
}

async function mergeGmpSource(map, previous, todayIso) {
  let rows;
  try {
    rows = await fetchGmpRows();
  } catch (e) {
    console.warn(`GMP source: FAILED - ${e.message}`);
    return;
  }
  console.log(`GMP source rows: ${rows.length}`);

  const byName = new Map();
  const byDates = new Map();
  for (const ipo of map.values()) {
    byName.set(normalizeName(ipo.name), ipo);
    if (ipo.priceBandMax) byDates.set(`${ipo.openDate}|${ipo.closeDate}|${ipo.priceBandMax}`, ipo);
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - PAST_WINDOW_DAYS);
  let matched = 0;
  let added = 0;

  for (const row of rows) {
    let ipo = byName.get(row.key);
    if (!ipo && row.openDate && row.closeDate && row.price) {
      ipo = byDates.get(`${row.openDate}|${row.closeDate}|${row.price}`);
    }

    if (!ipo) {
      // Not on NSE (for example BSE SME). Add it only when the essentials are known.
      if (!row.openDate || !row.closeDate || !row.price || isoToDate(row.openDate) < cutoff) continue;
      ipo = baseIpo({
        name: row.name,
        symbol: `IG${row.id}`,
        isSme: row.isSme,
        open: row.openDate,
        close: row.closeDate,
        band: { min: row.price, max: row.price },
        shares: undefined,
        issueType: undefined,
      });
      ipo.symbol = undefined;
      ipo.exchange = row.exchange || (row.isSme ? 'BSE SME' : 'BSE');
      withTimeline(ipo);
      map.set(ipo.id, ipo);
      added += 1;
    } else {
      matched += 1;
    }

    if (row.lotSize) ipo.lotSize = row.lotSize;
    if (row.issueSizeCr) ipo.issueSizeCr = row.issueSizeCr;
    if (!ipo._listingOfficial) {
      if (row.allotmentDate) ipo.allotmentDate = row.allotmentDate;
      if (row.listingDate) ipo.listingDate = row.listingDate;
    }

    if (row.gmp !== undefined) {
      const updatedAt = row.gmpUpdatedAt || new Date().toISOString();
      const day = updatedAt.slice(0, 10);
      const prevHistory = (previous.get(ipo.id) && previous.get(ipo.id).gmp && previous.get(ipo.id).gmp.history) || [];
      const history = prevHistory.filter((h) => h.date !== day).concat([{ date: day, value: row.gmp }]);
      history.sort((a, b) => (a.date < b.date ? -1 : 1));
      ipo.gmp = {
        value: row.gmp,
        updatedAt,
        history: history.slice(-GMP_HISTORY_DAYS),
        source: GMP_SOURCE_NAME,
      };
    }
  }
  console.log(`GMP source: matched ${matched}, added ${added}`);
}

async function main() {
  await warmUp();

  const [current, upcoming, past] = await Promise.all([
    loadSource('current issues', () => getJson('/api/ipo-current-issue')),
    loadSource('upcoming issues', () => getJson('/api/all-upcoming-issues?category=ipo')),
    loadSource('past issues', () => getJson('/api/public-past-issues')),
  ]);

  // NSE sometimes blocks cloud IPs (GitHub Actions) for a while. In that case keep the previous IPO
  // list and still refresh the other sources (GMP, listing prices) instead of failing the whole run.
  let nseDown = false;
  const map = new Map();
  if (!current && !upcoming && !past) {
    const stored = readJson(OUT_FILE, {}).ipos || [];
    if (!stored.length) {
      console.error('All sources failed and there is no previous data/ipos.json.');
      process.exit(1);
    }
    console.warn('NSE unavailable: keeping the previous IPO list, refreshing GMP and listing prices only.');
    nseDown = true;
    for (const p of stored) map.set(p.id, p);
  }

  for (const row of current || []) {
    if (isTrustUnit(row.companyName)) continue;
    const isSme = row.series === 'SME' || row.segment === 'SME';
    const ipo = baseIpo({
      name: row.companyName,
      symbol: row.symbol,
      isSme,
      open: parseNseDate(row.issueStartDate),
      close: parseNseDate(row.issueEndDate),
      band: parsePriceBand(row.issuePrice),
      shares: num(row.issueSize),
      issueType: row.issueType,
    });
    if (!ipo.openDate || !ipo.closeDate) continue;
    const total = num(row.noOfTime);
    if (total !== undefined) {
      ipo.subscription = { qib: 0, nii: 0, retail: 0, total, updatedAt: new Date().toISOString() };
    }
    ipo._series = row.series;
    map.set(ipo.id, withTimeline(ipo));
  }

  for (const row of upcoming || []) {
    if (isTrustUnit(row.companyName)) continue;
    const isSme = row.series === 'SME' || row.segment === 'SME';
    const ipo = baseIpo({
      name: row.companyName,
      symbol: row.symbol,
      isSme,
      open: parseNseDate(row.issueStartDate),
      close: parseNseDate(row.issueEndDate),
      band: parsePriceBand(row.issuePrice),
      shares: num(row.issueSize),
      issueType: row.issueType,
    });
    if (!ipo.openDate || !ipo.closeDate || map.has(ipo.id)) continue;
    map.set(ipo.id, withTimeline(ipo));
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - PAST_WINDOW_DAYS);
  for (const row of past || []) {
    if (row.securityType !== 'Equity' && row.securityType !== 'SME') continue;
    if (isTrustUnit(row.company)) continue;
    const open = parseNseDate(row.ipoStartDate);
    const close = parseNseDate(row.ipoEndDate);
    if (!open || !close || isoToDate(open) < cutoff) continue;
    const id = String(row.symbol).toLowerCase();
    if (map.has(id)) continue;
    const ipo = baseIpo({
      name: row.company,
      symbol: row.symbol,
      isSme: row.securityType === 'SME',
      open,
      close,
      band: parsePriceBand(row.priceRange),
      shares: undefined,
      issueType: row.issueType,
    });
    const listing = parseNseDate(row.listingDate);
    if (listing) {
      ipo.listingDate = listing;
      ipo._listingOfficial = true;
    }
    const finalPrice = num(row.issuePrice);
    if (finalPrice) {
      ipo.priceBandMax = finalPrice;
      if (!ipo.priceBandMin || ipo.priceBandMin > finalPrice) ipo.priceBandMin = finalPrice;
    }
    ipo._series = row.securityType === 'SME' ? 'SME' : 'EQ';
    ipo._needsDetail = true;
    map.set(id, ipo.listingDate ? { ...ipo, allotmentDate: addBusinessDays(close, 1), refundDate: addBusinessDays(close, 2) } : withTimeline(ipo));
    if (!listing) {
      // NSE has no listing date yet: estimate, but do not claim it as final.
      map.get(id).listingDate = addBusinessDays(close, 3);
    }
  }

  // Details (subscription, sector, issue size) for every IPO that has already opened.
  // Finished IPOs no longer change, so reuse the previously stored values to avoid extra requests.
  const previous = new Map(((readJson(OUT_FILE, {}).ipos) || []).map((p) => [p.id, p]));
  const todayIso = toIso(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const detailCandidates = [];
  for (const ipo of map.values()) {
    if (ipo.openDate > todayIso) continue; // not open yet
    const daysSinceClose = (Date.now() - isoToDate(ipo.closeDate).getTime()) / 86400000;
    const prev = previous.get(ipo.id);
    if (daysSinceClose > 6 && prev && prev.sector && prev.issueSizeCr) {
      ipo.sector = prev.sector;
      ipo.issueSizeCr = prev.issueSizeCr;
      if (prev.subscription) ipo.subscription = prev.subscription;
      continue;
    }
    detailCandidates.push(ipo);
  }
  for (const ipo of nseDown ? [] : detailCandidates) {
    try {
      const series = ipo._series || (ipo.category === 'SME' ? 'SME' : 'EQ');
      const detail = await getJson(`/api/ipo-detail?symbol=${encodeURIComponent(ipo.symbol)}&series=${series}`, 2);
      const subscription = parseSubscription(detail);
      if (subscription) {
        // SME detail often reports zeros per category; keep the headline total from the list feed.
        const previousTotal = ipo.subscription ? ipo.subscription.total : 0;
        if (!subscription.total && previousTotal) subscription.total = previousTotal;
        ipo.subscription = subscription;
      }
      const industry = detail && detail.metaInfo && detail.metaInfo.industry;
      if (industry && !ipo.sector) ipo.sector = industry;
      const issueShares = num(detail && detail.demandGraph && detail.demandGraph.totalIssueSize);
      if (!ipo.issueSizeCr && issueShares && ipo.priceBandMax) {
        ipo.issueSizeCr = round2((issueShares * ipo.priceBandMax) / 1e7);
      }
    } catch (e) {
      console.warn(`detail ${ipo.symbol}: ${e.message}`);
    }
    await sleep(250);
  }

  await mergeGmpSource(map, previous, todayIso);
  await mergeListingPrices(map, previous, todayIso);
  await mergeWebsites(map, previous, todayIso);

  const overrides = readJson(OVERRIDES_FILE, {});
  const ipos = [...map.values()]
    .map((ipo) => {
      const { _series, _needsDetail, _listingOfficial, ...clean } = ipo;
      return applyOverrides(clean, overrides);
    })
    .sort((a, b) => (a.openDate < b.openDate ? 1 : a.openDate > b.openDate ? -1 : 0));

  // Logos found by scripts/update-logos.js (cached per website); logos set in overrides.json win.
  const logoCache = readJson(path.join(ROOT, 'data', 'logos.json'), {});
  for (const ipo of ipos) {
    const cached = ipo.website && logoCache[ipo.website];
    if (!cached || ipo.logoUrl) continue;
    if (cached.logoUrl) ipo.logoUrl = cached.logoUrl;
    else if (cached.iconUrl) ipo.iconUrl = cached.iconUrl;
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ updatedAt: new Date().toISOString(), ipos }, null, 2) + '\n');
  console.log(`Wrote ${ipos.length} IPOs to ${path.relative(ROOT, OUT_FILE)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
