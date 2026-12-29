/**
 * ROYAL FLUSH — Number & Currency Formatting
 */

export function formatNumber(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e12) return v.toExponential(2).replace('+', '');
  if (abs >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  return Math.round(v).toLocaleString('en-US');
}

export function formatMult(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0';
  if (Math.abs(v) >= 1e9) return v.toExponential(2).replace('+', '');
  return Number.isInteger(v) ? String(v) : (+v.toFixed(2)).toString();
}

export function formatMoney(n) {
  const v = Math.round(Number(n) || 0);
  return v < 0 ? `-$${Math.abs(v)}` : `$${v}`;
}
