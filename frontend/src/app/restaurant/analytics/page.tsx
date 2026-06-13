'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { SmartProgress } from '@/components/ui/SmartProgress';
import { useApp } from '@/components/providers/AppProviders';
import { restaurantNav } from '@/lib/nav';
import { formatMoney, formatNumber, safePercent } from '@/lib/format';
import { getCategorySalesReport, getDailySalesReport, getHourlySalesReport, getSalesReport, getTopProductsReport, listCategories, listProducts } from '@/services/restaurant';
import type { Category, CategorySalesReport, DailySalesReport, HourlySalesReport, Product, SalesReport, TopProductReport } from '@/types/entities';

function todayISO() { return new Date().toISOString().slice(0, 10); }
function weekAgoISO() { const d = new Date(); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); }

type BarProps = { label: string; value: number; max: number; meta?: string };
function BarRow({ label, value, max, meta }: BarProps) {
  const width = max ? Math.max(5, Math.round((value / max) * 100)) : 0;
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

export default function AnalyticsPage() {
  const { locale, dictionary: t } = useApp();
  const [from, setFrom] = useState(weekAgoISO());
  const [to, setTo] = useState(todayISO());
  const [summary, setSummary] = useState<SalesReport | null>(null);
  const [hourly, setHourly] = useState<HourlySalesReport[]>([]);
  const [daily, setDaily] = useState<DailySalesReport[]>([]);
  const [productsReport, setProductsReport] = useState<TopProductReport[]>([]);
  const [categoriesReport, setCategoriesReport] = useState<CategorySalesReport[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    const params = { start_date: from, end_date: to, limit: 10 };
    const [s, h, d, p, c, productsList, categoriesList] = await Promise.allSettled([
      getSalesReport(params),
      getHourlySalesReport(params),
      getDailySalesReport(params),
      getTopProductsReport(params),
      getCategorySalesReport(params),
      listProducts(),
      listCategories(),
    ]);
    if (s.status === 'fulfilled') setSummary(s.value); else setSummary(null);
    if (h.status === 'fulfilled') setHourly(h.value); else setHourly([]);
    if (d.status === 'fulfilled') setDaily(d.value); else setDaily([]);
    if (p.status === 'fulfilled') setProductsReport(p.value); else setProductsReport([]);
    if (c.status === 'fulfilled') setCategoriesReport(c.value); else setCategoriesReport([]);
    if (productsList.status === 'fulfilled') setProducts(productsList.value); else setProducts([]);
    if (categoriesList.status === 'fulfilled') setCategories(categoriesList.value); else setCategories([]);
    setLoading(false);
  }

  useEffect(() => { refresh(); }, []);

  const cancelled = summary?.cancelled_count ?? 0;
  const ordersCount = summary?.orders_count ?? 0;
  const totalSales = Number(summary?.sales_total ?? 0);
  const avg = Number(summary?.average_order ?? 0);
  const withoutImages = products.filter((p) => !p.image_url).length + categories.filter((c) => !c.image_url).length;
  const maxHourlyOrders = useMemo(() => Math.max(...hourly.map((row) => row.orders_count), 0), [hourly]);
  const maxDailySales = useMemo(() => Math.max(...daily.map((row) => Number(row.sales_total)), 0), [daily]);
  const maxProductQty = useMemo(() => Math.max(...productsReport.map((row) => row.quantity), 0), [productsReport]);
  const maxCategorySales = useMemo(() => Math.max(...categoriesReport.map((row) => Number(row.sales_total)), 0), [categoriesReport]);
  const busiestHour = useMemo(() => [...hourly].sort((a, b) => b.orders_count - a.orders_count)[0], [hourly]);

  return (
    <AppShell title={t.analyticsPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <Card>
          <div className="grid gap-3 md:grid-cols-[220px_220px_1fr_auto] md:items-end">
            <Input label={t.dashboardUi.fromDate} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input label={t.dashboardUi.toDate} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <p className="text-sm font-bold leading-7 text-muted">{t.analyticsPage.description}</p>
            <Button onClick={refresh} disabled={loading}>{t.common.refresh}</Button>
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SmartMetricCard title={t.analyticsPage.totalSales} value={formatMoney(totalSales)} hint={t.analyticsPage.withinPeriod} icon="💰" tone="success" />
          <SmartMetricCard title={t.analyticsPage.averageOrder} value={formatMoney(avg)} hint={t.analyticsPage.withoutCancelled} icon="📈" />
          <SmartMetricCard title={t.analyticsPage.cancelRate} value={`${safePercent(cancelled, ordersCount)}%`} hint={t.analyticsPage.operationQuality} icon="⛔" tone="danger" />
          <SmartMetricCard title={t.analyticsPage.busiestHour} value={busiestHour?.orders_count ? `${formatNumber(busiestHour.hour)}:00` : '—'} hint={busiestHour?.orders_count ? `${formatNumber(busiestHour.orders_count)} ${t.dashboardUi.ordersUnit}` : t.dashboardUi.noData} icon="⏱️" tone="warning" />
        </div>

        {loading ? <Card><p className="font-black text-muted">{t.analyticsPage.loading}</p></Card> : null}

        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <Card>
            <h2 className="text-xl font-black">{t.analyticsPage.peakHours}</h2>
            {hourly.every((row) => row.orders_count === 0) ? <SmartEmpty title={t.analyticsPage.noData} description={t.analyticsPage.noOrdersInPeriod} icon="⏱️" /> : (
              <div className="mt-5 grid gap-3">
                {hourly.filter((row) => row.orders_count > 0).map((row) => <BarRow key={row.hour} label={`${formatNumber(row.hour)}:00`} value={row.orders_count} max={maxHourlyOrders} meta={`${formatNumber(row.orders_count)} ${t.dashboardUi.ordersUnit} — ${formatMoney(row.sales_total)}`} />)}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-xl font-black">{t.analyticsPage.dailySales}</h2>
            {daily.length === 0 ? <SmartEmpty title={t.analyticsPage.noData} description={t.analyticsPage.noDailySales} icon="📆" /> : (
              <div className="mt-5 grid gap-3">
                {daily.map((row) => <BarRow key={row.date} label={row.date} value={Number(row.sales_total)} max={maxDailySales} meta={`${formatMoney(row.sales_total)} — ${formatNumber(row.orders_count)} ${t.dashboardUi.ordersUnit}`} />)}
              </div>
            )}
          </Card>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <Card>
            <h2 className="text-xl font-black">{t.analyticsPage.topProducts}</h2>
            {productsReport.length === 0 ? <SmartEmpty title={t.analyticsPage.noData} description={t.analyticsPage.noProducts} icon="🍽️" /> : (
              <div className="mt-5 grid gap-4">
                {productsReport.map((row) => <BarRow key={`${row.product_id}-${row.name}`} label={row.name} value={row.quantity} max={maxProductQty} meta={`${formatNumber(row.quantity)} — ${formatMoney(row.sales_total)}`} />)}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-xl font-black">{t.analyticsPage.topCategories}</h2>
            {categoriesReport.length === 0 ? <SmartEmpty title={t.analyticsPage.noData} description={t.analyticsPage.noCategorySales} icon="📂" /> : (
              <div className="mt-5 grid gap-4">
                {categoriesReport.map((row) => <BarRow key={row.category_id} label={locale === 'en' && row.name_en ? row.name_en : row.name_ar} value={Number(row.sales_total)} max={maxCategorySales} meta={`${formatMoney(row.sales_total)} — ${formatNumber(row.quantity)} ${t.dashboardUi.itemsUnit}`} />)}
              </div>
            )}
          </Card>
        </div>

        <Card>
          <h2 className="text-xl font-black">{t.analyticsPage.menuReadiness}</h2>
          <p className="mt-2 text-sm font-bold leading-7 text-muted">{t.analyticsPage.menuReadinessDescription}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-4">
            <div className="rounded-3xl bg-background/55 p-5"><p className="text-sm font-black text-muted">{t.analyticsPage.categoriesWithImages}</p><p className="mt-2 text-3xl font-black">{safePercent(categories.filter((c) => c.image_url).length, categories.length)}%</p></div>
            <div className="rounded-3xl bg-background/55 p-5"><p className="text-sm font-black text-muted">{t.analyticsPage.productsWithImages}</p><p className="mt-2 text-3xl font-black">{safePercent(products.filter((p) => p.image_url).length, products.length)}%</p></div>
            <div className="rounded-3xl bg-background/55 p-5"><p className="text-sm font-black text-muted">{t.analyticsPage.availableProducts}</p><p className="mt-2 text-3xl font-black">{safePercent(products.filter((p) => p.is_available).length, products.length)}%</p></div>
            <div className="rounded-3xl bg-background/55 p-5"><p className="text-sm font-black text-muted">{t.analyticsPage.missingImages}</p><p className="mt-2 text-3xl font-black">{formatNumber(withoutImages)}</p></div>
          </div>
          <div className="mt-5 grid gap-4">
            <SmartProgress label={t.analyticsPage.categoriesImagesCompletion} value={safePercent(categories.filter((c) => c.image_url).length, categories.length)} tone="bg-success" />
            <SmartProgress label={t.analyticsPage.productsImagesCompletion} value={safePercent(products.filter((p) => p.image_url).length, products.length)} tone="bg-primary" />
            <SmartProgress label={t.analyticsPage.productsAvailability} value={safePercent(products.filter((p) => p.is_available).length, products.length)} tone="bg-warning" />
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
