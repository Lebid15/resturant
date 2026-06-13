'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { Icon, isIconName, type IconName } from '@/components/ui/Icon';
import { useApp } from '@/components/providers/AppProviders';
import { getMe, logout } from '@/services/auth';
import { getRestaurantProfile } from '@/services/restaurant';
import type { CurrentUser } from '@/types/auth';
import type { Restaurant } from '@/types/entities';
import { toLatinDigits } from '@/lib/format';
import { applyRestaurantBrandTheme, clearRestaurantBrandTheme, getRestaurantDisplayName, getRestaurantLogoSrc } from '@/lib/restaurantBrand';
import { canAccessNavItem, dashboardPageTitles, getNavLabel, getRoleDashboardLabel, getRoleLabel, localize } from '@/config/dashboardCore';

export interface NavItem { href: string; label: string; labelEn?: string; icon?: IconName | string; roles?: readonly string[]; }

function formatTopbarDate(value: Date, locale: 'ar' | 'en') {
  return toLatinDigits(value.toLocaleDateString(locale === 'en' ? 'en-US' : 'ar-SY-u-nu-latn', {
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }));
}

function formatTopbarTime(value: Date, locale: 'ar' | 'en') {
  return toLatinDigits(value.toLocaleTimeString(locale === 'en' ? 'en-US' : 'ar-SY-u-nu-latn', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }));
}

function renderNavIcon(icon?: string, active = false) {
  if (isIconName(icon)) return <Icon name={icon} className={active ? 'text-white' : 'text-primary'} />;
  return <span className="text-base">{icon ?? '•'}</span>;
}

function ActionButton({ label, icon, onClick }: { label: string; icon: IconName; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-card/70 text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/10 hover:text-primary"
      title={label}
      aria-label={label}
    >
      <Icon name={icon} className="transition group-hover:scale-110" />
    </button>
  );
}

function SidebarUserPanel({ user, locale, logoutLabel, fallbackUser, checkingUser }: { user: CurrentUser | null; locale: 'ar' | 'en'; logoutLabel: string; fallbackUser: string; checkingUser: string }) {
  const initials = user?.name?.trim()?.slice(0, 2) || user?.username?.slice(0, 2) || 'SM';
  return (
    <div className="relative shrink-0 border-t border-white/10 pt-3">
      <div className="relative overflow-hidden rounded-[1.45rem] border border-border bg-background/55 p-2.5 shadow-[0_18px_50px_rgba(15,23,42,.10)]">
        <div className="pointer-events-none absolute -top-10 end-0 h-24 w-24 rounded-full bg-primary/20 blur-2xl" />
        <div className="relative flex items-center gap-2.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-success text-xs font-black text-white shadow-lg shadow-primary/20">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-black">{user?.name ?? fallbackUser}</p>
            <p className="truncate text-[11px] font-bold text-muted">{user ? getRoleLabel(user.role, locale) : checkingUser}</p>
          </div>
          <span className="h-2.5 w-2.5 rounded-full bg-success shadow-[0_0_0_4px_rgba(16,185,129,.12)]" />
        </div>
        <button
          type="button"
          onClick={() => { logout(); window.location.href = '/login'; }}
          className="relative mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border border-danger/20 bg-danger/10 px-4 py-2.5 text-xs font-black text-danger transition hover:-translate-y-0.5 hover:bg-danger hover:text-white"
        >
          <Icon name="logout" className="h-4 w-4" />
          <span>{logoutLabel}</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ title, navItems, children }: { title: string; navItems: readonly NavItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale, theme, setTheme, dictionary } = useApp();
  const [now, setNow] = useState(() => new Date());
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const isRestaurantArea = pathname?.startsWith('/restaurant') || pathname?.startsWith('/orders');
  const operationalRoles = new Set(['orders_staff', 'cashier', 'kitchen_staff', 'waiter']);
  const operationalHomeHref =
    user?.role === 'waiter' ? '/orders/ready' :
    user?.role === 'kitchen_staff' ? '/orders?status=kitchen' :
    user?.role && operationalRoles.has(user.role) ? '/orders/new' :
    '/restaurant/dashboard';
  const homeHref = isRestaurantArea ? operationalHomeHref : '/admin/dashboard';
  const visibleNavItems = useMemo(
    () => navItems.filter((item) => canAccessNavItem(item as any, user?.role)),
    [navItems, user?.role]
  );
  const currentStatus = searchParams?.get('status') ?? null;
  const isNavItemActive = (item: NavItem) => {
    const [itemPath, itemQuery = ''] = item.href.split('?');
    if (itemPath !== pathname) return pathname?.startsWith(`${item.href}/`) ?? false;
    const itemStatus = new URLSearchParams(itemQuery).get('status');
    if (itemStatus) {
      if (itemStatus === 'all') return !currentStatus || currentStatus === 'all';
      return currentStatus === itemStatus;
    }
    return !currentStatus;
  };
  const activeItem = useMemo(
    () => visibleNavItems.find((item) => isNavItemActive(item)),
    [visibleNavItems, pathname, currentStatus]
  );
  const pageTitle = localize(dashboardPageTitles[pathname ?? ''], locale, title);
  const systemLabel = isRestaurantArea ? (user ? getRoleDashboardLabel(user.role, locale) : dictionary.app.restaurantSystem) : dictionary.app.platformSystem;
  const brandName = isRestaurantArea ? getRestaurantDisplayName(restaurant, dictionary.app.restaurantFallback ?? dictionary.app.shortName) : dictionary.app.shortName;
  const brandLogo = isRestaurantArea ? getRestaurantLogoSrc(restaurant) : null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    setUserLoading(true);
    getMe()
      .then((currentUser) => { if (mounted) setUser(currentUser); })
      .catch(() => { if (mounted) setUser(null); })
      .finally(() => { if (mounted) setUserLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!isRestaurantArea || !user?.restaurant_id) {
      setRestaurant(null);
      clearRestaurantBrandTheme();
      return () => { mounted = false; };
    }
    getRestaurantProfile()
      .then((profile) => {
        if (!mounted) return;
        setRestaurant(profile);
        applyRestaurantBrandTheme(profile);
      })
      .catch(() => {
        if (!mounted) return;
        setRestaurant(null);
      });
    return () => { mounted = false; };
  }, [isRestaurantArea, user?.restaurant_id]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!activeItem) return;
    if (canAccessNavItem(activeItem as any, user.role)) return;
    const fallback = visibleNavItems[0]?.href ?? (isRestaurantArea ? '/restaurant/orders' : '/login');
    router.replace(fallback);
  }, [activeItem, isRestaurantArea, router, user, userLoading, visibleNavItems]);

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      <aside className="sticky top-0 z-30 flex flex-col overflow-hidden border-b border-border bg-card/88 p-3 shadow-[0_18px_60px_rgba(15,23,42,.10)] backdrop-blur-2xl lg:h-screen lg:w-[292px] lg:shrink-0 lg:border-b-0 lg:border-e lg:p-3.5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary via-success to-warning opacity-90" />
        <div className="pointer-events-none absolute -top-24 start-6 h-52 w-52 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute bottom-28 end-0 h-40 w-40 rounded-full bg-success/10 blur-3xl" />

        <div className="relative mb-3 shrink-0 rounded-[1.55rem] border border-border bg-background/45 p-2.5 shadow-sm">
          <Link href={homeHref} className="flex min-w-0 items-center gap-3">
            <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary text-white shadow-xl shadow-primary/25">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,.45),transparent_45%)]" />
              {brandLogo ? <img src={brandLogo} alt={brandName} className="relative h-full w-full object-cover" /> : <Icon name={isRestaurantArea ? 'utensils' : 'sparkles'} className="relative h-6 w-6" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-black tracking-tight">{brandName}</p>
              <p className="truncate text-[11px] font-bold text-muted">{systemLabel}</p>
            </div>
          </Link>
        </div>

        <div className="relative lg:hidden">
          <nav className="flex gap-2 overflow-x-auto pb-1">
            {visibleNavItems.map((item) => {
              const active = isNavItemActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex min-w-max items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-black transition ${active ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'border border-border bg-background/55 text-muted hover:bg-background/80 hover:text-foreground'}`}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl transition ${active ? 'bg-white/15 text-white' : 'bg-card/70 text-primary'}`}>
                    {renderNavIcon(item.icon, active)}
                  </span>
                  <span>{getNavLabel(item as any, locale)}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <nav className="relative hidden min-h-0 flex-1 overflow-hidden lg:block" aria-label={dictionary.shell.sidebar}>
          <div className="grid h-full content-start gap-1.5">
            {visibleNavItems.map((item) => {
              const active = isNavItemActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group relative flex min-h-0 items-center gap-2.5 overflow-hidden rounded-2xl border px-2.5 py-2 text-sm font-black transition ${active ? 'border-primary/20 bg-primary text-white shadow-lg shadow-primary/20' : 'border-transparent text-muted hover:border-border hover:bg-background/55 hover:text-foreground'}`}
                >
                  {active ? <span className="absolute inset-y-2 end-0 w-1 rounded-s-full bg-white/80" /> : null}
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-2xl transition ${active ? 'bg-white/15 text-white' : 'border border-border bg-background/60 text-primary group-hover:border-primary/20 group-hover:bg-primary/10'}`}>
                    {renderNavIcon(item.icon, active)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{getNavLabel(item as any, locale)}</span>
                  <Icon name="chevronLeft" className={`h-4 w-4 shrink-0 transition ${active ? 'text-white/80' : 'text-muted/60 group-hover:-translate-x-0.5 group-hover:text-primary'}`} />
                </Link>
              );
            })}
          </div>
        </nav>

        <SidebarUserPanel user={user} locale={locale} logoutLabel={dictionary.auth.logout} fallbackUser={dictionary.shell.fallbackUser} checkingUser={dictionary.shell.checkingUser} />
      </aside>

      <main className="min-w-0 flex-1 p-3 lg:p-6">
        <header className="sticky top-3 z-20 mb-6 overflow-visible rounded-[1.75rem] border border-border bg-card/86 shadow-[0_18px_55px_rgba(15,23,42,.08)] backdrop-blur-2xl">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-[1.75rem] bg-gradient-to-l from-primary via-success to-warning opacity-80" />
          <div className="flex flex-col gap-3 p-3 lg:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-primary/15 bg-primary/10 text-primary shadow-sm">
                {renderNavIcon(activeItem?.icon ?? 'sparkles', false)}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-black tracking-tight lg:text-3xl">{pageTitle}</h1>
                {isRestaurantArea ? <p className="mt-0.5 truncate text-xs font-black text-muted">{brandName}</p> : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 xl:justify-end">
              <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-border bg-background/45 p-2">
                <div className="flex items-center gap-2 rounded-2xl bg-card/75 px-3 py-2 text-xs font-black text-muted shadow-sm">
                  <Icon name="calendar" className="h-4 w-4 text-primary" />
                  <span>{formatTopbarDate(now, locale)}</span>
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-card/75 px-3 py-2 text-xs font-black text-muted shadow-sm">
                  <Icon name="clock" className="h-4 w-4 text-primary" />
                  <span dir="ltr">{formatTopbarTime(now, locale)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-3xl border border-border bg-background/45 p-2">
                <NotificationBell />
                <ActionButton label={dictionary.common.refresh} icon="refresh" onClick={() => window.location.reload()} />
                <ActionButton label={dictionary.common.language} icon="globe" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} />
                <ActionButton label={theme === 'light' ? dictionary.common.darkMode : dictionary.common.lightMode} icon={theme === 'light' ? 'moon' : 'sun'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} />
              </div>
            </div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
