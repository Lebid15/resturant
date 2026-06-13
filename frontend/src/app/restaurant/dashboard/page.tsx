'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { restaurantNav } from '@/lib/nav';
import { assetUrl, formatDate, formatMoney, formatNumber, formatTime, safePercent } from '@/lib/format';
import { getOwnerDashboardSummary, getRestaurantProfile, getTodayReport, getTopProductsReport, listComplaints, listEmployees, listOffers, listOrders, updateRestaurantProfile } from '@/services/restaurant';
import { getAuthenticatedWebSocketUrl } from '@/services/api/client';
import type { Complaint, Offer, Order, OwnerDashboardSummary, Restaurant, TopProductReport, User } from '@/types/entities';

type TodayReport = { orders_count: number; sales_total: string; statuses: Record<string, number> };
type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

type MetricLinkProps = {
  href: string;
  title: string;
  value: string | number;
  hint: string;
  icon: IconName;
  tone?: Tone;
};

const toneStyles: Record<Tone, { card: string; icon: string; bar: string; text: string }> = {
  primary: {
    card: 'hover:border-primary/35 hover:shadow-primary/10',
    icon: 'bg-primary/12 text-primary ring-primary/20',
    bar: 'from-primary to-cyan-400',
    text: 'text-primary',
  },
  success: {
    card: 'hover:border-success/35 hover:shadow-success/10',
    icon: 'bg-success/12 text-success ring-success/20',
    bar: 'from-success to-emerald-300',
    text: 'text-success',
  },
  warning: {
    card: 'hover:border-warning/35 hover:shadow-warning/10',
    icon: 'bg-warning/12 text-warning ring-warning/20',
    bar: 'from-warning to-amber-300',
    text: 'text-warning',
  },
  danger: {
    card: 'hover:border-danger/35 hover:shadow-danger/10',
    icon: 'bg-danger/12 text-danger ring-danger/20',
    bar: 'from-danger to-rose-300',
    text: 'text-danger',
  },
  neutral: {
    card: 'hover:border-border hover:shadow-slate-500/10',
    icon: 'bg-muted/10 text-muted ring-muted/20',
    bar: 'from-muted to-slate-300',
    text: 'text-muted',
  },
};

function MetricLink({ href, title, value, hint, icon, tone = 'primary' }: MetricLinkProps) {
  const styles = toneStyles[tone];
  return (
    <Link href={href} className="group block h-full focus:outline-none focus:ring-2 focus:ring-primary/35 focus:ring-offset-2 focus:ring-offset-background">
      <Card className={`relative h-full overflow-hidden p-0 transition duration-200 group-hover:-translate-y-1 group-hover:shadow-2xl ${styles.card}`}>
        <div className="absolute -top-16 end-0 h-36 w-36 rounded-full bg-primary/10 blur-3xl transition group-hover:scale-125" />
        <div className="relative flex h-full flex-col justify-between gap-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-black text-muted">{title}</p>
              <p className="mt-3 text-3xl font-black tracking-tight lg:text-[2rem]" dir="ltr">{value}</p>
            </div>
            <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-[1.15rem] ring-1 ${styles.icon}`}>
              <Icon name={icon} className="h-6 w-6" />
            </span>
          </div>
          <div>
            <p className="min-h-10 text-xs font-extrabold leading-5 text-muted">{hint}</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-background/70">
              <div className={`h-full rounded-full bg-gradient-to-r ${styles.bar}`} />
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function DashboardSkeleton({ loadingText }: { loadingText: string }) {
  return (
    <div className="grid gap-5">
      <Card className="overflow-hidden">
        <div className="flex animate-pulse flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-24 w-24 rounded-[2rem] bg-muted/15" />
            <div className="grid gap-3">
              <div className="h-7 w-72 max-w-full rounded-full bg-muted/15" />
              <div className="h-4 w-96 max-w-full rounded-full bg-muted/10" />
              <div className="h-4 w-60 max-w-full rounded-full bg-muted/10" />
            </div>
          </div>
          <div className="h-32 rounded-[1.5rem] bg-muted/10 lg:w-[380px]" />
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-40 animate-pulse rounded-[1.35rem] border border-border bg-card/55" />)}
      </div>
      <Card><p className="font-black text-muted">{loadingText}</p></Card>
    </div>
  );
}

function isOfferActive(offer: Offer) {
  if (!offer.is_active) return false;
  if (offer.ends_at && new Date(offer.ends_at) < new Date()) return false;
  return true;
}

function countItems(order: Order) {
  return order.items?.reduce((total, item) => total + Number(item.quantity || 0), 0) ?? 0;
}

function compareActiveOrdersOldestFirst(a: Order, b: Order) {
  const dateDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  if (dateDiff !== 0) return dateDiff;
  return a.id - b.id;
}

function getOrderItemsSummary(order: Order) {
  const items = order.items ?? [];
  if (items.length === 0) return '—';
  const visibleItems = items.slice(0, 3).map((item) => `${item.product_name_snapshot} × ${formatNumber(item.quantity)}`);
  const remaining = items.length - visibleItems.length;
  return remaining > 0 ? `${visibleItems.join('، ')} +${formatNumber(remaining)}` : visibleItems.join('، ');
}

export default function RestaurantDashboardPage() {
  const { dictionary: t, locale } = useApp();
  const toast = useToast();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [report, setReport] = useState<TodayReport | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductReport[]>([]);
  const [ownerSummary, setOwnerSummary] = useState<OwnerDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [copyDone, setCopyDone] = useState(false);

  async function load(showSkeleton = false) {
    if (showSkeleton) setLoading(true);
    const [profile, today, ords, emps, offersResult, complaintsResult, topProductsResult, ownerSummaryResult] = await Promise.allSettled([
      getRestaurantProfile(),
      getTodayReport(),
      listOrders(),
      listEmployees(),
      listOffers(true),
      listComplaints('new'),
      getTopProductsReport({ limit: 5 }),
      getOwnerDashboardSummary(),
    ]);
    if (profile.status === 'fulfilled') setRestaurant(profile.value);
    if (today.status === 'fulfilled') setReport(today.value);
    if (ords.status === 'fulfilled') setOrders(ords.value);
    if (emps.status === 'fulfilled') setEmployees(emps.value);
    if (offersResult.status === 'fulfilled') setOffers(offersResult.value);
    if (complaintsResult.status === 'fulfilled') setComplaints(complaintsResult.value);
    if (topProductsResult.status === 'fulfilled') setTopProducts(topProductsResult.value);
    if (ownerSummaryResult.status === 'fulfilled') setOwnerSummary(ownerSummaryResult.value);
    setLoading(false);
  }

  useEffect(() => {
    load(true);
    const interval = window.setInterval(() => load(false), 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!restaurant?.id || typeof window === 'undefined') return;
    let reconnectTimer: number | undefined;
    let socket: WebSocket | null = null;
    let isClosed = false;
    const connect = () => {
      if (isClosed) return;
      const socketUrl = getAuthenticatedWebSocketUrl(`/ws/restaurants/${restaurant.id}/orders`);
      if (!socketUrl) return;
      socket = new WebSocket(socketUrl);
      socket.onmessage = () => load(false);
      socket.onclose = () => {
        if (!isClosed) reconnectTimer = window.setTimeout(connect, 5000);
      };
      socket.onerror = () => socket?.close();
    };
    connect();
    return () => {
      isClosed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [restaurant?.id]);

  const statusCounts = report?.statuses ?? {};
  const newCount = statusCounts.new ?? 0;
  const preparingCount = statusCounts.preparing ?? 0;
  const readyCount = statusCounts.ready ?? 0;
  const deliveredCount = statusCounts.delivered ?? 0;
  const cancelledCount = statusCounts.cancelled ?? 0;
  const ordersToday = report?.orders_count ?? 0;
  const salesToday = Number(report?.sales_total ?? 0);
  const activeOrdersCount = newCount + preparingCount + readyCount;
  const avgOrder = ordersToday ? salesToday / ordersToday : 0;
  const cancellationPercent = safePercent(cancelledCount, ordersToday);
  const activeOffers = useMemo(() => offers.filter(isOfferActive).length, [offers]);
  const topProduct = topProducts[0];
  const menuUrl = restaurant ? `/menu/${restaurant.slug}` : '#';
  const isEnglish = locale === 'en';
  const ownerLabels = {
    ownerControl: isEnglish ? 'Owner control center' : 'مركز تحكم صاحب المطعم',
    ownerHint: isEnglish ? 'Operational quality, menu readiness, service issues, shortages, and subscription health in one place.' : 'جودة التشغيل، جاهزية المنيو، طلبات الخدمة، النواقص، وحالة الاشتراك من مكان واحد.',
    menuReadiness: isEnglish ? 'Menu readiness' : 'جاهزية المنيو',
    serviceQuality: isEnglish ? 'Service quality' : 'جودة الخدمة',
    inventoryShortages: isEnglish ? 'Kitchen shortages' : 'نواقص المطبخ',
    subscriptionHealth: isEnglish ? 'Subscription health' : 'حالة الاشتراك',
    missingImages: isEnglish ? 'Missing images' : 'أصناف بدون صور',
    missingDescriptions: isEnglish ? 'Missing descriptions' : 'أصناف بدون وصف',
    missingPrep: isEnglish ? 'Missing prep time' : 'بدون وقت تحضير',
    unavailableItems: isEnglish ? 'Unavailable items' : 'أصناف غير متوفرة',
    openRequests: isEnglish ? 'Open service requests' : 'طلبات خدمة مفتوحة',
    openComplaints: isEnglish ? 'Open complaints' : 'شكاوى مفتوحة',
    overdueOrders: isEnglish ? 'Overdue orders' : 'طلبات متأخرة',
    criticalShortages: isEnglish ? 'Critical shortages' : 'نواقص حرجة',
    activeTables: isEnglish ? 'Active tables' : 'طاولات فعالة',
    staff: isEnglish ? 'Staff' : 'الموظفون',
    recommendations: isEnglish ? 'Smart recommendations' : 'توصيات تشغيلية',
    latestShortages: isEnglish ? 'Latest shortages' : 'آخر النواقص',
    noRecommendations: isEnglish ? 'No urgent recommendations right now.' : 'لا توجد توصيات عاجلة حالياً.',
    noShortages: isEnglish ? 'No shortages recorded.' : 'لا توجد نواقص مسجلة.',
    openInventory: isEnglish ? 'Open inventory' : 'فتح النواقص',
    daysRemaining: isEnglish ? 'days remaining' : 'يوم متبقي',
  };

  const latestOrders = useMemo(() => {
    return orders
      .filter((order) => ['new', 'preparing', 'ready'].includes(order.status))
      .sort(compareActiveOrdersOldestFirst)
      .slice(0, 6);
  }, [orders]);

  async function toggleOpen() {
    if (!restaurant) return;
    try {
      const updated = await updateRestaurantProfile({ is_open: !restaurant.is_open });
      setRestaurant(updated);
      toast.success(updated.is_open ? t.dashboardPage.ordersOpened : t.dashboardPage.ordersClosed);
    } catch {
      toast.error(t.common.error);
    }
  }

  async function copyLink() {
    if (!restaurant) return;
    await navigator.clipboard.writeText(`${window.location.origin}/menu/${restaurant.slug}`);
    setCopyDone(true);
    toast.success(t.dashboardPage.linkCopied);
    window.setTimeout(() => setCopyDone(false), 1500);
  }

  return (
    <AppShell title={t.dashboardPage.title} navItems={restaurantNav}>
      {loading ? (
        <DashboardSkeleton loadingText={t.dashboardPage.loading} />
      ) : (
        <div className="grid gap-5">
          <Card className="relative overflow-hidden p-0">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,.24),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,.14),transparent_32%)]" />
            <div className="relative grid gap-5 p-5 xl:grid-cols-[1fr_390px] xl:items-stretch">
              <div className="flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="relative grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-[2rem] border border-border bg-background/55 shadow-2xl shadow-primary/10">
                    {restaurant?.logo_url ? (
                      <img src={assetUrl(restaurant.logo_url)} alt={restaurant.name} className="h-full w-full object-cover" />
                    ) : (
                      <Icon name="utensils" className="h-12 w-12 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-3xl font-black tracking-tight lg:text-5xl">{restaurant?.name ?? t.dashboardPage.restaurantFallback}</h2>
                      <Badge tone={restaurant?.is_open ? 'success' : 'danger'}>{restaurant?.is_open ? t.common.open : t.common.closed}</Badge>
                    </div>
                    <p className="mt-3 max-w-3xl text-sm font-extrabold leading-7 text-muted lg:text-base">{t.dashboardPage.description}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-border bg-background/55 px-3 py-1.5 text-xs font-black text-muted">{t.dashboardPage.link}: <b className="text-foreground" dir="ltr">{restaurant?.slug}</b></span>
                      <span className="rounded-full border border-border bg-background/55 px-3 py-1.5 text-xs font-black text-muted">{t.dashboardPage.tables}: <b className="text-foreground" dir="ltr">{formatNumber(restaurant?.tables_count ?? 0)}</b></span>
                      <span className="rounded-full border border-border bg-background/55 px-3 py-1.5 text-xs font-black text-muted">{t.dashboardPage.currency}: <b className="text-foreground" dir="ltr">{restaurant?.currency ?? 'SYP'}</b></span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-3xl border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{t.dashboardPage.activeOrders}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(activeOrdersCount)}</p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{t.dashboardPage.salesToday}</p>
                    <p className="mt-2 text-2xl font-black" dir="ltr">{formatMoney(salesToday, restaurant?.currency)}</p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{t.dashboardPage.topItemToday}</p>
                    <p className="mt-2 truncate text-xl font-black">{topProduct?.name ?? t.dashboardPage.noTopItem}</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 rounded-[1.7rem] border border-border bg-card/70 p-4 shadow-xl shadow-slate-950/5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-muted">{t.dashboardPage.publicMenu}</p>
                    <h3 className="mt-1 text-xl font-black">{t.dashboardPage.receivingOrders}</h3>
                  </div>
                  <Badge tone="primary">{t.dashboardPage.generalQr}</Badge>
                </div>
                <div className="break-all rounded-2xl border border-border bg-background/65 p-3 text-sm font-bold text-muted" dir="ltr">
                  {restaurant ? `${typeof window !== 'undefined' ? window.location.origin : ''}/menu/${restaurant.slug}` : '—'}
                </div>
                <div className="grid gap-2">
                  <Button onClick={toggleOpen} variant={restaurant?.is_open ? 'danger' : 'success'}>{restaurant?.is_open ? t.dashboardPage.closeOrders : t.dashboardPage.openOrders}</Button>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button onClick={copyLink} variant="ghost">{copyDone ? t.dashboardPage.copied : t.dashboardPage.copyLink}</Button>
                    <Link href={menuUrl} target="_blank" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-black text-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/20">
                      <Icon name="external" className="h-4 w-4" />
                      <span>{t.dashboardPage.openMenu}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {ownerSummary ? (
            <Card className="p-0">
              <div className="border-b border-border p-5">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h3 className="text-2xl font-black">{ownerLabels.ownerControl}</h3>
                    <p className="mt-1 text-sm font-bold text-muted">{ownerLabels.ownerHint}</p>
                  </div>
                  <Badge tone={ownerSummary.menu_quality.score >= 80 ? 'success' : ownerSummary.menu_quality.score >= 55 ? 'warning' : 'danger'}>{ownerLabels.menuReadiness}: {formatNumber(ownerSummary.menu_quality.score)}%</Badge>
                </div>
              </div>
              <div className="grid gap-4 p-5 xl:grid-cols-[1.2fr_.8fr]">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.menuReadiness}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.menu_quality.score)}%</p>
                    <p className="mt-2 text-xs font-bold text-muted">{ownerLabels.missingImages}: {formatNumber(ownerSummary.menu_quality.products_without_image)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.serviceQuality}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.service.open_service_requests + ownerSummary.service.open_complaints)}</p>
                    <p className="mt-2 text-xs font-bold text-muted">{ownerLabels.openRequests}: {formatNumber(ownerSummary.service.open_service_requests)} • {ownerLabels.openComplaints}: {formatNumber(ownerSummary.service.open_complaints)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.inventoryShortages}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.inventory.open_shortages)}</p>
                    <p className="mt-2 text-xs font-bold text-danger">{ownerLabels.criticalShortages}: {formatNumber(ownerSummary.inventory.critical_shortages)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.subscriptionHealth}</p>
                    <p className={`mt-2 text-2xl font-black ${ownerSummary.subscription.is_expired ? 'text-danger' : 'text-success'}`}>{ownerSummary.subscription.status}</p>
                    <p className="mt-2 text-xs font-bold text-muted">{ownerSummary.subscription.days_remaining == null ? '—' : `${formatNumber(ownerSummary.subscription.days_remaining)} ${ownerLabels.daysRemaining}`}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.overdueOrders}</p>
                    <p className={`mt-2 text-3xl font-black ${ownerSummary.operations.overdue_orders ? 'text-danger' : 'text-success'}`} dir="ltr">{formatNumber(ownerSummary.operations.overdue_orders)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.unavailableItems}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.menu_quality.products_unavailable)}</p>
                    <p className="mt-2 text-xs font-bold text-muted">{ownerLabels.missingPrep}: {formatNumber(ownerSummary.menu_quality.products_without_preparation)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.activeTables}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.resources.active_tables)} / {formatNumber(ownerSummary.resources.tables_total)}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border bg-background/45 p-4">
                    <p className="text-xs font-black text-muted">{ownerLabels.staff}</p>
                    <p className="mt-2 text-3xl font-black" dir="ltr">{formatNumber(ownerSummary.resources.staff_count)}</p>
                  </div>
                </div>

                <div className="grid gap-4">
                  <div className="rounded-[1.35rem] border border-border bg-background/45 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-lg font-black">{ownerLabels.recommendations}</h4>
                      <Icon name="sparkles" className="h-5 w-5 text-primary" />
                    </div>
                    <div className="mt-3 grid gap-2">
                      {ownerSummary.recommendations.length === 0 ? (
                        <p className="rounded-2xl border border-border bg-card/60 p-3 text-sm font-bold text-muted">{ownerLabels.noRecommendations}</p>
                      ) : ownerSummary.recommendations.slice(0, 4).map((item) => (
                        <Link key={item.code} href={item.action_url || '/restaurant/dashboard'} className="block rounded-2xl border border-border bg-card/60 p-3 transition hover:border-primary/35 hover:bg-primary/5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-black">{isEnglish ? item.title_en : item.title_ar}</p>
                            <Badge tone={item.severity === 'critical' ? 'danger' : item.severity === 'high' ? 'warning' : 'primary'}>{item.severity}</Badge>
                          </div>
                          <p className="mt-1 text-xs font-bold leading-5 text-muted">{isEnglish ? item.description_en : item.description_ar}</p>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.35rem] border border-border bg-background/45 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-lg font-black">{ownerLabels.latestShortages}</h4>
                      <Link href="/restaurant/inventory" className="text-xs font-black text-primary hover:underline">{ownerLabels.openInventory}</Link>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {ownerSummary.inventory.latest_shortages.length === 0 ? (
                        <p className="rounded-2xl border border-border bg-card/60 p-3 text-sm font-bold text-muted">{ownerLabels.noShortages}</p>
                      ) : ownerSummary.inventory.latest_shortages.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/60 p-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-black">{item.item_name}</p>
                            <p className="mt-1 text-xs font-bold text-muted">{item.category || '—'} • {item.current_quantity || '—'} {item.unit || ''}</p>
                          </div>
                          <Badge tone={item.severity === 'critical' ? 'danger' : item.severity === 'high' ? 'warning' : 'neutral'}>{item.severity}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ) : null}

          <div>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="text-2xl font-black">{t.dashboardPage.operationalMetrics}</h3>
                <p className="mt-1 text-sm font-bold text-muted">{t.dashboardPage.operationalMetricsHint}</p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.ordersToday} value={formatNumber(ordersToday)} hint={t.dashboardPage.openOrdersSection} icon="orders" />
              <MetricLink href="/restaurant/reports" title={t.dashboardPage.salesToday} value={formatMoney(salesToday, restaurant?.currency)} hint={t.dashboardPage.openReportsSection} icon="reports" tone="success" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.activeOrders} value={formatNumber(activeOrdersCount)} hint={t.dashboardPage.activeOrdersHint} icon="bell" tone="warning" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.readyOrders} value={formatNumber(readyCount)} hint={t.dashboardPage.readyForServing} icon="check" tone="success" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.newOrders} value={formatNumber(newCount)} hint={t.dashboardPage.needsFollowUp} icon="bell" tone="warning" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.preparingOrders} value={formatNumber(preparingCount)} hint={t.dashboardPage.teamWorking} icon="utensils" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.deliveredOrders} value={formatNumber(deliveredCount)} hint={t.dashboardPage.completedOrders} icon="check" tone="success" />
              <MetricLink href="/restaurant/orders" title={t.dashboardPage.cancelledOrders} value={formatNumber(cancelledCount)} hint={t.dashboardPage.watchCancellation} icon="warning" tone="danger" />
              <MetricLink href="/restaurant/reports" title={t.dashboardPage.cancellationRate} value={`${formatNumber(cancellationPercent)}%`} hint={t.dashboardPage.openReportsSection} icon="analytics" tone={cancellationPercent > 15 ? 'danger' : 'neutral'} />
              <MetricLink href="/restaurant/reports" title={t.dashboardPage.averageOrder} value={formatMoney(avgOrder, restaurant?.currency)} hint={t.dashboardPage.openReportsSection} icon="analytics" />
              <MetricLink href="/restaurant/reports" title={t.dashboardPage.topItemToday} value={topProduct?.name ?? t.dashboardPage.noTopItem} hint={t.dashboardPage.openReportsSection} icon="products" tone="success" />
              <MetricLink href="/restaurant/employees" title={t.dashboardPage.employees} value={formatNumber(employees.length)} hint={t.dashboardPage.manageTeam} icon="employees" />
              <MetricLink href="/restaurant/offers" title={t.dashboardPage.activeOffers} value={formatNumber(activeOffers)} hint={t.dashboardPage.manageOffers} icon="offers" tone="warning" />
              <MetricLink href="/restaurant/complaints" title={t.dashboardPage.newComplaints} value={formatNumber(complaints.length)} hint={t.dashboardPage.followComplaints} icon="complaints" tone="danger" />
            </div>
          </div>

          <Card className="p-0">
            <div className="border-b border-border p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-2xl font-black">{t.dashboardPage.currentOrders}</h3>
                  <p className="mt-1 text-sm font-bold text-muted">{t.dashboardPage.currentOrdersHint}</p>
                </div>
                <Link href="/restaurant/orders" className="inline-flex items-center gap-2 rounded-2xl border border-border bg-background/55 px-4 py-2 text-sm font-black text-primary transition hover:bg-primary hover:text-white">
                  <span>{t.dashboardPage.viewAll}</span>
                  <Icon name="chevronLeft" className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {latestOrders.length === 0 ? (
              <div className="p-5"><SmartEmpty title={t.dashboardPage.noActiveOrdersTitle} description={t.dashboardPage.noActiveOrdersDescription} icon="🧾" /></div>
            ) : (
              <div className="p-5">
                <div className="overflow-hidden rounded-[1.35rem] border border-border bg-background/45 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="min-w-[1040px] w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-border bg-card/85 text-xs font-black text-muted">
                          <th className="px-4 py-4 text-start">{t.dashboardPage.orderNumber}</th>
                          <th className="px-4 py-4 text-start">{t.order.date}</th>
                          <th className="px-4 py-4 text-start">{t.order.time}</th>
                          <th className="px-4 py-4 text-start">{t.order.tableNumber}</th>
                          <th className="px-4 py-4 text-start">{t.dashboardPage.itemsCount}</th>
                          <th className="min-w-[260px] px-4 py-4 text-start">{t.dashboardPage.items}</th>
                          <th className="px-4 py-4 text-start">{t.dashboardPage.status}</th>
                          <th className="px-4 py-4 text-start">{t.order.total}</th>
                          <th className="px-4 py-4 text-start">{t.dashboardPage.action}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {latestOrders.map((order) => (
                          <tr key={order.id} className="group border-b border-border/70 transition last:border-b-0 hover:bg-primary/5">
                            <td className="px-4 py-4 align-middle">
                              <Link href="/restaurant/orders" className="font-black text-primary" dir="ltr">#{order.order_number}</Link>
                            </td>
                            <td className="px-4 py-4 align-middle font-extrabold" dir="ltr">{formatDate(order.created_at)}</td>
                            <td className="px-4 py-4 align-middle font-extrabold" dir="ltr">{formatTime(order.created_at)}</td>
                            <td className="px-4 py-4 align-middle">
                              <span className="inline-flex items-center rounded-full bg-card px-3 py-1.5 text-xs font-black" dir="ltr">{formatNumber(order.table_number)}</span>
                            </td>
                            <td className="px-4 py-4 align-middle font-black" dir="ltr">{formatNumber(countItems(order))}</td>
                            <td className="px-4 py-4 align-middle">
                              <p className="max-w-[360px] truncate font-extrabold text-foreground" title={getOrderItemsSummary(order)}>{getOrderItemsSummary(order)}</p>
                            </td>
                            <td className="px-4 py-4 align-middle"><StatusBadge status={order.status} /></td>
                            <td className="px-4 py-4 align-middle font-black" dir="ltr">{formatMoney(order.total, restaurant?.currency)}</td>
                            <td className="px-4 py-4 align-middle">
                              <Link href="/restaurant/orders" className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-xs font-black text-primary transition hover:border-primary hover:bg-primary hover:text-white">
                                <span>{t.dashboardPage.openOrder}</span>
                                <Icon name="chevronLeft" className="h-4 w-4 transition group-hover:-translate-x-1" />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
