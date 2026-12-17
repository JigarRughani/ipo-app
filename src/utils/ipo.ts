import type { Ipo, IpoStatus } from '../types/ipo';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse YYYY-MM-DD as a local date at 00:00. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function toIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function getStatus(ipo: Ipo, now: Date = new Date()): IpoStatus {
  const open = parseDate(ipo.openDate).getTime();
  const closeEnd = parseDate(ipo.closeDate).getTime() + DAY_MS;
  const t = now.getTime();

  if (t < open) return 'UPCOMING';
  if (t < closeEnd) return 'OPEN';
  if (ipo.listingDate) {
    const listingStart = parseDate(ipo.listingDate).getTime();
    if (t >= listingStart) return 'LISTED';
  }
  return 'CLOSED';
}

export type AllotmentState = 'AWAITED' | 'OUT';

/**
 * Allotment state for an IPO that has closed but not listed yet.
 * Based on the (T+1) allotment date, so it is an estimate until the registrar confirms.
 */
export function getAllotmentState(ipo: Ipo, now: Date = new Date()): AllotmentState | undefined {
  if (getStatus(ipo, now) !== 'CLOSED') return undefined;
  if (!ipo.allotmentDate) return 'AWAITED';
  return daysUntil(ipo.allotmentDate, now) <= 0 ? 'OUT' : 'AWAITED';
}

export function daysUntil(iso: string, now: Date = new Date()): number {
  const target = parseDate(iso).getTime();
  const today = parseDate(toIsoDate(now)).getTime();
  return Math.round((target - today) / DAY_MS);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = parseDate(iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatDateRange(from: string, to: string): string {
  return `${formatShortDate(from)} – ${formatShortDate(to)}`;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}, ${hh}:${mi}`;
}

export function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function buildShareText(ipo: Ipo): string {
  const lines = [
    `${ipo.name} IPO`,
    `Dates: ${formatShortDate(ipo.openDate)} – ${formatDate(ipo.closeDate)}`,
    `Price band: ${formatPriceBand(ipo)}`,
  ];
  if (ipo.lotSize > 0) {
    lines.push(`Lot size: ${ipo.lotSize} shares (min. ${formatRupee(minInvestment(ipo))})`);
  }
  if (ipo.issueSizeCr) lines.push(`Issue size: ${formatIssueSize(ipo.issueSizeCr)}`);
  if (ipo.gmp) lines.push(`GMP (unofficial): ${formatRupee(ipo.gmp.value)} (${formatPercent(gmpPercent(ipo))})`);
  if (ipo.subscription && ipo.subscription.total) lines.push(`Subscribed: ${formatTimes(ipo.subscription.total)}`);
  if (ipo.listingDate) lines.push(`Listing: ${formatDate(ipo.listingDate)}`);
  return lines.join('\n');
}

export function formatRupee(value: number, fractionDigits = 0): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const fixed = abs.toFixed(fractionDigits);
  const [intPart, frac] = fixed.split('.');
  // Indian digit grouping: last 3 digits, then groups of 2
  let grouped = intPart;
  if (intPart.length > 3) {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${rest},${last3}`;
  }
  return `${sign}₹${grouped}${frac ? `.${frac}` : ''}`;
}

export function formatPriceBand(ipo: Ipo): string {
  if (ipo.priceBandMin === ipo.priceBandMax) return formatRupee(ipo.priceBandMax);
  return `${formatRupee(ipo.priceBandMin)} – ${formatRupee(ipo.priceBandMax)}`;
}

export function formatIssueSize(cr: number): string {
  if (!cr) return '—';
  return `₹${cr.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
}

/** Lot size of 0 means "unknown" (not provided by the data source). */
export function formatLotSize(lot: number, unit = 'shares'): string {
  return lot > 0 ? `${lot} ${unit}` : '—';
}

export function formatTimes(x?: number): string {
  if (x === undefined || x === null) return '—';
  if (x === 0) return '—'; // 0 means "not reported" in the feed
  return `${x.toFixed(2)}x`;
}

export function gmpPercent(ipo: Ipo): number | undefined {
  if (!ipo.gmp || !ipo.priceBandMax) return undefined;
  return (ipo.gmp.value / ipo.priceBandMax) * 100;
}

export function minInvestment(ipo: Ipo): number {
  return ipo.lotSize * ipo.priceBandMax;
}

export function listingGainPercent(ipo: Ipo): number | undefined {
  if (ipo.listingPrice === undefined || !ipo.priceBandMax) return undefined;
  return ((ipo.listingPrice - ipo.priceBandMax) / ipo.priceBandMax) * 100;
}

export function formatPercent(p?: number, withSign = true): string {
  if (p === undefined || Number.isNaN(p)) return '—';
  const sign = withSign && p > 0 ? '+' : '';
  return `${sign}${p.toFixed(1)}%`;
}
