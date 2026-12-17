/**
 * Reads the public "Live IPO GMP" table from investorgain.com and returns normalized rows
 * (GMP, lot size, issue size, dates). It is an HTML table, not an API, so this parser is
 * defensive and the caller must treat every field as optional.
 *
 * NOTE: This is third-party data scraped from a public page. Check the site's terms of use
 * before publishing an app that depends on it, and keep the attribution shown in the app.
 */
const URL = 'https://www.investorgain.com/report/live-ipo-gmp/331/';
const SOURCE_NAME = 'investorgain.com';

const HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'en-US,en;q=0.9',
};

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

function decode(s) {
  return s
    .replace(/<br\s*\/?>/g, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#8377;/g, '₹')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCells(row) {
  const out = {};
  const re = /<td[^>]*data-label="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g;
  let m;
  while ((m = re.exec(row))) {
    const label = m[1].replace(/&amp;#\d+;|&#\d+;/g, '').trim();
    out[label] = decode(m[2]);
  }
  return out;
}

function numberFrom(text) {
  if (!text) return undefined;
  const m = String(text).match(/-?\d[\d,]*\.?\d*/);
  if (!m) return undefined;
  const n = parseFloat(m[0].replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

/** Day and month ("18-Dec") from the start of a cell. Returns {month, day} or undefined. */
function dayMonth(text) {
  const m = String(text || '').match(/(\d{1,2})-([A-Za-z]{3})/);
  if (!m) return undefined;
  const month = MONTHS[m[2].toLowerCase()];
  return month === undefined ? undefined : { month, day: Number(m[1]) };
}

/** Resolve a day/month to the nearest year around "now". */
function toIsoNear(dm, now = new Date()) {
  if (!dm) return undefined;
  let year = now.getFullYear();
  const candidate = new Date(year, dm.month, dm.day);
  const diffDays = (candidate - now) / 86400000;
  if (diffDays > 180) year -= 1;
  else if (diffDays < -180) year += 1;
  return `${year}-${String(dm.month + 1).padStart(2, '0')}-${String(dm.day).padStart(2, '0')}`;
}

/** "16-Dec 20:02" (IST) -> ISO string */
function parseUpdated(text, now = new Date()) {
  const m = String(text || '').match(/(\d{1,2})-([A-Za-z]{3})\s+(\d{1,2}):(\d{2})/);
  if (!m) return undefined;
  const iso = toIsoNear({ month: MONTHS[m[2].toLowerCase()], day: Number(m[1]) }, now);
  if (!iso) return undefined;
  return `${iso}T${m[3].padStart(2, '0')}:${m[4]}:00+05:30`;
}

function parseGmp(text) {
  if (!text || /₹\s*--/.test(text)) return undefined;
  const m = text.match(/₹\s*(-?\d[\d,]*\.?\d*)/);
  if (!m) return undefined;
  const v = parseFloat(m[1].replace(/,/g, ''));
  return Number.isFinite(v) ? v : undefined;
}

/** Name used for matching rows between sources. */
function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(limited|ltd|pvt|private|public|india|the|company|co|corp|corporation)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

/**
 * The site no longer prints the GMP column in the HTML table. The page embeds its rows as JSON
 * (Next.js payload) with the GMP as a percentage of the issue price: `~gmp_percent_calc`.
 * GMP (Rs) = percent * issue price / 100. A 0% value means "no GMP yet" (the old table showed Rs --).
 * Returns Map(id -> gmp in Rs).
 */
function parseEmbeddedGmp(html) {
  const out = new Map();
  const parts = html.replace(/\\"/g, '"').split('"~orderby1":').slice(1);
  for (const p of parts) {
    const id = (p.match(/"~id":(\d+)/) || [])[1];
    const pct = parseFloat((p.match(/"~gmp_percent_calc":"?(-?[\d.]+)/) || [])[1]);
    const price = parseFloat((p.match(/"Price \(₹\)":"([\d.,]+)"/) || [])[1]);
    if (!id || !Number.isFinite(pct) || pct === 0 || !Number.isFinite(price) || price <= 0) continue;
    const raw = (pct * price) / 100;
    // Percent has 2 decimals, so snap to a whole rupee when very close, otherwise keep 1 decimal.
    const snapped = Math.abs(raw - Math.round(raw)) < 0.1 ? Math.round(raw) : Math.round(raw * 10) / 10;
    out.set(id, snapped);
  }
  return out;
}

async function fetchGmpRows() {
  const res = await fetch(URL, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const embeddedGmp = parseEmbeddedGmp(html);
  const rows = html.match(/<tr[\s\S]*?<\/tr>/g) || [];
  const now = new Date();
  const result = [];

  for (const row of rows) {
    const cells = parseCells(row);
    if (!cells.GMP && !cells.Name) continue;
    const titleMatch = row.match(/<a href="\/gmp\/[^"]*\/(\d+)\/?" title="([^"]*)"/);
    if (!titleMatch) continue;
    const name = decode(titleMatch[2]);
    const badges = [...row.matchAll(/class="badge[^"]*"[^>]*>([^<]*)</g)].map((m) => decode(m[1]));
    const exchangeTag = badges[0] || 'IPO';
    if (/\b(InvIT|REIT)\b/i.test(name)) continue;

    const open = dayMonth(cells.Open);
    const close = dayMonth(cells.Close);
    const sizeCr = /cr/i.test(cells['IPO Size'] || '') ? numberFrom(cells['IPO Size']) : undefined;
    const price = numberFrom(cells['Price (₹)']);

    result.push({
      id: titleMatch[1],
      name,
      key: normalizeName(name),
      isSme: /SME/i.test(exchangeTag),
      exchange: /BSE SME/i.test(exchangeTag) ? 'BSE SME' : /NSE SME/i.test(exchangeTag) ? 'NSE SME' : undefined,
      gmp: parseGmp(cells.GMP) ?? embeddedGmp.get(titleMatch[1]),
      gmpUpdatedAt: parseUpdated(cells['Updated-On'], now),
      price: price && price > 0 ? price : undefined,
      lotSize: numberFrom(cells.Lot),
      issueSizeCr: sizeCr,
      openDate: toIsoNear(open, now),
      closeDate: toIsoNear(close, now),
      allotmentDate: toIsoNear(dayMonth(cells['BoA Dt']), now),
      listingDate: toIsoNear(dayMonth(cells.Listing), now),
    });
  }
  return result;
}

module.exports = { fetchGmpRows, normalizeName, SOURCE_NAME };
