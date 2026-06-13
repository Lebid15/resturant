import type { IconName } from '@/components/ui/Icon';
import type { Locale } from '@/i18n/config';
import type { UserRole } from '@/types/auth';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary';
export type DashboardArea = 'restaurant' | 'admin';

export type LocalizedText = {
  ar: string;
  en: string;
};

export type DashboardNavItem = {
  href: string;
  label: string;
  labelEn: string;
  icon: IconName;
  area: DashboardArea;
  roles?: UserRole[];
  group?: 'operations' | 'menu' | 'management' | 'insights' | 'system';
};

export const roleDefinitions: Record<UserRole, LocalizedText & { dashboardLabel: LocalizedText }> = {
  platform_admin: { ar: 'مدير المنصة', en: 'Platform Admin', dashboardLabel: { ar: 'لوحة إدارة المنصة', en: 'Platform Console' } },
  restaurant_owner: { ar: 'صاحب المطعم', en: 'Restaurant Owner', dashboardLabel: { ar: 'لوحة صاحب المطعم', en: 'Owner Dashboard' } },
  restaurant_manager: { ar: 'مدير المطعم', en: 'Restaurant Manager', dashboardLabel: { ar: 'لوحة مدير المطعم', en: 'Manager Dashboard' } },
  orders_staff: { ar: 'موظف الطلبات', en: 'Orders Staff', dashboardLabel: { ar: 'لوحة الطلبات', en: 'Orders Console' } },
  cashier: { ar: 'كاشير', en: 'Cashier', dashboardLabel: { ar: 'لوحة الكاشير', en: 'Cashier Console' } },
  kitchen_staff: { ar: 'موظف مطبخ', en: 'Kitchen Staff', dashboardLabel: { ar: 'لوحة المطبخ', en: 'Kitchen Console' } },
  waiter: { ar: 'نادل / ويتر', en: 'Waiter', dashboardLabel: { ar: 'لوحة الويتر', en: 'Waiter Console' } },
};

export const restaurantStaffRoles: UserRole[] = [
  'restaurant_owner',
  'restaurant_manager',
  'orders_staff',
  'cashier',
  'kitchen_staff',
  'waiter',
];

export const employeeRoleOptions = [
  { value: 'orders_staff', ar: 'موظف طلبات', en: 'Orders Staff' },
  { value: 'cashier', ar: 'كاشير', en: 'Cashier' },
  { value: 'kitchen_staff', ar: 'موظف مطبخ', en: 'Kitchen Staff' },
  { value: 'waiter', ar: 'نادل / ويتر', en: 'Waiter' },
  { value: 'restaurant_manager', ar: 'مدير مطعم', en: 'Restaurant Manager' },
] as const;

export const adminNav = [
  { href: '/admin/dashboard', label: 'الرئيسية', labelEn: 'Dashboard', icon: 'home', area: 'admin', roles: ['platform_admin'] },
  { href: '/admin/restaurants', label: 'المطاعم', labelEn: 'Restaurants', icon: 'restaurants', area: 'admin', roles: ['platform_admin'] },
  { href: '/admin/plans', label: 'الباقات', labelEn: 'Plans', icon: 'plans', area: 'admin', roles: ['platform_admin'] },
  { href: '/admin/subscriptions', label: 'الاشتراكات', labelEn: 'Subscriptions', icon: 'subscriptions', area: 'admin', roles: ['platform_admin'] },
  { href: '/admin/settings', label: 'إعدادات المنصة', labelEn: 'Platform Settings', icon: 'settings', area: 'admin', roles: ['platform_admin'] },
] as const satisfies readonly DashboardNavItem[];

export const restaurantNav = [
  { href: '/restaurant/dashboard', label: 'الرئيسية', labelEn: 'Dashboard', icon: 'home', area: 'restaurant', group: 'operations', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/orders?status=all', label: 'كل الطلبات', labelEn: 'All orders', icon: 'orders', area: 'restaurant', group: 'operations', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/orders/new', label: 'طلبات جديدة', labelEn: 'New orders', icon: 'bell', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders/preparing', label: 'قيد التجهيز', labelEn: 'Preparing', icon: 'utensils', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders/ready', label: 'جاهزة', labelEn: 'Ready', icon: 'check', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders/delivered', label: 'مسلمة', labelEn: 'Delivered', icon: 'orders', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders/bills', label: 'الفواتير', labelEn: 'Bills', icon: 'reports', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders/table-service', label: 'طلبات خدمة الطاولات', labelEn: 'Table service requests', icon: 'bell', area: 'restaurant', group: 'operations', roles: ['orders_staff', 'cashier'] },
  { href: '/orders?status=kitchen', label: 'طلبات المطبخ', labelEn: 'Kitchen orders', icon: 'utensils', area: 'restaurant', group: 'operations', roles: ['kitchen_staff'] },
  { href: '/orders/shortages', label: 'النواقص', labelEn: 'Shortages', icon: 'warning', area: 'restaurant', group: 'operations', roles: ['kitchen_staff'] },
  { href: '/orders/ready', label: 'الطلبات الجاهزة', labelEn: 'Ready orders', icon: 'check', area: 'restaurant', group: 'operations', roles: ['waiter'] },
  { href: '/orders/table-service', label: 'خدمات الطاولة', labelEn: 'Table service', icon: 'bell', area: 'restaurant', group: 'operations', roles: ['waiter'] },
  { href: '/orders/tables', label: 'الطاولات', labelEn: 'Tables', icon: 'qr', area: 'restaurant', group: 'operations', roles: ['waiter'] },
  { href: '/orders/bills', label: 'الفواتير', labelEn: 'Bills', icon: 'reports', area: 'restaurant', group: 'operations', roles: ['waiter'] },
  { href: '/restaurant/categories', label: 'الأقسام', labelEn: 'Categories', icon: 'categories', area: 'restaurant', group: 'menu', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/products', label: 'الأصناف', labelEn: 'Items', icon: 'products', area: 'restaurant', group: 'menu', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/options', label: 'الإضافات والخيارات', labelEn: 'Options', icon: 'sparkles', area: 'restaurant', group: 'menu', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/offers', label: 'العروض والخصومات', labelEn: 'Offers', icon: 'offers', area: 'restaurant', group: 'menu', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/employees', label: 'الموظفون', labelEn: 'Employees', icon: 'employees', area: 'restaurant', group: 'management', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/reports', label: 'التقارير', labelEn: 'Reports', icon: 'reports', area: 'restaurant', group: 'insights', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/performance', label: 'أداء التشغيل', labelEn: 'Performance', icon: 'analytics', area: 'restaurant', group: 'insights', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/service-quality', label: 'جودة الخدمة', labelEn: 'Service Quality', icon: 'complaints', area: 'restaurant', group: 'insights', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/analytics', label: 'الإحصائيات', labelEn: 'Analytics', icon: 'analytics', area: 'restaurant', group: 'insights', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/complaints', label: 'الشكاوى', labelEn: 'Complaints', icon: 'complaints', area: 'restaurant', group: 'management', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/inventory', label: 'المخزون والنواقص', labelEn: 'Inventory & Shortages', icon: 'warning', area: 'restaurant', group: 'management', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/qr', label: 'QR والطاولات', labelEn: 'QR & Tables', icon: 'qr', area: 'restaurant', group: 'system', roles: ['restaurant_owner', 'restaurant_manager'] },
  { href: '/restaurant/settings', label: 'إعدادات المطعم', labelEn: 'Settings', icon: 'settings', area: 'restaurant', group: 'system', roles: ['restaurant_owner', 'restaurant_manager'] },
] as const satisfies readonly DashboardNavItem[];

export const orderStatusDefinitions = {
  new: { ar: 'جديد', en: 'New', fullAr: 'طلب جديد', fullEn: 'New order', tone: 'warning', next: ['preparing', 'cancelled'] },
  preparing: { ar: 'قيد التجهيز', en: 'Preparing', fullAr: 'طلب قيد التجهيز', fullEn: 'Preparing order', tone: 'primary', next: ['ready', 'cancelled'] },
  ready: { ar: 'جاهز', en: 'Ready', fullAr: 'طلب جاهز للتسليم', fullEn: 'Ready to serve', tone: 'success', next: ['delivered', 'cancelled'] },
  delivered: { ar: 'تم التسليم', en: 'Delivered', fullAr: 'تم التسليم', fullEn: 'Delivered', tone: 'success', next: [] },
  cancelled: { ar: 'ملغي', en: 'Cancelled', fullAr: 'طلب ملغي', fullEn: 'Cancelled order', tone: 'danger', next: [] },
} as const;

export const orderStatusOptions = [
  { value: 'all', ar: 'كل الطلبات', en: 'All orders' },
  ...Object.entries(orderStatusDefinitions).map(([value, meta]) => ({ value, ar: meta.ar, en: meta.en })),
];

export const actionableOrderStatuses = new Set(['new', 'preparing', 'ready']);


export const currencyDefinitions = {
  SYP: { ar: 'الليرة السورية', en: 'Syrian Pound', symbol: 'ل.س' },
  TRY: { ar: 'الليرة التركية', en: 'Turkish Lira', symbol: '₺' },
  USD: { ar: 'الدولار الأمريكي', en: 'US Dollar', symbol: '$' },
  EUR: { ar: 'اليورو', en: 'Euro', symbol: '€' },
  SAR: { ar: 'الريال السعودي', en: 'Saudi Riyal', symbol: 'ر.س' },
  AED: { ar: 'الدرهم الإماراتي', en: 'UAE Dirham', symbol: 'د.إ' },
} as const;

export const currencyOptions = Object.entries(currencyDefinitions).map(([value, item]) => ({
  value,
  labelAr: `${item.ar} — ${value}`,
  labelEn: `${item.en} — ${value}`,
  symbol: item.symbol,
}));



export const optionSelectionTypeDefinitions = {
  single: { ar: 'اختيار واحد', en: 'Single choice' },
  multiple: { ar: 'اختيار متعدد', en: 'Multiple choices' },
} as const;

export const offerTypeDefinitions = {
  general: { ar: 'عرض عام', en: 'General offer' },
  product: { ar: 'على صنف', en: 'Product offer' },
  category: { ar: 'على قسم', en: 'Category offer' },
  combo: { ar: 'كومبو', en: 'Combo' },
} as const;

export const discountTypeDefinitions = {
  percentage: { ar: 'نسبة مئوية', en: 'Percentage' },
  fixed: { ar: 'قيمة ثابتة', en: 'Fixed amount' },
  new_price: { ar: 'سعر جديد', en: 'New price' },
} as const;

export const feedbackStatusDefinitions = {
  new: { ar: 'جديدة', en: 'New', tone: 'warning' },
  in_review: { ar: 'قيد المعالجة', en: 'In review', tone: 'primary' },
  resolved: { ar: 'مغلقة', en: 'Resolved', tone: 'success' },
  archived: { ar: 'مؤرشفة', en: 'Archived', tone: 'neutral' },
} as const;

export const optionSelectionTypeOptions = Object.entries(optionSelectionTypeDefinitions).map(([value, item]) => ({ value, ar: item.ar, en: item.en }));
export const offerTypeOptions = Object.entries(offerTypeDefinitions).map(([value, item]) => ({ value, ar: item.ar, en: item.en }));
export const discountTypeOptions = Object.entries(discountTypeDefinitions).map(([value, item]) => ({ value, ar: item.ar, en: item.en }));
export const feedbackStatusOptions = [{ value: 'all', ar: 'كل الشكاوى', en: 'All complaints' }, ...Object.entries(feedbackStatusDefinitions).map(([value, item]) => ({ value, ar: item.ar, en: item.en }))];

export function getFeedbackStatusLabel(status?: string | null, locale: Locale = 'ar') {
  const item = feedbackStatusDefinitions[status as keyof typeof feedbackStatusDefinitions];
  if (!item) return status || '—';
  return locale === 'en' ? item.en : item.ar;
}

export function getFeedbackStatusTone(status?: string | null): Tone {
  const item = feedbackStatusDefinitions[status as keyof typeof feedbackStatusDefinitions];
  return (item?.tone ?? 'neutral') as Tone;
}

export function getOfferTypeLabel(type?: string | null, locale: Locale = 'ar') {
  const item = offerTypeDefinitions[type as keyof typeof offerTypeDefinitions];
  if (!item) return type || '—';
  return locale === 'en' ? item.en : item.ar;
}

export function getDiscountTypeLabel(type?: string | null, locale: Locale = 'ar') {
  const item = discountTypeDefinitions[type as keyof typeof discountTypeDefinitions];
  if (!item) return type || '—';
  return locale === 'en' ? item.en : item.ar;
}

export function getOptionSelectionTypeLabel(type?: string | null, locale: Locale = 'ar') {
  const item = optionSelectionTypeDefinitions[type as keyof typeof optionSelectionTypeDefinitions];
  if (!item) return type || '—';
  return locale === 'en' ? item.en : item.ar;
}

export const dashboardPageTitles: Record<string, LocalizedText> = {
  '/restaurant/dashboard': { ar: 'رئيسية المطعم', en: 'Restaurant Dashboard' },
  '/restaurant/orders': { ar: 'الطلبات', en: 'Orders' },
  '/restaurant/categories': { ar: 'الأقسام', en: 'Categories' },
  '/restaurant/products': { ar: 'الأصناف', en: 'Items' },
  '/restaurant/options': { ar: 'الإضافات والخيارات', en: 'Options' },
  '/restaurant/offers': { ar: 'العروض والخصومات', en: 'Offers & Discounts' },
  '/restaurant/employees': { ar: 'الموظفون', en: 'Employees' },
  '/restaurant/reports': { ar: 'التقارير', en: 'Reports' },
  '/restaurant/performance': { ar: 'أداء التشغيل', en: 'Operations Performance' },
  '/restaurant/service-quality': { ar: 'جودة الخدمة', en: 'Service Quality' },
  '/restaurant/analytics': { ar: 'الإحصائيات', en: 'Analytics' },
  '/restaurant/complaints': { ar: 'الشكاوى', en: 'Complaints' },
  '/restaurant/inventory': { ar: 'المخزون والنواقص', en: 'Inventory & Shortages' },
  '/restaurant/qr': { ar: 'QR والطاولات', en: 'QR & Tables' },
  '/restaurant/settings': { ar: 'إعدادات المطعم', en: 'Restaurant Settings' },
  '/orders': { ar: 'طلبات جديدة', en: 'New orders' },
  '/orders/new': { ar: 'طلبات جديدة', en: 'New orders' },
  '/orders/preparing': { ar: 'قيد التجهيز', en: 'Preparing' },
  '/orders/ready': { ar: 'جاهزة', en: 'Ready' },
  '/orders/delivered': { ar: 'مسلمة', en: 'Delivered' },
  '/orders/bills': { ar: 'الفواتير', en: 'Bills' },
  '/orders/table-service': { ar: 'طلبات خدمة الطاولات', en: 'Table service requests' },
  '/orders/tables': { ar: 'الطاولات', en: 'Tables' },
  '/orders/shortages': { ar: 'النواقص', en: 'Shortages' },
  '/admin/dashboard': { ar: 'الرئيسية العامة', en: 'Platform Dashboard' },
  '/admin/restaurants': { ar: 'المطاعم', en: 'Restaurants' },
  '/admin/plans': { ar: 'الباقات', en: 'Plans' },
  '/admin/subscriptions': { ar: 'الاشتراكات', en: 'Subscriptions' },
  '/admin/settings': { ar: 'إعدادات المنصة', en: 'Platform Settings' },
};

export function localize(text: LocalizedText | undefined, locale: Locale, fallback = '') {
  if (!text) return fallback;
  return locale === 'en' ? text.en : text.ar;
}

export function getRoleLabel(role?: string | null, locale: Locale = 'ar') {
  const item = roleDefinitions[role as UserRole];
  if (!item) return role || '—';
  return localize(item, locale, role || '—');
}

export function getRoleDashboardLabel(role?: string | null, locale: Locale = 'ar') {
  const item = roleDefinitions[role as UserRole];
  if (!item) return locale === 'en' ? 'System User' : 'مستخدم النظام';
  return localize(item.dashboardLabel, locale);
}

export function getNavLabel(item: DashboardNavItem, locale: Locale = 'ar') {
  return locale === 'en' ? item.labelEn : item.label;
}

export function canAccessNavItem(item: DashboardNavItem, role?: string | null) {
  if (!item.roles?.length) return true;
  if (!role) return false;
  return item.roles.includes(role as UserRole);
}

export function getOrderStatusLabel(status?: string | null, locale: Locale = 'ar', full = false) {
  const item = orderStatusDefinitions[status as keyof typeof orderStatusDefinitions];
  if (!item) return status || '—';
  if (full) return locale === 'en' ? item.fullEn : item.fullAr;
  return locale === 'en' ? item.en : item.ar;
}

export function getOrderStatusTone(status?: string | null): Tone {
  const item = orderStatusDefinitions[status as keyof typeof orderStatusDefinitions];
  return (item?.tone ?? 'neutral') as Tone;
}

export function buildCurrencySelectOptions(locale: Locale = 'ar') {
  return currencyOptions.map((item) => ({
    value: item.value,
    label: locale === 'en' ? item.labelEn : item.labelAr,
  }));
}

export function buildRoleSelectOptions(locale: Locale = 'ar') {
  return employeeRoleOptions.map((item) => ({
    value: item.value,
    label: locale === 'en' ? item.en : item.ar,
  }));
}
