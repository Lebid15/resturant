'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PageSection, StatusMessage } from '@/components/ui/PageBlocks';
import { restaurantNav } from '@/lib/nav';
import { buildCurrencySelectOptions } from '@/config/dashboardCore';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { assetUrl, formatDate, formatMoney, formatNumber, toLatinDigits } from '@/lib/format';
import { getMe, updateMe } from '@/services/auth';
import { getRestaurantProfile, getRestaurantSubscription, requestSubscriptionChange, updateRestaurantProfile } from '@/services/restaurant';
import type { CurrentUser } from '@/types/auth';
import type { Restaurant, RestaurantSubscriptionStatus } from '@/types/entities';

const timezoneBaseOptions = [
  { value: 'Asia/Damascus', key: 'timezoneDamascus' },
  { value: 'Europe/Istanbul', key: 'timezoneIstanbul' },
  { value: 'Asia/Riyadh', key: 'timezoneRiyadh' },
  { value: 'Asia/Dubai', key: 'timezoneDubai' },
] as const;

type SettingsTab = 'identity' | 'contact' | 'operation' | 'invoiceQr' | 'owner' | 'subscription';

type TabItem = {
  id: SettingsTab;
  icon: IconName;
  title: string;
  description: string;
};

export default function Page() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const currencyOptions = buildCurrencySelectOptions(locale);
  const settings = t.settingsPage;
  const advancedSettings = {
    invoiceQrTitle: locale === 'en' ? 'Invoice & QR settings' : 'إعدادات الفاتورة و QR',
    invoiceQrDescription: locale === 'en' ? 'Control receipt text and table QR print notes from one place.' : 'تحكم بنصوص الفاتورة وملاحظات طباعة QR للطاولات من مكان واحد.',
    receiptHeader: locale === 'en' ? 'Receipt header' : 'عنوان الفاتورة',
    receiptFooter: locale === 'en' ? 'Receipt footer' : 'نهاية الفاتورة',
    qrBaseUrl: locale === 'en' ? 'Public QR base URL' : 'رابط QR العام',
    qrBaseUrlHint: locale === 'en' ? 'Optional. Example: https://menu.example.com. Leave empty for current domain.' : 'اختياري. مثال: https://menu.example.com. اتركه فارغاً لاستخدام الدومين الحالي.',
    qrPrintNote: locale === 'en' ? 'QR print note' : 'ملاحظة طباعة QR',
    receiptShowLogo: locale === 'en' ? 'Show logo on receipt' : 'إظهار الشعار على الفاتورة',
    qrShowTableName: locale === 'en' ? 'Show table name on QR' : 'إظهار اسم الطاولة على QR',
  };
  const timezoneOptions = timezoneBaseOptions.map((item) => ({ value: item.value, label: settings[item.key] }));
  const localeOptions = [
    { value: 'ar', label: settings.languageArabic },
    { value: 'en', label: settings.languageEnglish },
  ];
  const themeOptions = [
    { value: 'system', label: settings.themeSystem },
    { value: 'light', label: settings.themeLight },
    { value: 'dark', label: settings.themeDark },
  ];

  const publicOrderModeOptions = [
    { value: 'menu_only', label: settings.orderModeMenuOnly },
    { value: 'reception_approval', label: settings.orderModeReceptionApproval },
    { value: 'direct_to_kitchen', label: settings.orderModeDirectToKitchen },
  ];

  const [activeTab, setActiveTab] = useState<SettingsTab>('identity');
  const [restaurant, setRestaurant] = useState<Partial<Restaurant>>({});
  const [owner, setOwner] = useState<Partial<CurrentUser> & { password?: string }>({});
  const [subscription, setSubscription] = useState<RestaurantSubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingRestaurant, setSavingRestaurant] = useState(false);
  const [savingOwner, setSavingOwner] = useState(false);
  const [restaurantMessage, setRestaurantMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });
  const [ownerMessage, setOwnerMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  const setRestaurantField = (key: keyof Restaurant, value: any) => setRestaurant((current) => ({ ...current, [key]: value }));
  const setOwnerField = (key: keyof CurrentUser | 'password', value: any) => setOwner((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    Promise.all([getRestaurantProfile(), getMe(), getRestaurantSubscription().catch(() => null)])
      .then(([profile, user, subscriptionInfo]) => {
        setRestaurant(profile);
        setOwner(user);
        setSubscription(subscriptionInfo);
      })
      .catch(() => {
        setRestaurantMessage({ type: 'error', text: settings.loadingError });
        toast.error(settings.loadingError);
      })
      .finally(() => setLoading(false));
  }, [settings.loadingError, toast]);

  const tabs: TabItem[] = useMemo(() => ([
    { id: 'identity', icon: 'utensils', title: settings.identityTitle, description: settings.identityDescription },
    { id: 'contact', icon: 'restaurants', title: settings.contactTitle, description: settings.contactDescription },
    { id: 'operation', icon: 'settings', title: settings.operationTitle, description: settings.operationDescription },
    { id: 'invoiceQr', icon: 'qr', title: advancedSettings.invoiceQrTitle, description: advancedSettings.invoiceQrDescription },
    { id: 'owner', icon: 'user', title: settings.ownerTitle, description: settings.ownerDescription },
    { id: 'subscription', icon: 'subscriptions', title: settings.subscriptionTitle, description: settings.subscriptionDescription },
  ]), [settings, advancedSettings.invoiceQrTitle, advancedSettings.invoiceQrDescription]);

  const stats = useMemo(() => ([
    { label: settings.menuLink, value: restaurant.slug ? `/menu/${restaurant.slug}` : '—' },
    { label: settings.tablesCount, value: toLatinDigits(String(restaurant.tables_count ?? '—')) },
    { label: settings.currentCurrency, value: restaurant.currency ?? 'SYP' },
    { label: settings.ordersStatus, value: restaurant.allow_public_orders === false || restaurant.public_order_mode === 'menu_only' ? settings.disabled : settings.enabled },
  ]), [restaurant, settings]);

  async function saveRestaurant(e: React.FormEvent) {
    e.preventDefault();
    setSavingRestaurant(true);
    setRestaurantMessage({ type: '', text: '' });
    try {
      const updated = await updateRestaurantProfile({
        name: restaurant.name,
        logo_url: restaurant.logo_url,
        cover_image_url: restaurant.cover_image_url,
        phone: restaurant.phone,
        whatsapp: restaurant.whatsapp,
        address: restaurant.address,
        city: restaurant.city,
        country: restaurant.country,
        description: restaurant.description,
        primary_color: restaurant.primary_color,
        secondary_color: restaurant.secondary_color,
        default_locale: restaurant.default_locale,
        timezone: restaurant.timezone,
        theme_mode: restaurant.theme_mode,
        currency: restaurant.currency,
        is_open: restaurant.is_open,
        allow_public_orders: restaurant.allow_public_orders,
        public_order_mode: restaurant.public_order_mode,
        require_staff_acceptance: restaurant.require_staff_acceptance,
        enable_kitchen_screen: restaurant.enable_kitchen_screen,
        enable_waiter_screen: restaurant.enable_waiter_screen,
        enable_kitchen_printing: restaurant.enable_kitchen_printing,
        enable_table_reservations: restaurant.enable_table_reservations,
        enable_reservation_preorder: restaurant.enable_reservation_preorder,
        enable_outside_orders: restaurant.enable_outside_orders,
        require_online_payment_for_reservations: restaurant.require_online_payment_for_reservations,
        receipt_header: restaurant.receipt_header,
        receipt_footer: restaurant.receipt_footer,
        receipt_show_logo: restaurant.receipt_show_logo,
        qr_public_base_url: restaurant.qr_public_base_url,
        qr_print_note: restaurant.qr_print_note,
        qr_show_table_name: restaurant.qr_show_table_name,
        tables_count: Number(restaurant.tables_count || 1),
      });
      setRestaurant(updated);
      setRestaurantMessage({ type: 'success', text: settings.savedRestaurant });
      toast.success(settings.savedRestaurant);
    } catch (error: any) {
      const errorText = error?.message || settings.saveRestaurantError;
      setRestaurantMessage({ type: 'error', text: errorText });
      toast.error(errorText);
    } finally {
      setSavingRestaurant(false);
    }
  }

  async function saveOwner(e: React.FormEvent) {
    e.preventDefault();
    setSavingOwner(true);
    setOwnerMessage({ type: '', text: '' });
    try {
      const payload: Partial<CurrentUser> & { password?: string } = {
        name: owner.name,
        username: owner.username,
        email: owner.email,
        phone: owner.phone,
      };
      if (owner.password?.trim()) payload.password = owner.password.trim();
      const updated = await updateMe(payload);
      setOwner({ ...updated, password: '' });
      setOwnerMessage({ type: 'success', text: settings.savedOwner });
      toast.success(settings.savedOwner);
    } catch (error: any) {
      const errorText = error?.message || settings.saveOwnerError;
      setOwnerMessage({ type: 'error', text: errorText });
      toast.error(errorText);
    } finally {
      setSavingOwner(false);
    }
  }

  async function sendSubscriptionRequest(requestType: 'upgrade' | 'renewal' | 'new_plan') {
    try {
      await requestSubscriptionChange(requestType);
      toast.success(requestType === 'upgrade' ? settings.upgradeRequested : settings.renewRequested);
    } catch (error: any) {
      toast.error(error?.message || settings.subscriptionRequestError);
    }
  }

  const activeTabItem = tabs.find((tab) => tab.id === activeTab) ?? { id: 'identity', icon: 'utensils', title: settings.identityTitle, description: settings.identityDescription };

  return (
    <AppShell title={settings.title} navItems={restaurantNav}>
      <div className="grid gap-5 font-tajawal-strong">
        <section className="relative overflow-hidden rounded-[1.9rem] border border-border bg-card/86 p-4 shadow-[0_18px_55px_rgba(15,23,42,.08)] backdrop-blur-2xl lg:p-5">
          <div className="pointer-events-none absolute -top-20 start-10 h-48 w-48 rounded-full bg-primary/15 blur-3xl" />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-3xl border border-primary/15 bg-primary/10 text-primary shadow-sm">
                {restaurant.logo_url ? <img src={assetUrl(restaurant.logo_url)} alt="logo" className="h-full w-full object-cover" /> : <Icon name="utensils" className="h-8 w-8" />}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-black tracking-tight lg:text-4xl">{restaurant.name || settings.title}</h1>
                <p className="mt-1 text-sm font-bold leading-6 text-muted">{settings.description}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {stats.map((item) => (
                <div key={item.label} className="rounded-2xl border border-border bg-background/45 px-3 py-2.5 text-center shadow-sm">
                  <p className="text-[11px] font-black text-muted">{item.label}</p>
                  <p className="mt-1 truncate text-sm font-black text-foreground" dir={item.value.startsWith('/menu') ? 'ltr' : 'rtl'}>{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[1.9rem] border border-border bg-card/86 p-3 shadow-[0_18px_55px_rgba(15,23,42,.07)] backdrop-blur-2xl">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`group flex min-h-[7.5rem] items-start gap-3 rounded-[1.5rem] border p-4 text-start transition hover:-translate-y-0.5 ${
                    isActive
                      ? 'border-primary/35 bg-primary/10 text-foreground shadow-lg shadow-primary/10'
                      : 'border-border bg-background/45 text-foreground hover:border-primary/25 hover:bg-primary/5'
                  }`}
                >
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition ${isActive ? 'border-primary/25 bg-primary text-white' : 'border-border bg-card text-primary group-hover:bg-primary/10'}`}>
                    <Icon name={tab.icon} className="h-6 w-6" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-black lg:text-lg">{tab.title}</span>
                    <span className="mt-1 line-clamp-2 block text-xs font-bold leading-5 text-muted">{tab.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === 'subscription' ? (
          <PageSection icon="subscriptions" title={settings.subscriptionTitle} description={settings.subscriptionDescription}>
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-[1.5rem] border border-border bg-background/45 p-5">
                <p className="text-xs font-black text-muted">{settings.currentPlan}</p>
                <p className="mt-2 text-2xl font-black">{subscription?.plan ? (locale === 'en' ? subscription.plan.name_en || subscription.plan.name_ar : subscription.plan.name_ar) : settings.noPlan}</p>
                <p className="mt-2 text-sm font-bold text-muted">{subscription?.plan?.features || settings.noPlanHint}</p>
              </div>
              <div className="rounded-[1.5rem] border border-border bg-background/45 p-5">
                <p className="text-xs font-black text-muted">{settings.subscriptionStatus}</p>
                <p className={`mt-2 text-2xl font-black ${subscription?.is_expired ? 'text-danger' : subscription?.is_expiring_soon ? 'text-warning' : 'text-success'}`}>{subscription?.status || restaurant.subscription_status || 'trial'}</p>
                <p className="mt-2 text-sm font-bold text-muted">{subscription?.days_remaining == null ? settings.daysUnknown : `${formatNumber(subscription.days_remaining)} ${settings.daysRemaining}`}</p>
              </div>
              <div className="rounded-[1.5rem] border border-border bg-background/45 p-5">
                <p className="text-xs font-black text-muted">{settings.subscriptionPeriod}</p>
                <p className="mt-2 text-lg font-black">{subscription?.start_date ? formatDate(subscription.start_date) : '—'} → {subscription?.end_date ? formatDate(subscription.end_date) : '—'}</p>
                <p className="mt-2 text-sm font-bold text-muted">{settings.planPrice}: {subscription?.plan ? formatMoney(subscription.plan.price) : '—'}</p>
              </div>
              <div className="rounded-[1.5rem] border border-border bg-background/45 p-5">
                <p className="text-xs font-black text-muted">{settings.maxProducts}</p>
                <p className="mt-2 text-3xl font-black">{subscription?.plan ? formatNumber(subscription.plan.max_products) : '—'}</p>
              </div>
              <div className="rounded-[1.5rem] border border-border bg-background/45 p-5">
                <p className="text-xs font-black text-muted">{settings.maxStaff}</p>
                <p className="mt-2 text-3xl font-black">{subscription?.plan ? formatNumber(subscription.plan.max_staff) : '—'}</p>
              </div>
              <div className="rounded-[1.5rem] border border-primary/20 bg-primary/10 p-5">
                <p className="text-sm font-black">{settings.subscriptionActions}</p>
                <p className="mt-2 text-xs font-bold leading-6 text-muted">{settings.subscriptionActionsHint}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button type="button" onClick={() => sendSubscriptionRequest('upgrade')}>{settings.requestUpgrade}</Button>
                  <Button type="button" variant="ghost" onClick={() => sendSubscriptionRequest('renewal')}>{settings.requestRenewal}</Button>
                </div>
              </div>
            </div>
          </PageSection>
        ) : activeTab !== 'owner' ? (
          <form onSubmit={saveRestaurant} className="grid gap-5">
            {activeTab === 'identity' ? (
              <PageSection icon="utensils" title={settings.identityTitle} description={settings.identityDescription}>
                <div className="grid gap-5">
                  <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
                    <ImageUploader label={settings.logoLabel} value={restaurant.logo_url} onChange={(url) => setRestaurantField('logo_url', url)} height="h-56" hint={settings.logoHint} />
                    <ImageUploader label={settings.coverLabel} value={restaurant.cover_image_url} onChange={(url) => setRestaurantField('cover_image_url', url)} height="h-72" hint={settings.coverHint} />
                  </div>

                  <div className="overflow-hidden rounded-[1.8rem] border border-border bg-background/45 shadow-sm">
                    <div className="relative min-h-56 bg-card md:min-h-72">
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/5" />
                      {restaurant.cover_image_url ? <img src={assetUrl(restaurant.cover_image_url)} alt="cover preview" className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 bg-gradient-to-br from-primary/25 to-black/10" />}
                      <div className="relative flex min-h-56 flex-col justify-end p-5 text-white md:min-h-72 md:p-7">
                        <div className="flex items-end gap-4">
                          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[1.5rem] border border-white/20 bg-white/95 text-3xl shadow-xl">
                            {restaurant.logo_url ? <img src={assetUrl(restaurant.logo_url)} alt="logo preview" className="h-full w-full object-cover" /> : <Icon name="utensils" className="h-9 w-9 text-primary" />}
                          </div>
                          <div>
                            <p className="text-xs font-black text-white/75">{locale === 'en' ? 'Public menu preview' : 'معاينة رأس المنيو العام'}</p>
                            <h3 className="mt-1 text-2xl font-black md:text-4xl">{restaurant.name || settings.restaurantName}</h3>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-2">
                    <Input label={settings.restaurantName} value={restaurant.name ?? ''} onChange={(e) => setRestaurantField('name', e.target.value)} />
                    <Input label={settings.restaurantSlug} value={restaurant.slug ?? ''} disabled hint={settings.slugHint} />
                    <Input label={settings.primaryColor} type="color" value={restaurant.primary_color ?? '#6366f1'} onChange={(e) => setRestaurantField('primary_color', e.target.value)} className="h-14 p-2" />
                    <Input label={settings.secondaryColor} type="color" value={restaurant.secondary_color ?? '#111827'} onChange={(e) => setRestaurantField('secondary_color', e.target.value)} className="h-14 p-2" />
                    <div className="lg:col-span-2">
                      <Textarea label={settings.restaurantDescription} value={restaurant.description ?? ''} onChange={(e) => setRestaurantField('description', e.target.value)} hint={settings.restaurantDescriptionHint} />
                    </div>
                  </div>
                </div>
              </PageSection>
            ) : null}

            {activeTab === 'contact' ? (
              <PageSection icon="restaurants" title={settings.contactTitle} description={settings.contactDescription}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <Input label={settings.phone} value={restaurant.phone ?? ''} onChange={(e) => setRestaurantField('phone', e.target.value)} />
                  <Input label={settings.whatsapp} value={restaurant.whatsapp ?? ''} onChange={(e) => setRestaurantField('whatsapp', e.target.value)} />
                  <Input label={settings.city} value={restaurant.city ?? ''} onChange={(e) => setRestaurantField('city', e.target.value)} />
                  <Input label={settings.country} value={restaurant.country ?? ''} onChange={(e) => setRestaurantField('country', e.target.value)} />
                  <div className="md:col-span-2">
                    <Input label={settings.address} value={restaurant.address ?? ''} onChange={(e) => setRestaurantField('address', e.target.value)} />
                  </div>
                </div>
              </PageSection>
            ) : null}

            {activeTab === 'operation' ? (
              <PageSection icon="settings" title={settings.operationTitle} description={settings.operationDescription}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Select label={settings.currency} value={restaurant.currency ?? 'SYP'} onChange={(e) => setRestaurantField('currency', e.target.value)} options={currencyOptions} hint={settings.currencyHint} />
                  <Input label={settings.tablesCountField} type="number" min={1} max={500} value={restaurant.tables_count ?? 1} onChange={(e) => setRestaurantField('tables_count', Number(e.target.value))} />
                  <Select label={settings.defaultLanguage} value={restaurant.default_locale ?? 'ar'} onChange={(e) => setRestaurantField('default_locale', e.target.value)} options={localeOptions} />
                  <Select label={settings.timezone} value={restaurant.timezone ?? 'Asia/Damascus'} onChange={(e) => setRestaurantField('timezone', e.target.value)} options={timezoneOptions} />
                  <Select label={settings.themeMode} value={restaurant.theme_mode ?? 'system'} onChange={(e) => setRestaurantField('theme_mode', e.target.value)} options={themeOptions} />
                  <Select label={settings.publicOrderMode} value={restaurant.public_order_mode ?? 'reception_approval'} onChange={(e) => {
                    const value = e.target.value as Restaurant['public_order_mode'];
                    setRestaurant((current) => ({
                      ...current,
                      public_order_mode: value,
                      allow_public_orders: value !== 'menu_only',
                      require_staff_acceptance: value === 'reception_approval',
                    }));
                  }} options={publicOrderModeOptions} hint={settings.publicOrderModeHint} />
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.isOpen}</span>
                    <input type="checkbox" checked={restaurant.is_open !== false} onChange={(e) => setRestaurantField('is_open', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.allowQrOrders}</span>
                    <input type="checkbox" checked={restaurant.allow_public_orders !== false && restaurant.public_order_mode !== 'menu_only'} onChange={(e) => setRestaurant((current) => ({ ...current, allow_public_orders: e.target.checked, public_order_mode: e.target.checked ? (current.public_order_mode === 'menu_only' ? 'reception_approval' : current.public_order_mode) : 'menu_only' }))} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.requireStaffAcceptance}</span>
                    <input type="checkbox" checked={restaurant.public_order_mode === 'reception_approval' || restaurant.require_staff_acceptance === true} onChange={(e) => setRestaurant((current) => ({ ...current, require_staff_acceptance: e.target.checked, public_order_mode: e.target.checked ? 'reception_approval' : 'direct_to_kitchen', allow_public_orders: true }))} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.enableKitchenScreen}</span>
                    <input type="checkbox" checked={restaurant.enable_kitchen_screen !== false} onChange={(e) => setRestaurantField('enable_kitchen_screen', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.enableWaiterScreen}</span>
                    <input type="checkbox" checked={restaurant.enable_waiter_screen !== false} onChange={(e) => setRestaurantField('enable_waiter_screen', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{settings.enableKitchenPrinting}</span>
                    <input type="checkbox" checked={restaurant.enable_kitchen_printing !== false} onChange={(e) => setRestaurantField('enable_kitchen_printing', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                </div>

                <div className="mt-6 rounded-[1.6rem] border border-primary/20 bg-primary/5 p-4">
                  <div className="mb-4">
                    <h3 className="text-xl font-black">{locale === 'en' ? 'Reservations & outside orders' : 'الحجوزات والطلبات الخارجية'}</h3>
                    <p className="mt-1 text-sm font-bold leading-7 text-muted">
                      {locale === 'en'
                        ? 'Separate these options from normal in-house QR ordering. Any reservation pre-order or outside order must be confirmed by electronic payment.'
                        : 'هذه الخيارات منفصلة عن طلبات QR داخل المطعم. أي طلب مسبق مع حجز أو طلب من خارج المطعم يجب أن يكون بدفع إلكتروني قبل اعتماده.'}
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <label className="flex min-h-[5rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/65 px-4 py-3 text-sm font-black">
                      <span>{locale === 'en' ? 'Allow table reservations' : 'السماح بحجز الطاولات'}</span>
                      <input
                        type="checkbox"
                        checked={restaurant.enable_table_reservations === true}
                        onChange={(e) => setRestaurant((current) => ({
                          ...current,
                          enable_table_reservations: e.target.checked,
                          enable_reservation_preorder: e.target.checked ? current.enable_reservation_preorder : false,
                        }))}
                        className="h-5 w-5 accent-[var(--color-primary)]"
                      />
                    </label>
                    <label className="flex min-h-[5rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/65 px-4 py-3 text-sm font-black">
                      <span>{locale === 'en' ? 'Allow pre-order with reservation' : 'السماح بطلب مسبق مع الحجز'}</span>
                      <input
                        type="checkbox"
                        checked={restaurant.enable_table_reservations === true && restaurant.enable_reservation_preorder === true}
                        disabled={restaurant.enable_table_reservations !== true}
                        onChange={(e) => setRestaurant((current) => ({
                          ...current,
                          enable_reservation_preorder: e.target.checked,
                          require_online_payment_for_reservations: e.target.checked ? true : current.require_online_payment_for_reservations,
                        }))}
                        className="h-5 w-5 accent-[var(--color-primary)] disabled:opacity-40"
                      />
                    </label>
                    <label className="flex min-h-[5rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/65 px-4 py-3 text-sm font-black">
                      <span>{locale === 'en' ? 'Allow outside ordering' : 'السماح بالطلب من خارج المطعم'}</span>
                      <input
                        type="checkbox"
                        checked={restaurant.enable_outside_orders === true}
                        onChange={(e) => setRestaurant((current) => ({
                          ...current,
                          enable_outside_orders: e.target.checked,
                          require_online_payment_for_reservations: e.target.checked ? true : current.require_online_payment_for_reservations,
                        }))}
                        className="h-5 w-5 accent-[var(--color-primary)]"
                      />
                    </label>
                    <label className="flex min-h-[5rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/65 px-4 py-3 text-sm font-black">
                      <span>{locale === 'en' ? 'Require electronic payment' : 'اشتراط الدفع الإلكتروني'}</span>
                      <input
                        type="checkbox"
                        checked={restaurant.require_online_payment_for_reservations !== false}
                        onChange={(e) => setRestaurantField('require_online_payment_for_reservations', e.target.checked)}
                        className="h-5 w-5 accent-[var(--color-primary)]"
                      />
                    </label>
                  </div>
                  {(restaurant.enable_reservation_preorder || restaurant.enable_outside_orders) && restaurant.require_online_payment_for_reservations === false ? (
                    <div className="mt-4 rounded-2xl border border-warning/25 bg-warning/10 p-3 text-sm font-black leading-7 text-warning">
                      {locale === 'en'
                        ? 'Warning: reservation pre-orders and outside orders should require electronic payment before confirmation.'
                        : 'تنبيه: الطلب المسبق مع الحجز والطلب من خارج المطعم يجب أن يكونا بدفع إلكتروني قبل التأكيد.'}
                    </div>
                  ) : null}
                </div>
              </PageSection>
            ) : null}

            {activeTab === 'invoiceQr' ? (
              <PageSection icon="qr" title={advancedSettings.invoiceQrTitle} description={advancedSettings.invoiceQrDescription}>
                <div className="grid gap-4 md:grid-cols-2">
                  <Input label={advancedSettings.receiptHeader} value={restaurant.receipt_header ?? ''} onChange={(e) => setRestaurantField('receipt_header', e.target.value)} />
                  <Input label={advancedSettings.qrBaseUrl} value={restaurant.qr_public_base_url ?? ''} onChange={(e) => setRestaurantField('qr_public_base_url', e.target.value)} hint={advancedSettings.qrBaseUrlHint} />
                  <Textarea label={advancedSettings.receiptFooter} value={restaurant.receipt_footer ?? ''} onChange={(e) => setRestaurantField('receipt_footer', e.target.value)} />
                  <Textarea label={advancedSettings.qrPrintNote} value={restaurant.qr_print_note ?? ''} onChange={(e) => setRestaurantField('qr_print_note', e.target.value)} />
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{advancedSettings.receiptShowLogo}</span>
                    <input type="checkbox" checked={restaurant.receipt_show_logo !== false} onChange={(e) => setRestaurantField('receipt_show_logo', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                  <label className="flex min-h-[4.3rem] items-center justify-between gap-3 rounded-2xl border border-border bg-background/45 px-4 py-3 text-sm font-black">
                    <span>{advancedSettings.qrShowTableName}</span>
                    <input type="checkbox" checked={restaurant.qr_show_table_name !== false} onChange={(e) => setRestaurantField('qr_show_table_name', e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                  </label>
                </div>
              </PageSection>
            ) : null}


            <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[1.5rem] border border-border bg-card/90 p-3 shadow-[0_18px_55px_rgba(15,23,42,.12)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-black text-muted">{activeTabItem.title}</p>
                <StatusMessage type={restaurantMessage.type} text={restaurantMessage.text} />
              </div>
              <Button type="submit" disabled={savingRestaurant || loading} className="min-w-44 text-base">
                <Icon name="check" className="h-5 w-5" />
                {savingRestaurant ? t.common.saving : settings.saveRestaurant}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={saveOwner} className="grid gap-5">
            <PageSection icon="user" title={settings.ownerTitle} description={settings.ownerDescription}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Input label={settings.ownerName} value={owner.name ?? ''} onChange={(e) => setOwnerField('name', e.target.value)} />
                <Input label={settings.username} value={owner.username ?? ''} onChange={(e) => setOwnerField('username', e.target.value)} />
                <Input label={settings.newPassword} type="password" value={owner.password ?? ''} onChange={(e) => setOwnerField('password', e.target.value)} hint={settings.passwordHint} />
                <Input label={settings.phone} value={owner.phone ?? ''} onChange={(e) => setOwnerField('phone', e.target.value)} />
                <Input label={settings.email} type="email" value={owner.email ?? ''} onChange={(e) => setOwnerField('email', e.target.value)} />
                <div className="rounded-2xl border border-border bg-background/45 p-4">
                  <p className="text-xs font-black text-muted">{settings.role}</p>
                  <p className="mt-2 text-lg font-black">{settings.ownerRole}</p>
                </div>
              </div>
            </PageSection>

            <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[1.5rem] border border-border bg-card/90 p-3 shadow-[0_18px_55px_rgba(15,23,42,.12)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-black text-muted">{activeTabItem.title}</p>
                <StatusMessage type={ownerMessage.type} text={ownerMessage.text} />
              </div>
              <Button type="submit" disabled={savingOwner || loading} className="min-w-44 text-base">
                <Icon name="check" className="h-5 w-5" />
                {savingOwner ? t.common.saving : settings.saveOwner}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
