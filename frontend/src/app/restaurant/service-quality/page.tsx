'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { SmartProgress } from '@/components/ui/SmartProgress';
import { restaurantNav } from '@/lib/nav';
import { formatDateTime, formatNumber } from '@/lib/format';
import { useApp } from '@/components/providers/AppProviders';
import { getServiceQualityReport } from '@/services/restaurant';
import type { ServiceQualityReport } from '@/types/entities';

function todayISO() { return new Date().toISOString().slice(0, 10); }
function weekAgoISO() { const d = new Date(); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); }
function minutes(value: number | string | null | undefined, unit: string) { return `${formatNumber(value ?? 0)} ${unit}`; }

function BarRow({ label, value, max, meta }: { label: string; value: number; max: number; meta?: string }) {
  const width = max > 0 ? Math.max(5, Math.round((value / max) * 100)) : 0;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-black">{label}</span>
        <span className="font-bold text-muted">{meta ?? formatNumber(value)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-background/70">
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function serviceCodeLabel(code: string, isEn: boolean) {
  const labels: Record<string, { ar: string; en: string }> = {
    waiter: { ar: 'طلب نادل', en: 'Call waiter' },
    water: { ar: 'طلب ماء', en: 'Water request' },
    napkins: { ar: 'طلب مناديل', en: 'Napkins request' },
    cleaning: { ar: 'تنظيف الطاولة', en: 'Table cleaning' },
    bill: { ar: 'طلب الفاتورة', en: 'Bill request' },
    other: { ar: 'أخرى', en: 'Other' },
  };
  const item = labels[code] ?? { ar: code, en: code };
  return isEn ? item.en : item.ar;
}

function statusLabel(status: string, isEn: boolean) {
  const labels: Record<string, { ar: string; en: string }> = {
    new: { ar: 'جديد', en: 'New' },
    in_review: { ar: 'قيد المعالجة', en: 'In review' },
    resolved: { ar: 'تمت المعالجة', en: 'Resolved' },
    archived: { ar: 'مؤرشف', en: 'Archived' },
  };
  const item = labels[status] ?? { ar: status, en: status };
  return isEn ? item.en : item.ar;
}

export default function ServiceQualityPage() {
  const { locale } = useApp();
  const isEn = locale === 'en';
  const labels = {
    title: isEn ? 'Service quality' : 'جودة الخدمة',
    description: isEn ? 'Track service requests, complaints, delayed items, and tables that need operational attention.' : 'متابعة طلبات الخدمة، الشكاوى، الأصناف التي تسبب تأخيراً، والطاولات التي تحتاج انتباه تشغيلي.',
    from: isEn ? 'From' : 'من تاريخ',
    to: isEn ? 'To' : 'إلى تاريخ',
    refresh: isEn ? 'Refresh' : 'تحديث',
    loading: isEn ? 'Loading service quality report...' : 'جاري تحميل تقرير جودة الخدمة...',
    loadError: isEn ? 'Could not load service quality report.' : 'تعذر تحميل تقرير جودة الخدمة.',
    score: isEn ? 'Quality score' : 'مؤشر الجودة',
    scoreHint: isEn ? 'Higher means fewer delays, complaints, and open requests.' : 'كلما ارتفع كان التأخير والشكاوى والطلبات المفتوحة أقل.',
    serviceRequests: isEn ? 'Service requests' : 'طلبات الخدمة',
    openService: isEn ? 'Open service requests' : 'طلبات خدمة مفتوحة',
    complaints: isEn ? 'Complaints' : 'الشكاوى',
    openComplaints: isEn ? 'Open complaints' : 'شكاوى مفتوحة',
    rating: isEn ? 'Average rating' : 'متوسط التقييم',
    delayedProducts: isEn ? 'Items causing delays' : 'الأصناف الأكثر تسبباً بالتأخير',
    noDelayedProducts: isEn ? 'No delayed item patterns in this period.' : 'لا توجد أنماط تأخير واضحة للأصناف ضمن هذه الفترة.',
    serviceTypes: isEn ? 'Service request types' : 'أنواع طلبات الخدمة',
    serviceTables: isEn ? 'Tables requesting service most' : 'الطاولات الأكثر طلباً للخدمة',
    complaintTables: isEn ? 'Tables with most complaints' : 'الطاولات الأكثر شكاوى',
    tableQuality: isEn ? 'Table quality watchlist' : 'قائمة مراقبة جودة الطاولات',
    latestComplaints: isEn ? 'Latest complaints' : 'آخر الشكاوى',
    noData: isEn ? 'No data in this period.' : 'لا توجد بيانات ضمن هذه الفترة.',
    table: isEn ? 'Table' : 'الطاولة',
    orders: isEn ? 'orders' : 'طلبات',
    requests: isEn ? 'requests' : 'طلبات',
    quantity: isEn ? 'Qty' : 'الكمية',
    delayedOrders: isEn ? 'Delayed orders' : 'طلبات متأخرة',
    avgDelay: isEn ? 'Avg. delay' : 'متوسط التأخير',
    totalDelay: isEn ? 'Total delay' : 'إجمالي التأخير',
    min: isEn ? 'min' : 'دقيقة',
    quality: isEn ? 'Quality' : 'الجودة',
    service: isEn ? 'Service' : 'خدمة',
    delay: isEn ? 'Delay' : 'تأخير',
    status: isEn ? 'Status' : 'الحالة',
    date: isEn ? 'Date' : 'التاريخ',
    message: isEn ? 'Message' : 'الرسالة',
  };

  const [from, setFrom] = useState(weekAgoISO());
  const [to, setTo] = useState(todayISO());
  const [report, setReport] = useState<ServiceQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await getServiceQualityReport({ start_date: from, end_date: to });
      setReport(data);
    } catch {
      setReport(null);
      setError(labels.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const maxServiceCode = useMemo(() => Math.max(...(report?.service_requests.by_code.map((item) => item.count) ?? []), 0), [report]);
  const maxServiceTables = useMemo(() => Math.max(...(report?.service_requests.top_tables.map((item) => item.count) ?? []), 0), [report]);
  const maxComplaintTables = useMemo(() => Math.max(...(report?.complaints.top_tables.map((item) => item.count) ?? []), 0), [report]);
  const maxDelayedProducts = useMemo(() => Math.max(...(report?.delayed_products.map((item) => item.delayed_orders_count) ?? []), 0), [report]);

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
              <SmartMetricCard title={labels.score} value={`${formatNumber(report.summary.quality_score)}%`} hint={labels.scoreHint} icon="⭐" tone={report.summary.quality_score >= 80 ? 'success' : report.summary.quality_score >= 55 ? 'warning' : 'danger'} />
              <SmartMetricCard title={labels.openService} value={formatNumber(report.summary.open_service_requests_count)} hint={`${formatNumber(report.summary.service_requests_count)} ${labels.serviceRequests}`} icon="🛎️" tone={report.summary.open_service_requests_count ? 'warning' : 'success'} />
              <SmartMetricCard title={labels.openComplaints} value={formatNumber(report.summary.open_complaints_count)} hint={`${formatNumber(report.summary.complaints_count)} ${labels.complaints}`} icon="💬" tone={report.summary.open_complaints_count ? 'danger' : 'success'} />
              <SmartMetricCard title={labels.rating} value={report.summary.average_rating ? `${formatNumber(report.summary.average_rating)} / 5` : '—'} hint={labels.complaints} icon="🌟" />
            </div>

            <Card>
              <h2 className="text-xl font-black">{labels.score}</h2>
              <p className="mt-2 text-sm font-bold text-muted">{labels.scoreHint}</p>
              <div className="mt-5"><SmartProgress label={labels.quality} value={report.summary.quality_score} tone={report.summary.quality_score >= 80 ? 'bg-success' : report.summary.quality_score >= 55 ? 'bg-warning' : 'bg-danger'} /></div>
            </Card>

            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <h2 className="text-xl font-black">{labels.delayedProducts}</h2>
                {report.delayed_products.length === 0 ? <SmartEmpty title={labels.noDelayedProducts} description={labels.description} icon="✅" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.delayed_products.map((item) => (
                      <div key={`${item.product_id}-${item.name}`} className="rounded-2xl border border-border bg-background/45 p-4">
                        <BarRow label={item.name} value={item.delayed_orders_count} max={maxDelayedProducts} meta={`${formatNumber(item.delayed_orders_count)} ${labels.delayedOrders}`} />
                        <div className="mt-3 grid gap-2 text-xs font-black text-muted md:grid-cols-3">
                          <span>{labels.quantity}: {formatNumber(item.quantity)}</span>
                          <span>{labels.avgDelay}: {minutes(item.average_delay_minutes, labels.min)}</span>
                          <span>{labels.totalDelay}: {minutes(item.total_delay_minutes, labels.min)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-black">{labels.serviceTypes}</h2>
                {report.service_requests.by_code.length === 0 ? <SmartEmpty title={labels.noData} description={labels.description} icon="🛎️" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.service_requests.by_code.map((item) => <BarRow key={item.code} label={serviceCodeLabel(item.code, isEn)} value={item.count} max={maxServiceCode} meta={`${formatNumber(item.count)} ${labels.requests}`} />)}
                  </div>
                )}
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <h2 className="text-xl font-black">{labels.serviceTables}</h2>
                {report.service_requests.top_tables.length === 0 ? <SmartEmpty title={labels.noData} description={labels.description} icon="🪑" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.service_requests.top_tables.map((item) => <BarRow key={item.table_number} label={`${labels.table} ${formatNumber(item.table_number)}`} value={item.count} max={maxServiceTables} meta={`${formatNumber(item.count)} ${labels.requests}`} />)}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-black">{labels.complaintTables}</h2>
                {report.complaints.top_tables.length === 0 ? <SmartEmpty title={labels.noData} description={labels.description} icon="💬" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.complaints.top_tables.map((item) => <BarRow key={item.table_number} label={`${labels.table} ${formatNumber(item.table_number)}`} value={item.count} max={maxComplaintTables} meta={`${formatNumber(item.count)} ${labels.complaints}`} />)}
                  </div>
                )}
              </Card>
            </div>

            <Card>
              <h2 className="text-xl font-black">{labels.tableQuality}</h2>
              {report.table_quality.length === 0 ? <SmartEmpty title={labels.noData} description={labels.description} icon="🪑" /> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[920px] border-separate border-spacing-y-2 text-sm">
                    <thead className="text-muted"><tr><th className="px-3 py-2 text-start">{labels.table}</th><th className="px-3 py-2 text-start">{labels.quality}</th><th className="px-3 py-2 text-start">{labels.orders}</th><th className="px-3 py-2 text-start">{labels.delay}</th><th className="px-3 py-2 text-start">{labels.service}</th><th className="px-3 py-2 text-start">{labels.complaints}</th><th className="px-3 py-2 text-start">{labels.rating}</th></tr></thead>
                    <tbody>{report.table_quality.map((item) => <tr key={item.table_number} className="bg-background/60"><td className="rounded-s-2xl px-3 py-3 font-black">{labels.table} {formatNumber(item.table_number)}</td><td className="px-3 py-3 font-black">{formatNumber(item.quality_score)}%</td><td className="px-3 py-3 font-bold">{formatNumber(item.orders_count)}</td><td className="px-3 py-3 font-bold">{formatNumber(item.delayed_orders_count)}</td><td className="px-3 py-3 font-bold">{formatNumber(item.service_requests_count)}</td><td className="px-3 py-3 font-bold">{formatNumber(item.complaints_count)}</td><td className="rounded-e-2xl px-3 py-3 font-bold">{item.average_rating ? `${formatNumber(item.average_rating)} / 5` : '—'}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="text-xl font-black">{labels.latestComplaints}</h2>
              {report.complaints.latest.length === 0 ? <SmartEmpty title={labels.noData} description={labels.description} icon="💬" /> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[860px] border-separate border-spacing-y-2 text-sm">
                    <thead className="text-muted"><tr><th className="px-3 py-2 text-start">{labels.table}</th><th className="px-3 py-2 text-start">{labels.rating}</th><th className="px-3 py-2 text-start">{labels.status}</th><th className="px-3 py-2 text-start">{labels.message}</th><th className="px-3 py-2 text-start">{labels.date}</th></tr></thead>
                    <tbody>{report.complaints.latest.map((item) => <tr key={item.id} className="bg-background/60"><td className="rounded-s-2xl px-3 py-3 font-black">{item.table_number ? `${labels.table} ${formatNumber(item.table_number)}` : '—'}</td><td className="px-3 py-3 font-bold">{item.rating ? `${formatNumber(item.rating)} / 5` : '—'}</td><td className="px-3 py-3 font-bold">{statusLabel(item.status, isEn)}</td><td className="max-w-[360px] px-3 py-3 font-bold text-muted">{item.message}</td><td className="rounded-e-2xl px-3 py-3 font-bold">{formatDateTime(item.created_at)}</td></tr>)}</tbody>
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
