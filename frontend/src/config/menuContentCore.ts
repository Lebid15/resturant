import type { Category, Product } from '@/types/entities';
import type { Locale } from '@/i18n/config';

export type CategoryFilter = 'all' | 'active' | 'hidden' | 'missing-image' | 'empty';
export type ProductFilter = 'all' | 'available' | 'unavailable' | 'featured' | 'hidden' | 'missing-image' | 'missing-description' | 'missing-prep';

export const categoryFilterOptions = [
  { value: 'all', ar: 'كل الأقسام', en: 'All categories' },
  { value: 'active', ar: 'الأقسام الظاهرة', en: 'Visible categories' },
  { value: 'hidden', ar: 'الأقسام المخفية', en: 'Hidden categories' },
  { value: 'missing-image', ar: 'بدون صور', en: 'Missing images' },
  { value: 'empty', ar: 'بدون أصناف', en: 'Empty categories' },
] as const satisfies readonly { value: CategoryFilter; ar: string; en: string }[];

export const productFilterOptions = [
  { value: 'all', ar: 'كل الأصناف', en: 'All items' },
  { value: 'available', ar: 'المتوفرة', en: 'Available' },
  { value: 'unavailable', ar: 'غير المتوفرة', en: 'Unavailable' },
  { value: 'featured', ar: 'المميزة', en: 'Featured' },
  { value: 'hidden', ar: 'المخفية', en: 'Hidden' },
  { value: 'missing-image', ar: 'بدون صور', en: 'Missing images' },
  { value: 'missing-description', ar: 'بدون وصف', en: 'Missing description' },
  { value: 'missing-prep', ar: 'بدون وقت تحضير', en: 'Missing prep time' },
] as const satisfies readonly { value: ProductFilter; ar: string; en: string }[];

export function localizeMenuText(ar?: string | null, en?: string | null, locale: Locale = 'ar', fallback = '—') {
  const primary = locale === 'en' ? en : ar;
  const secondary = locale === 'en' ? ar : en;
  return primary?.trim() || secondary?.trim() || fallback;
}

export function getCategoryName(category: Category | undefined, locale: Locale = 'ar') {
  return localizeMenuText(category?.name_ar, category?.name_en, locale);
}

export function getProductName(product: Product | undefined, locale: Locale = 'ar') {
  return localizeMenuText(product?.name_ar, product?.name_en, locale);
}

export function getProductDescription(product: Product | undefined, locale: Locale = 'ar') {
  return localizeMenuText(product?.description_ar, product?.description_en, locale, '');
}

export function getCategoryFilterLabel(value: CategoryFilter, locale: Locale = 'ar') {
  const option = categoryFilterOptions.find((item) => item.value === value);
  return option ? (locale === 'en' ? option.en : option.ar) : value;
}

export function getProductFilterLabel(value: ProductFilter, locale: Locale = 'ar') {
  const option = productFilterOptions.find((item) => item.value === value);
  return option ? (locale === 'en' ? option.en : option.ar) : value;
}

export function categoryMatchesFilter(category: Category, filter: CategoryFilter, productCount = 0) {
  if (filter === 'active') return category.is_active;
  if (filter === 'hidden') return !category.is_active;
  if (filter === 'missing-image') return !category.image_url;
  if (filter === 'empty') return productCount === 0;
  return true;
}

export function productMatchesFilter(product: Product, filter: ProductFilter) {
  if (filter === 'available') return product.is_available;
  if (filter === 'unavailable') return !product.is_available;
  if (filter === 'featured') return product.is_featured;
  if (filter === 'hidden') return product.is_active === false;
  if (filter === 'missing-image') return !product.image_url;
  if (filter === 'missing-description') return !product.description_ar?.trim() && !product.description_en?.trim();
  if (filter === 'missing-prep') return !product.preparation_minutes;
  return true;
}

export function getCategoryQualityStats(categories: Category[], productCountByCategory: Record<number, number>) {
  return {
    total: categories.length,
    active: categories.filter((item) => item.is_active).length,
    missingImages: categories.filter((item) => !item.image_url).length,
    empty: categories.filter((item) => (productCountByCategory[item.id] ?? 0) === 0).length,
  };
}

export function getProductQualityStats(products: Product[]) {
  return {
    total: products.length,
    available: products.filter((item) => item.is_available).length,
    unavailable: products.filter((item) => !item.is_available).length,
    featured: products.filter((item) => item.is_featured).length,
    hidden: products.filter((item) => item.is_active === false).length,
    missingImages: products.filter((item) => !item.image_url).length,
    missingDescription: products.filter((item) => !item.description_ar?.trim() && !item.description_en?.trim()).length,
    missingPrep: products.filter((item) => !item.preparation_minutes).length,
  };
}

export function getMenuQualityScore(stats: { total: number; missingImages: number; empty?: number; missingDescription?: number; missingPrep?: number }) {
  if (!stats.total) return 0;
  const problems = stats.missingImages + (stats.empty ?? 0) + (stats.missingDescription ?? 0) + (stats.missingPrep ?? 0);
  const max = stats.total * 3;
  return Math.max(0, Math.min(100, Math.round(100 - (problems / max) * 100)));
}
