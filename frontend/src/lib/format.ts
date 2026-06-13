import { currencyDefinitions } from '@/config/dashboardCore';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';
const ASSET_BASE_URL = API_BASE_URL.replace('/api/v1', '');
const NUMBER_LOCALE = 'en-US';
const DATE_LOCALE = 'ar-SY-u-nu-latn';

export function assetUrl(url?: string | null) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('data:')) return url;
  return `${ASSET_BASE_URL}${url}`;
}

export function toLatinDigits(value: unknown) {
  return String(value ?? '')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
}

export function formatNumber(value: number | string | null | undefined) {
  const number = Number(value ?? 0);
  return new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits: 2 }).format(Number.isNaN(number) ? 0 : number);
}

export function currencyLabel(currency?: string | null) {
  const code = (currency || 'SYP') as keyof typeof currencyDefinitions;
  return currencyDefinitions[code]?.symbol ?? currency ?? 'ل.س';
}

export function formatMoney(value: number | string | null | undefined, currency?: string | null) {
  return `${formatNumber(value)} ${currencyLabel(currency)}`;
}

export function formatDate(value?: string | null) {
  if (!value) return '—';
  try {
    return toLatinDigits(new Date(value).toLocaleDateString(DATE_LOCALE, { year: 'numeric', month: '2-digit', day: '2-digit' }));
  } catch { return '—'; }
}

export function formatTime(value?: string | null) {
  if (!value) return '—';
  try {
    return toLatinDigits(new Date(value).toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false }));
  } catch { return '—'; }
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—';
  return `${formatDate(value)} - ${formatTime(value)}`;
}

export function safePercent(value: number, total: number) {
  if (!total) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}
