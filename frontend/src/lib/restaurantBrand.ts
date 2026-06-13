import { assetUrl } from './format';
import type { Restaurant } from '@/types/entities';

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function normalizeHexColor(value?: string | null, fallback = '#6366f1') {
  const color = (value || '').trim();
  return HEX_COLOR_RE.test(color) ? color : fallback;
}

function hexToRgb(hex: string) {
  const normalized = normalizeHexColor(hex).replace('#', '');
  const value = normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized;
  const number = Number.parseInt(value, 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

export function applyRestaurantBrandTheme(restaurant?: Pick<Restaurant, 'primary_color' | 'secondary_color' | 'theme_mode'> | null) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const primary = normalizeHexColor(restaurant?.primary_color, '#6366f1');
  const secondary = normalizeHexColor(restaurant?.secondary_color, '#111827');
  const primaryRgb = hexToRgb(primary);
  root.style.setProperty('--color-primary', primary);
  root.style.setProperty('--brand-secondary', secondary);
  root.style.setProperty('--glow-primary', `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.23)`);
}

export function clearRestaurantBrandTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.removeProperty('--color-primary');
  root.style.removeProperty('--brand-secondary');
  root.style.removeProperty('--glow-primary');
}

export function getRestaurantLogoSrc(restaurant?: Pick<Restaurant, 'logo_url'> | null) {
  return restaurant?.logo_url ? assetUrl(restaurant.logo_url) : null;
}

export function getRestaurantDisplayName(restaurant?: Pick<Restaurant, 'name'> | null, fallback = 'Smart Menu') {
  return restaurant?.name?.trim() || fallback;
}
