'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { useApp } from '@/components/providers/AppProviders';
import { adminNav } from '@/lib/nav';
import { formatDate, formatNumber } from '@/lib/format';
import { getPlatformDashboard } from '@/services/platform';
import type { PlatformDashboard, PlatformRestaurantOverview, PlatformSubscriptionAlert } from '@/types/entities';

function badgeTone(value: string | boolean | null | undefined) {
  if (value === true || value === 'active' || value === 'open') return 'success' as const;
  if (value === 'trial' || value === 'warning') return 'warning' as const;
  if (value === false || value === 'expired' || value === 'suspended' || value === 'danger') return 'danger' as const;
  return 'neutral' as const;
}

function daysLabel(days?: number | null) {
  if (days === null || days === undefined) return '—';
  if (days < 0) return `${Math.abs(days)}-`;
  return String(days);
}

export default function Page() {
  const { dictionary: t, locale } = useApp();
  const p = t.platformPages;
  const [dashboard, setDashboard] = useState<PlatformDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    try {
      setDashboard(await getPlatformDashboard());
    } catch {
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const metrics = dashboard?.metrics;
  const restaurants = dashboard?.restaurants ?? [];
  const alerts = dashboard?.subscription_alerts ?? [];
  const notes = dashboard?.recent_notes ?? [];

  return (
    <AppShell title={t.admin.dashboard} navItems={adminNav}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black">{p.platformControlCenter}</h1>
            <p className="mt-2 text-sm font-bold text-muted">{p.platformControlHint}</p>
          </div>
          <Button type="button" variant="ghost" onClick={refresh} disabled={loading}>{t.common.refresh}</Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SmartMetricCard title={p.activeRestaurants} value={loading ? '—' : formatNumber(metrics?.active_restaurants ?? 0)} icon="restaurants" tone="success" />
          <SmartMetricCard title={p.ordersToday} value={loading ? '—' : formatNumber(metrics?.orders_today ?? 0)} icon="orders" tone="primary" />
          <SmartMetricCard title={p.expiringSoon} value={loading ? '—' : formatNumber(metrics?.expiring_soon_subscriptions ?? 0)} icon="warning" tone="warning" />
          <SmartMetricCard title={p.openPlatformNotes} value={loading ? '—' : formatNumber(metrics?.open_notes ?? 0)} icon="complaints" tone="neutral" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">{p.restaurantsNeedingAttention}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{p.restaurantsNeedingAttentionHint}</p>
              </div>
              <Link href="/admin/restaurants"><Button variant="ghost">{t.common.open}</Button></Link>
            </div>
            <div className="grid gap-3">
              {restaurants.slice(0, 8).map((restaurant: PlatformRestaurantOverview) => (
                <div key={restaurant.restaurant_id} className="rounded-3xl border border-border bg-background/45 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black">{restaurant.name}</p>
                        {restaurant.needs_attention ? <Badge tone="warning">{p.needsAttention}</Badge> : null}
                      </div>
                      <p className="mt-1 text-xs font-bold text-muted" dir="ltr">/menu/{restaurant.slug}</p>
                      {restaurant.last_note ? <p className="mt-2 line-clamp-2 text-xs font-bold text-muted">{restaurant.last_note}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={badgeTone(restaurant.is_active)}>{restaurant.is_active ? t.common.active : t.common.inactive}</Badge>
                      <Badge tone={badgeTone(restaurant.subscription_status)}>{restaurant.subscription_status}</Badge>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-2 text-xs font-black text-muted md:grid-cols-4">
                    <span>{p.ordersToday}: {formatNumber(restaurant.orders_today)}</span>
                    <span>{p.activeOrders}: {formatNumber(restaurant.active_orders)}</span>
                    <span>{p.products}: {formatNumber(restaurant.products_count)}</span>
                    <span>{p.daysRemaining}: {daysLabel(restaurant.subscription_days_remaining)}</span>
                  </div>
                </div>
              ))}
              {restaurants.length === 0 ? <p className="rounded-3xl border border-border bg-background/50 p-5 text-center text-sm font-black text-muted">{t.dashboardUi.noData}</p> : null}
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">{p.subscriptionAlerts}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{p.subscriptionAlertsHint}</p>
              </div>
              <Link href="/admin/subscriptions"><Button variant="ghost">{t.common.open}</Button></Link>
            </div>
            <div className="grid gap-3">
              {alerts.slice(0, 8).map((alert: PlatformSubscriptionAlert) => (
                <div key={alert.subscription_id} className="rounded-3xl border border-border bg-background/45 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-black">{alert.restaurant_name}</p>
                      <p className="mt-1 text-xs font-bold text-muted">{locale === 'en' && alert.plan_name_en ? alert.plan_name_en : alert.plan_name_ar}</p>
                    </div>
                    <Badge tone={badgeTone(alert.severity)}>{alert.days_remaining < 0 ? p.expired : `${alert.days_remaining} ${p.days}`}</Badge>
                  </div>
                  <p className="mt-3 text-xs font-bold text-muted">{p.endDate}: {formatDate(alert.end_date)}</p>
                </div>
              ))}
              {alerts.length === 0 ? <p className="rounded-3xl border border-border bg-background/50 p-5 text-center text-sm font-black text-muted">{p.noSubscriptionAlerts}</p> : null}
            </div>
          </Card>
        </div>

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black">{p.recentPlatformNotes}</h2>
              <p className="mt-1 text-sm font-bold text-muted">{p.recentPlatformNotesHint}</p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {notes.map((note) => (
              <div key={note.id} className="rounded-3xl border border-border bg-background/45 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone={badgeTone(note.priority)}>{note.priority}</Badge>
                  <Badge tone={badgeTone(note.status)}>{note.status}</Badge>
                </div>
                <p className="line-clamp-3 text-sm font-black">{note.title || note.note}</p>
                {note.title ? <p className="mt-2 line-clamp-2 text-xs font-bold text-muted">{note.note}</p> : null}
                <p className="mt-3 text-xs font-bold text-muted">{formatDate(note.created_at)}</p>
              </div>
            ))}
            {notes.length === 0 ? <p className="rounded-3xl border border-border bg-background/50 p-5 text-center text-sm font-black text-muted">{t.dashboardUi.noData}</p> : null}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
