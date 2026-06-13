'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useApp } from '@/components/providers/AppProviders';
import { restaurantNav } from '@/lib/nav';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { downloadOrdersCsv, getCategorySalesReport, getSalesReport, getTopProductsReport } from '@/services/restaurant';
import type { CategorySalesReport, SalesReport, TopProductReport } from '@/types/entities';
import type { Locale } from '@/i18n/config';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

type BarProps = { label: string; value: number; max: number; meta?: string };
function BarRow({ label, value, max, meta }: BarProps) {
  const width = max ? Math.max(6, Math.round((value / max) * 100)) : 0;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm font-black">
        <span>{label}</span>
        <span className="text-muted">{meta ?? formatNumber(value)}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-background/80">
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function printReport(report: SalesReport, products: TopProductReport[], categories: CategorySalesReport[], locale: Locale, labels: any) {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const align = locale === 'en' ? 'left' : 'right';
  const noData = labels.dashboardUi.noData;
  const productRows = products.map((item) => `<tr><td>${item.name}</td><td>${formatNumber(item.quantity)}</td><td>${formatNumber(item.orders_count)}</td><td>${formatMoney(item.sales_total)}</td></tr>`).join('');
  const categoryRows = categories.map((item) => `<tr><td>${locale === 'en' && item.name_en ? item.name_en : item.name_ar}</td><td>${formatNumber(item.quantity)}</td><td>${formatNumber(item.orders_count)}</td><td>${formatMoney(item.sales_total)}</td></tr>`).join('');
  win.document.write(`
    <html lang="${locale}" dir="${dir}">
      <head>
        <title>${labels.reportsPage.title}</title>
        <style>
          body{font-family:Arial,Tahoma,sans-serif;margin:32px;color:#111827;direction:${dir}}
          h1,h2{margin:0 0 14px;font-weight:900}.muted{color:#6b7280;font-weight:700}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}.card{border:1px solid #e5e7eb;border-radius:16px;padding:14px}.value{font-size:24px;font-weight:900;margin-top:8px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #e5e7eb;padding:10px;text-align:${align}}th{background:#f9fafb;font-weight:900}@media print{button{display:none}}
        </style>
      </head>
      <body>
        <button onclick="window.print()">${labels.dashboardUi.printPdf}</button>
        <h1>${labels.reportsPage.title}</h1>
        <p class="muted">${labels.dashboardUi.fromDate}: ${report.date_from} — ${labels.dashboardUi.toDate}: ${report.date_to}</p>
        <div class="grid">
          <div class="card"><div class="muted">${labels.reportsPage.ordersCount}</div><div class="value">${formatNumber(report.orders_count)}</div></div>
          <div class="card"><div class="muted">${labels.reportsPage.totalSales}</div><div class="value">${formatMoney(report.sales_total)}</div></div>
          <div class="card"><div class="muted">${labels.reportsPage.averageOrder}</div><div class="value">${formatMoney(report.average_order)}</div></div>
          <div class="card"><div class="muted">${labels.reportsPage.cancelledOrders}</div><div class="value">${formatNumber(report.cancelled_count)}</div></div>
        </div>
        <h2>${labels.reportsPage.topProducts}</h2>
        <table><thead><tr><th>${labels.productsPage.previewName}</th><th>${labels.ordersPage.quantity}</th><th>${labels.reportsPage.ordersCount}</th><th>${labels.reportsPage.totalSales}</th></tr></thead><tbody>${productRows || `<tr><td colspan="4">${noData}</td></tr>`}</tbody></table>
        <h2 style="margin-top:24px">${labels.reportsPage.categorySales}</h2>
        <table><thead><tr><th>${labels.productsPage.category}</th><th>${labels.ordersPage.quantity}</th><th>${labels.reportsPage.ordersCount}</th><th>${labels.reportsPage.totalSales}</th></tr></thead><tbody>${categoryRows || `<tr><td colspan="4">${noData}</td></tr>`}</tbody></table>
      </body>
    </html>
  `);
  win.document.close();
}

export default function ReportsPage() {
  const { locale, dictionary: t } = useApp();
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [report, setReport] = useState<SalesReport | null>(null);
  const [products, setProducts] = useState<TopProductReport[]>([]);
  const [categories, setCategories] = useState<CategorySalesReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const params = { start_date: from, end_date: to, limit: 12 };
      const [summary, top, categoryRows] = await Promise.all([
        getSalesReport(params),
        getTopProductsReport(params),
        getCategorySalesReport(params),
      ]);
      setReport(summary);
      setProducts(top);
      setCategories(categoryRows);
    } catch {
      setError(t.reportsPage.loadError);
      setReport(null);
      setProducts([]);
      setCategories([]);
    }
    setLoading(false);
  }

  useEffect(() => { refresh(); }, []);

  const maxProduct = useMemo(() => Math.max(...products.map((item) => item.quantity), 0), [products]);
  const maxCategory = useMemo(() => Math.max(...categories.map((item) => Number(item.sales_total)), 0), [categories]);
  const statusRows = report ? Object.entries(report.statuses) : [];

  async function exportCsv() {
    const blob = await downloadOrdersCsv({ start_date: from, end_date: to });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell title={t.reportsPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <Card>
          <div className="grid gap-3 lg:grid-cols-[220px_220px_1fr_auto_auto_auto] lg:items-end">
            <Input label={t.dashboardUi.fromDate} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input label={t.dashboardUi.toDate} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <p className="text-sm font-bold leading-7 text-muted">{t.reportsPage.description}</p>
            <Button onClick={refresh} disabled={loading}>{t.common.refresh}</Button>
            <Button variant="ghost" onClick={exportCsv} disabled={!report}>{t.dashboardUi.exportCsv}</Button>
            <Button variant="ghost" onClick={() => report && printReport(report, products, categories, locale, t)} disabled={!report}>{t.dashboardUi.printPdf}</Button>
          </div>
        </Card>

        {loading ? <Card><p className="font-black text-muted">{t.reportsPage.loading}</p></Card> : null}
        {error ? <Card><p className="font-black text-danger">{error}</p></Card> : null}

        {report ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <SmartMetricCard title={t.reportsPage.ordersCount} value={formatNumber(report.orders_count)} hint={t.reportsPage.allStatuses} icon="🧾" />
              <SmartMetricCard title={t.reportsPage.totalSales} value={formatMoney(report.sales_total)} hint={t.reportsPage.activeOrdersOnly} icon="💰" tone="success" />
              <SmartMetricCard title={t.reportsPage.averageOrder} value={formatMoney(report.average_order)} hint={t.reportsPage.activeAverage} icon="📊" />
              <SmartMetricCard title={t.reportsPage.cancelledOrders} value={formatNumber(report.cancelled_count)} hint={t.reportsPage.cancelledOnly} icon="⛔" tone="danger" />
            </div>

            <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
              <Card>
                <h2 className="text-xl font-black">{t.reportsPage.statusAnalysis}</h2>
                {statusRows.length === 0 ? <SmartEmpty title={t.reportsPage.noStatusesTitle} description={t.reportsPage.noStatusesDescription} icon="📄" /> : (
                  <div className="mt-5 grid gap-3">
                    {statusRows.map(([status, count]) => (
                      <div key={status} className="flex items-center justify-between gap-3 rounded-2xl bg-background/60 p-3">
                        <StatusBadge status={status} />
                        <span className="text-sm font-black text-muted">{formatNumber(count)} {t.dashboardUi.ordersUnit}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-black">{t.reportsPage.topTables}</h2>
                {report.tables.length === 0 ? <SmartEmpty title={t.dashboardUi.noData} description={t.reportsPage.noTableSales} icon="🪑" /> : (
                  <div className="mt-5 grid gap-4">
                    {report.tables.slice(0, 8).map((table) => (
                      <BarRow key={table.table_number} label={`${t.dashboardUi.table} ${formatNumber(table.table_number)}`} value={Number(table.sales_total)} max={Math.max(...report.tables.map((row) => Number(row.sales_total)), 0)} meta={`${formatMoney(table.sales_total)} — ${formatNumber(table.orders_count)} ${t.dashboardUi.ordersUnit}`} />
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
              <Card>
                <h2 className="text-xl font-black">{t.reportsPage.topProducts}</h2>
                {products.length === 0 ? <SmartEmpty title={t.dashboardUi.noData} description={t.reportsPage.noProducts} icon="🍽️" /> : (
                  <div className="mt-5 grid gap-4">
                    {products.map((item) => <BarRow key={`${item.product_id}-${item.name}`} label={item.name} value={item.quantity} max={maxProduct} meta={`${formatNumber(item.quantity)} — ${formatMoney(item.sales_total)}`} />)}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-black">{t.reportsPage.categorySales}</h2>
                {categories.length === 0 ? <SmartEmpty title={t.dashboardUi.noData} description={t.reportsPage.noCategories} icon="📂" /> : (
                  <div className="mt-5 grid gap-4">
                    {categories.map((item) => <BarRow key={item.category_id} label={locale === 'en' && item.name_en ? item.name_en : item.name_ar} value={Number(item.sales_total)} max={maxCategory} meta={`${formatMoney(item.sales_total)} — ${formatNumber(item.quantity)} ${t.dashboardUi.itemsUnit}`} />)}
                  </div>
                )}
              </Card>
            </div>

            <Card>
              <h2 className="text-xl font-black">{t.reportsPage.latestOrders}</h2>
              {report.latest_orders.length === 0 ? <SmartEmpty title={t.dashboardUi.noData} description={t.reportsPage.noOrders} icon="📄" /> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[780px] border-separate border-spacing-y-2 text-sm">
                    <thead className="text-muted"><tr><th className="px-3 py-2 text-start">{t.reportsPage.orderNumber}</th><th className="px-3 py-2 text-start">{t.reportsPage.date}</th><th className="px-3 py-2 text-start">{t.reportsPage.table}</th><th className="px-3 py-2 text-start">{t.reportsPage.status}</th><th className="px-3 py-2 text-start">{t.reportsPage.total}</th></tr></thead>
                    <tbody>{report.latest_orders.map((order) => <tr key={order.id} className="bg-background/60"><td className="rounded-s-2xl px-3 py-3 font-black">#{order.order_number}</td><td className="px-3 py-3 font-bold">{formatDate(order.created_at)}</td><td className="px-3 py-3 font-bold">{formatNumber(order.table_number)}</td><td className="px-3 py-3"><StatusBadge status={order.status} /></td><td className="rounded-e-2xl px-3 py-3 font-black">{formatMoney(order.total)}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        ) : !loading ? <SmartEmpty title={t.reportsPage.noReportTitle} description={t.reportsPage.noReportDescription} icon="📊" /> : null}
      </div>
    </AppShell>
  );
}
