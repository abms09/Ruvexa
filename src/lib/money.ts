/** Money helpers. All amounts are integer paise. */

const MAX_RUPEES = 1_000_000_000; // ₹100 crore – sane upper bound for a single entry

/** Formats paise as an Indian Rupee string using Indian digit grouping (e.g. ₹1,23,456.50). */
export function formatINR(paise: number, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  let body: string;
  if (opts.compact && abs >= 100_000 * 100) {
    body = compactINR(abs / 100);
  } else {
    const rupees = Math.floor(abs / 100);
    const p = abs % 100;
    body = groupIndian(rupees) + (p ? '.' + String(p).padStart(2, '0') : '');
  }
  const prefix = negative ? '-' : opts.sign ? '+' : '';
  return `${prefix}₹${body}`;
}

function compactINR(rupees: number): string {
  if (rupees >= 1e7) return trimZeros((rupees / 1e7).toFixed(2)) + ' Cr';
  return trimZeros((rupees / 1e5).toFixed(2)) + ' L';
}

/** Short axis label, e.g. 1.2k, 3.4L */
export function formatAxis(paise: number): string {
  const r = Math.abs(paise) / 100;
  if (r >= 1e7) return trimZeros((r / 1e7).toFixed(1)) + 'Cr';
  if (r >= 1e5) return trimZeros((r / 1e5).toFixed(1)) + 'L';
  if (r >= 1e3) return trimZeros((r / 1e3).toFixed(1)) + 'k';
  return String(Math.round(r));
}

function trimZeros(s: string): string {
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/**
 * Parses user input like "1,250.5" into paise. Returns null when invalid.
 * Accepts at most 2 decimal places, rejects zero/negative values.
 */
export function parseAmountToPaise(input: string): number | null {
  const cleaned = input.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const rupees = Number(whole);
  if (!Number.isFinite(rupees) || rupees > MAX_RUPEES) return null;
  const paise = rupees * 100 + Number(frac.padEnd(2, '0') || '0');
  if (paise <= 0) return null;
  return paise;
}

/** Converts paise to an editable input string (no grouping). */
export function paiseToInput(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const p = paise % 100;
  return p ? `${rupees}.${String(p).padStart(2, '0')}` : String(rupees);
}

export const MAX_AMOUNT_PAISE = MAX_RUPEES * 100;
