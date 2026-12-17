/** "1.10.2" -> [1, 10, 2]; null when the text is not a dotted version number. */
function parse(version: string): number[] | null {
  const parts = String(version).trim().split('.');
  if (parts.length === 0 || parts.length > 4) return null;
  const numbers = parts.map((p) => (/^\d+$/.test(p) ? parseInt(p, 10) : NaN));
  return numbers.some(Number.isNaN) ? null : numbers;
}

/**
 * Compares two dotted versions as numbers (1.10.0 is newer than 1.9.0).
 * Returns a negative number if a < b, 0 if equal, positive if a > b, and null if either is invalid.
 */
export function compareVersions(a: string, b: string): number | null {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return null;
  const length = Math.max(pa.length, pb.length);
  for (let i = 0; i < length; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
