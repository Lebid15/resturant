'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { restaurantNav } from '@/lib/nav';
import { formatDateTime, formatNumber } from '@/lib/format';
import { getRoleLabel } from '@/config/dashboardCore';
import { useApp } from '@/components/providers/AppProviders';
import { getPerformanceReport } from '@/services/restaurant';
import type { PerformanceReport } from '@/types/entities';

function todayISO() { return new Date().toISOString().slice(0, 10); }
function minutes(value: number | string | null | undefined, unit: string) { return `${formatNumber(value ?? 0)} ${unit}`; }

function BarRow({ label, value, max, meta }: { label: string; value: number; max: number; meta?: string }) {
  const width = max > 0 ? Math.max(5, Math.round((value / max) * 100)) : 0;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-black">{label}</span>
        <span className="font-bold text-muted">{meta ?? formatNumber(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-background/70">
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default function PerformancePage() {
  const { locale } = useApp();
  const isEn = locale === 'en';
  const labels = {
    title: isEn ? 'Operations performance' : 'أداء التشغيل',
    description: isEn ? 'Kitchen speed, waiter handoff, delayed orders, cancellation reasons, and staff activity.' : 'سرعة المطبخ، تسليم النادل، الطلبات المتأخرة، أسباب الإلغاء، ونشاط الموظفين.',
    from: isEn ? 'From' : 'من تاريخ',
    to: isEn ? 'To' : 'إلى تاريخ',
    refresh: isEn ? 'Refresh' : 'تحديث',
    loading: isEn ? 'Loading performance report...' : 'جاري تحميل تقرير الأداء...',
    loadError: isEn ? 'Could not load the performance report.' : 'تعذر تحميل تقرير الأداء.',
    min: isEn ? 'min' : 'دقيقة',
    orders: isEn ? 'orders' : 'طلبات',
    avgAccept: isEn ? 'Avg. reception accept' : 'متوسط قبول الاستقبال',
    avgKitchen: isEn ? 'Avg. kitchen preparation' : 'متوسط تجهيز المطبخ',
    avgWaiter: isEn ? 'Avg. waiter handoff' : 'متوسط تسليم النادل',
    overdue: isEn ? 'Overdue orders' : 'طلبات متأخرة',
    kitchenTitle: isEn ? 'Kitchen performance' : 'أداء المطبخ',
    waiterTitle: isEn ? 'Waiter performance' : 'أداء النادل',
    fastest: isEn ? 'Fastest' : 'الأسرع',
    slowest: isEn ? 'Slowest' : 'الأبطأ',
    average: isEn ? 'Average' : 'المتوسط',
    staffActivity: isEn ? 'Staff activity' : 'نشاط الموظفين',
    noStaff: isEn ? 'No staff activity in this period.' : 'لا يوجد نشاط موظفين ضمن هذه الفترة.',
    accepted: isEn ? 'Accepted' : 'قبول',
    sent: isEn ? 'Sent' : 'إرسال للمطبخ',
    prepared: isEn ? 'Prepared' : 'تجهيز',
    delivered: isEn ? 'Delivered' : 'تسليم',
    cancelled: isEn ? 'Cancelled' : 'إلغاء',
    actions: isEn ? 'Actions' : 'حركات',
    cancellationReasons: isEn ? 'Cancellation reasons' : 'أسباب الإلغاء',
    noCancellations: isEn ? 'No cancellation reasons in this period.' : 'لا توجد أسباب إلغاء ضمن هذه الفترة.',
    delayedOrders: isEn ? 'Delayed orders' : 'الطلبات المتأخرة',
    noDelayed: isEn ? 'No delayed orders. Good operation quality.' : 'لا توجد طلبات متأخرة. جودة التشغيل جيدة.',
    order: isEn ? 'Order' : 'الطلب',
    table: isEn ? 'Table' : 'الطاولة',
    elapsed: isEn ? 'Elapsed' : 'المنقضي',
    expected: isEn ? 'Expected' : 'المتوقع',
    delay: isEn ? 'Delay' : 'التأخير',
    date: isEn ? 'Date' : 'التاريخ',
  };

  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await getPerformanceReport({ start_date: from, end_date: to });
      setReport(data);
    } catch {
      setReport(null);
      setError(labels.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const maxActions = useMemo(() => Math.max(...(report?.staff_activity.map((item) => item.actions_count) ?? []), 0), [report]);
  const maxReasons = useMemo(() => Math.max(...(report?.cancellation_reasons.map((item) => item.count) ?? []), 0), [report]);

  return (
    <AppShell title={labels.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <Card>
          <div className="grid gap-4 lg:grid-cols-[220px_220px_1fr_auto] lg:items-end">
            <Input label={labels.from} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input label={labels.to} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <p className="text-sm font-bold leading-7 text-muted">{labels.description}</p>
            <Button onClick={refresh} disabled={loading}>{labels.refresh}</Button>
          </div>
        </Card>

        {loading ? <Card><p className="font-black text-muted">{labels.loading}</p></Card> : null}
        {error ? <Card><p className="font-black text-danger">{error}</p></Card> : null}

        {report ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <SmartMetricCard title={labels.avgAccept} value={minutes(report.summary.avg_accept_minutes, labels.min)} hint={`${formatNumber(report.summary.orders_count)} ${labels.orders}`} icon="🛎️" />
              <SmartMetricCard title={labels.avgKitchen} value={minutes(report.summary.avg_kitchen_minutes, labels.min)} hint={`${formatNumber(report.summary.prepared_count)} ${labels.prepared}`} icon="👨‍🍳" tone="primary" />
              <SmartMetricCard title={labels.avgWaiter} value={minutes(report.summary.avg_waiter_minutes, labels.min)} hint={`${formatNumber(report.summary.delivered_count)} ${labels.delivered}`} icon="🤵" tone="success" />
              <SmartMetricCard title={labels.overdue} value={formatNumber(report.summary.overdue_count)} hint={labels.delayedOrders} icon="⏱️" tone={report.summary.overdue_count ? 'danger' : 'success'} />
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <h2 className="text-xl font-black">{labels.kitchenTitle}</h2>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.average}</p><p className="mt-2 text-2xl font-black">{minutes(report.kitchen_performance.average_minutes, labels.min)}</p></div>
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.fastest}</p><p className="mt-2 text-2xl font-black">{minutes(report.kitchen_performance.fastest_minutes, labels.min)}</p></div>
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.slowest}</p><p className="mt-2 text-2xl font-black">{minutes(report.kitchen_performance.slowest_minutes, labels.min)}</p></div>
                </div>
              </Card>
              <Card>
                <h2 className="text-xl font-black">{labels.waiterTitle}</h2>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.average}</p><p className="mt-2 text-2xl font-black">{minutes(report.waiter_performance.average_minutes, labels.min)}</p></div>
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.fastest}</p><p className="mt-2 text-2xl font-black">{minutes(report.waiter_performance.fastest_minutes, labels.min)}</p></div>
                  <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.slowest}</p><p className="mt-2 text-2xl font-black">{minutes(report.waiter_performance.slowest_minutes, labels.min)}</p></div>
                </div>
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <h2 className="text-xl font-black">{labels.staffActivity}</h2>
                {report.staff_activity.length === 0 ? <SmartEmpty title={labels.noStaff} description={labels.description} icon="👥" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.staff_activity.map((item) => (
                      <div key={`${item.user_id}-${item.name}`} className="rounded-2xl border border-border bg-background/45 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div><p className="font-black">{item.name}</p><p className="text-xs font-bold text-muted">{getRoleLabel(item.role, locale)}</p></div>
                          <p className="text-sm font-black text-primary">{formatNumber(item.actions_count)} {labels.actions}</p>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-black text-muted md:grid-cols-5">
                          <span>{labels.accepted}: {formatNumber(item.accepted_count)}</span>
                          <span>{labels.sent}: {formatNumber(item.sent_to_kitchen_count)}</span>
                          <span>{labels.prepared}: {formatNumber(item.prepared_count)}</span>
                          <span>{labels.delivered}: {formatNumber(item.delivered_count)}</span>
                          <span>{labels.cancelled}: {formatNumber(item.cancelled_count)}</span>
                        </div>
                        <div className="mt-3"><BarRow label="" value={item.actions_count} max={maxActions} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-black">{labels.cancellationReasons}</h2>
                {report.cancellation_reasons.length === 0 ? <SmartEmpty title={labels.noCancellations} description={labels.description} icon="⛔" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.cancellation_reasons.map((item) => <BarRow key={item.reason} label={item.reason} value={item.count} max={maxReasons} meta={`${formatNumber(item.count)} ${labels.orders}`} />)}
                  </div>
                )}
              </Card>
            </div>

            <Card>
              <h2 className="text-xl font-black">{labels.delayedOrders}</h2>
              {report.delayed_orders.length === 0 ? <SmartEmpty title={labels.noDelayed} description={labels.description} icon="✅" /> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[860px] border-separate border-spacing-y-2 text-sm">
                    <thead className="text-muted"><tr><th className="px-3 py-2 text-start">{labels.order}</th><th className="px-3 py-2 text-start">{labels.table}</th><th className="px-3 py-2 text-start">{labels.date}</th><th className="px-3 py-2 text-start">{labels.elapsed}</th><th className="px-3 py-2 text-start">{labels.expected}</th><th className="px-3 py-2 text-start">{labels.delay}</th><th className="px-3 py-2 text-start">Status</th></tr></thead>
                    <tbody>{report.delayed_orders.map((order) => <tr key={order.order_id} className="bg-background/60"><td className="rounded-s-2xl px-3 py-3 font-black">#{order.order_number}</td><td className="px-3 py-3 font-bold">{formatNumber(order.table_number)}</td><td className="px-3 py-3 font-bold">{formatDateTime(order.created_at)}</td><td className="px-3 py-3 font-bold">{minutes(order.elapsed_minutes, labels.min)}</td><td className="px-3 py-3 font-bold">{minutes(order.expected_minutes, labels.min)}</td><td className="px-3 py-3 font-black text-danger">{minutes(order.delay_minutes, labels.min)}</td><td className="rounded-e-2xl px-3 py-3"><StatusBadge status={order.status} /></td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        ) : !loading ? <SmartEmpty title={labels.loadError} description={labels.description} icon="📊" /> : null}
      </div>
    </AppShell>
  );
}
