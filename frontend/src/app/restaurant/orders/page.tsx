'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { restaurantNav } from '@/lib/nav';
import { getOrderStatusLabel, orderStatusOptions } from '@/config/dashboardCore';
import { compareOperationalOrders, operationalMetricCards, operationalRoles } from '@/config/orderFlowCore';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatDateTime, formatMoney, formatNumber, formatTime } from '@/lib/format';
import { getMe } from '@/services/auth';
import { getAuthenticatedWebSocketUrl } from '@/services/api/client';
import { getOrderHistory, getRestaurantProfile, listOrders, updateOrderStatus } from '@/services/restaurant';
import type { CurrentUser } from '@/types/auth';
import type { Order, OrderStatusHistory, Restaurant } from '@/types/entities';

type PrintMode = 'invoice' | 'kitchen';
type PreparationTarget = { order: Order; nextStatus: 'preparing' } | null;

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function printOrder(order: Order, mode: PrintMode, labels: any) {
  const isKitchen = mode === 'kitchen';
  const win = window.open('', '_blank', 'width=520,height=760');
  if (!win) return;
  const rows = order.items.map((item) => {
    const options = item.options?.length
      ? `<div class="muted small">${item.options.map((opt) => `${escapeHtml(opt.option_group_name_snapshot)}: ${escapeHtml(opt.option_name_snapshot)}${!isKitchen && Number(opt.option_price_snapshot) ? ` + ${escapeHtml(formatMoney(opt.option_price_snapshot))}` : ''}`).join('<br/>')}</div>`
      : '';
    const note = item.note ? `<div class="note"><b>${escapeHtml(labels.ordersPage.itemNote)}:</b> ${escapeHtml(item.note)}</div>` : '';
    return `<tr><td><b>${escapeHtml(item.product_name_snapshot)}</b>${options}${note}</td><td>${escapeHtml(formatNumber(item.quantity))}</td>${isKitchen ? '' : `<td>${escapeHtml(formatMoney(item.total_price))}</td>`}</tr>`;
  }).join('');
  win.document.write(`
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(isKitchen ? labels.ordersPage.kitchenTicket : labels.ordersPage.invoicePdf)} #${escapeHtml(order.order_number)}</title>
        <style>
          @page{size:auto;margin:10mm}body{font-family:Arial,Tahoma,sans-serif;margin:0;color:#111827;direction:rtl}.sheet{padding:18px}.center{text-align:center}.muted{color:#6b7280}.small{font-size:12px;line-height:1.8}.line{border-top:1px dashed #9ca3af;margin:12px 0}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.box{border:1px solid #e5e7eb;border-radius:12px;padding:8px}.label{font-size:11px;color:#6b7280}.value{font-size:16px;font-weight:900}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border-bottom:1px solid #e5e7eb;padding:9px;text-align:right;vertical-align:top}.total{font-size:22px;font-weight:900}.note{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:7px;margin-top:6px;font-size:12px;font-weight:700}.customer-note{background:#fef3c7;border:1px solid #f59e0b;border-radius:12px;padding:10px;margin:12px 0;font-weight:800}@media print{button{display:none}.sheet{padding:0}}
        </style>
      </head>
      <body>
        <div class="sheet">
          <button onclick="window.print()">${escapeHtml(labels.dashboardUi.printPdf ?? 'طباعة')}</button>
          <div class="center"><h2>${escapeHtml(isKitchen ? labels.ordersPage.kitchenTicket : labels.ordersPage.invoicePdf)}</h2><p class="muted">#${escapeHtml(order.order_number)}</p></div>
          <div class="line"></div>
          <div class="meta">
            <div class="box"><div class="label">${escapeHtml(labels.order.date)}</div><div class="value">${escapeHtml(formatDate(order.created_at))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.order.time)}</div><div class="value">${escapeHtml(formatTime(order.created_at))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.order.tableNumber)}</div><div class="value">${escapeHtml(formatNumber(order.table_number))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.ordersPage.status)}</div><div class="value">${escapeHtml(getOrderStatusLabel(order.status, 'ar'))}</div></div>
          </div>
          ${order.estimated_preparation_minutes ? `<div class="box"><div class="label">${escapeHtml(labels.ordersPage.estimatedPreparation)}</div><div class="value">${escapeHtml(formatNumber(order.estimated_preparation_minutes))} ${escapeHtml(labels.ordersPage.minutes)}</div></div>` : ''}
          ${order.customer_note ? `<div class="customer-note"><b>${escapeHtml(labels.ordersPage.customerNote)}:</b><br/>${escapeHtml(order.customer_note)}</div>` : ''}
          <table><thead><tr><th>${escapeHtml(labels.ordersPage.items)}</th><th>${escapeHtml(labels.ordersPage.quantity)}</th>${isKitchen ? '' : `<th>${escapeHtml(labels.reportsPage.total)}</th>`}</tr></thead><tbody>${rows}</tbody></table>
          ${isKitchen ? '' : `<div class="line"></div><p><b>${escapeHtml(labels.ordersPage.subtotal)}:</b> ${escapeHtml(formatMoney(order.subtotal))}</p><p><b>${escapeHtml(labels.ordersPage.discount)}:</b> ${escapeHtml(formatMoney(order.discount_amount))}</p><p class="total">${escapeHtml(labels.reportsPage.total)}: ${escapeHtml(formatMoney(order.total))}</p>`}
        </div>
      </body>
    </html>
  `);
  win.document.close();
}

function getItemsCount(order: Order) {
  return order.items?.length ?? 0;
}

function getPiecesCount(order: Order) {
  return order.items?.reduce((total, item) => total + Number(item.quantity || 0), 0) ?? 0;
}

function statusFilterForRole(user?: CurrentUser | null) {
  if (!user) return ['new', 'preparing', 'ready', 'delivered', 'cancelled'];
  if (user.role === 'kitchen_staff') return ['new', 'preparing'];
  if (user.role === 'waiter') return ['ready', 'delivered'];
  return ['new', 'preparing', 'ready', 'delivered', 'cancelled'];
}

function roleScreenTitle(user: CurrentUser | null, labels: any) {
  if (user?.role === 'kitchen_staff') return labels.ordersPage.kitchenScreenTitle;
  if (user?.role === 'waiter') return labels.ordersPage.waiterScreenTitle;
  return labels.restaurant.orders;
}

function OrderDetailsModal({ order, history, onClose, labels }: { order: Order; history: OrderStatusHistory[]; onClose: () => void; labels: any }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-black">{labels.ordersPage.orderDetails} #{order.order_number}</h2><StatusBadge status={order.status} /></div>
            <p className="mt-2 text-sm font-bold text-muted">{formatDateTime(order.created_at)} — {labels.dashboardUi.table} {formatNumber(order.table_number)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => printOrder(order, 'kitchen', labels)}>{labels.ordersPage.kitchenTicket}</Button>
            <Button variant="ghost" onClick={() => printOrder(order, 'invoice', labels)}>{labels.ordersPage.invoicePdf}</Button>
            <Button variant="danger" onClick={onClose}>{labels.common.close}</Button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-5">
          <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.order.date}</p><b>{formatDate(order.created_at)}</b></div>
          <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.order.time}</p><b>{formatTime(order.created_at)}</b></div>
          <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.reportsPage.table}</p><b>{formatNumber(order.table_number)}</b></div>
          <div className="rounded-2xl bg-background/60 p-4"><p className="text-xs font-black text-muted">{labels.ordersPage.estimatedPreparation}</p><b>{order.estimated_preparation_minutes ? `${formatNumber(order.estimated_preparation_minutes)} ${labels.ordersPage.minutes}` : labels.common.none}</b></div>
          <div className="rounded-2xl bg-primary/10 p-4"><p className="text-xs font-black text-muted">{labels.reportsPage.total}</p><b className="text-primary">{formatMoney(order.total)}</b></div>
        </div>

        {order.customer_note ? <div className="mt-5 rounded-3xl bg-warning/10 p-4 text-sm font-bold leading-7"><b>{labels.ordersPage.customerNote}:</b> {order.customer_note}</div> : null}

        <div className="mt-5 grid gap-3">
          <h3 className="text-xl font-black">{labels.ordersPage.itemsAndOptions}</h3>
          {order.items.map((item) => (
            <div key={item.id} className="rounded-3xl border border-border bg-background/45 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-lg font-black">{item.product_name_snapshot}</h4>
                  <p className="mt-1 text-sm font-bold text-muted">{labels.ordersPage.quantity}: {formatNumber(item.quantity)} — {labels.ordersPage.unitPrice}: {formatMoney(item.unit_price_snapshot)}</p>
                </div>
                <b className="text-primary">{formatMoney(item.total_price)}</b>
              </div>
              {item.options?.length ? (
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {item.options.map((option) => <div key={option.id} className="rounded-2xl bg-card/70 p-3 text-sm font-bold"><span>{option.option_group_name_snapshot}: {option.option_name_snapshot}</span>{Number(option.option_price_snapshot) ? <span className="text-muted"> + {formatMoney(option.option_price_snapshot)}</span> : null}</div>)}
                </div>
              ) : null}
              {item.note ? <p className="mt-3 rounded-2xl bg-card/70 p-3 text-sm font-bold text-muted">{labels.ordersPage.itemNote}: {item.note}</p> : null}
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-[1fr_360px]">
          <Card className="bg-background/35">
            <h3 className="text-xl font-black">{labels.ordersPage.statusHistory}</h3>
            {history.length === 0 ? <p className="mt-3 text-sm font-bold text-muted">{labels.ordersPage.noStatusHistory}</p> : (
              <div className="mt-4 grid gap-2">
                {history.map((row) => <div key={row.id} className="rounded-2xl bg-card/70 p-3 text-sm font-bold"><StatusBadge status={row.to_status} /><span className="mx-2 text-muted">{formatDateTime(row.created_at)}</span>{row.note ? <p className="mt-2 text-muted">{row.note}</p> : null}</div>)}
              </div>
            )}
          </Card>
          <Card className="bg-background/35">
            <h3 className="text-xl font-black">{labels.ordersPage.amountSummary}</h3>
            <div className="mt-4 grid gap-3 text-sm font-bold">
              <div className="flex justify-between"><span className="text-muted">{labels.ordersPage.subtotal}</span><b>{formatMoney(order.subtotal)}</b></div>
              <div className="flex justify-between"><span className="text-muted">{labels.ordersPage.service}</span><b>{formatMoney(order.service_amount)}</b></div>
              <div className="flex justify-between"><span className="text-muted">{labels.ordersPage.tax}</span><b>{formatMoney(order.tax_amount)}</b></div>
              <div className="flex justify-between"><span className="text-muted">{labels.ordersPage.discount}</span><b>{formatMoney(order.discount_amount)}</b></div>
              <div className="border-t border-border pt-3 text-xl font-black flex justify-between"><span>{labels.reportsPage.total}</span><b className="text-primary">{formatMoney(order.total)}</b></div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function PreparationModal({ target, labels, onClose, onConfirm }: { target: PreparationTarget; labels: any; onClose: () => void; onConfirm: (minutes?: number) => void }) {
  const [minutes, setMinutes] = useState('15');
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-black">{labels.ordersPage.sendToPreparation}</h2>
        <p className="mt-2 text-sm font-bold text-muted">{labels.ordersPage.preparationHint} #{target.order.order_number}</p>
        <div className="mt-5 grid gap-3">
          <Input label={labels.ordersPage.estimatedPreparation} type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <div className="grid grid-cols-4 gap-2">
            {[10, 15, 20, 30].map((value) => <Button key={value} type="button" variant="ghost" onClick={() => setMinutes(String(value))}>{formatNumber(value)}</Button>)}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
            <Button type="button" onClick={() => onConfirm(Number(minutes) || undefined)}>{labels.ordersPage.sendToPreparation}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<Order[]>([]);
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [query, setQuery] = useState('');
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [history, setHistory] = useState<OrderStatusHistory[]>([]);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [prepareTarget, setPrepareTarget] = useState<PreparationTarget>(null);

  async function refresh(showLoading = true) {
    if (showLoading) setLoading(true);
    try { setRows(await listOrders()); } catch { setRows([]); }
    if (showLoading) setLoading(false);
  }

  useEffect(() => {
    getMe().then(setUser).catch(() => setUser(null));
    getRestaurantProfile().then(setRestaurant).catch(() => setRestaurant(null));
    refresh();
    const timer = window.setInterval(() => refresh(false), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!restaurant?.id) return;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let isClosed = false;
    const connect = () => {
      if (isClosed) return;
      const socketUrl = getAuthenticatedWebSocketUrl(`/ws/restaurants/${restaurant.id}/orders`);
      if (!socketUrl) return;
      socket = new WebSocket(socketUrl);
      socket.onmessage = () => refresh(false);
      socket.onclose = () => { if (!isClosed) reconnectTimer = window.setTimeout(connect, 5000); };
      socket.onerror = () => socket?.close();
    };
    connect();
    return () => { isClosed = true; if (reconnectTimer) window.clearTimeout(reconnectTimer); socket?.close(); };
  }, [restaurant?.id]);

  useEffect(() => {
    if (user?.role && operationalRoles.has(user.role as any)) {
      router.replace('/orders');
    }
  }, [router, user?.role]);

  useEffect(() => {
    const nextStatus = searchParams.get('status') || 'all';
    setStatus(nextStatus);
  }, [searchParams]);

  const allowedStatuses = statusFilterForRole(user);
  const statuses = orderStatusOptions
    .filter((item) => item.value === 'all' || allowedStatuses.includes(item.value))
    .map((item) => ({ value: item.value, label: locale === 'en' ? item.en : item.ar }));

  const roleFilteredRows = useMemo(() => rows.filter((order) => allowedStatuses.includes(order.status)), [rows, allowedStatuses.join('|')]);
  const filtered = useMemo(() => roleFilteredRows.filter((order) => {
    const matchStatus = status === 'all' || order.status === status;
    const normalizedQuery = query.trim().toLowerCase();
    const itemsText = order.items?.map((item) => item.product_name_snapshot).join(' ').toLowerCase() ?? '';
    const matchQuery = !normalizedQuery || order.order_number.toLowerCase().includes(normalizedQuery) || String(order.table_number).includes(normalizedQuery) || itemsText.includes(normalizedQuery);
    const matchDate = !date || order.created_at.slice(0, 10) === date;
    return matchStatus && matchQuery && matchDate;
  }).sort(compareOperationalOrders), [roleFilteredRows, status, query, date]);

  const count = (s: string) => roleFilteredRows.filter((order) => order.status === s).length;
  const isReception = Boolean(user?.role && ['orders_staff', 'cashier'].includes(user.role));
  const isOwnerViewer = user?.role === 'restaurant_owner' || user?.role === 'restaurant_manager';
  const isKitchen = user?.role === 'kitchen_staff';
  const isWaiter = user?.role === 'waiter';

  async function change(order: Order, nextStatus: string, options: { estimated_preparation_minutes?: number | null } = {}) {
    try {
      await updateOrderStatus(order.id, nextStatus, options);
      await refresh(false);
      toast.success(t.ordersPage.statusChanged);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function openDetails(order: Order) {
    setSelected(order);
    try { setHistory(await getOrderHistory(order.id)); } catch { setHistory([]); }
  }

  function confirmPreparation(minutes?: number) {
    if (!prepareTarget) return;
    change(prepareTarget.order, 'preparing', { estimated_preparation_minutes: minutes ?? null });
    setPrepareTarget(null);
  }

  function renderRowActions(order: Order) {
    if (isOwnerViewer) {
      return (
        <div className="flex min-w-[220px] flex-wrap justify-end gap-2">
          <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => openDetails(order)}>{t.ordersPage.details}</Button>
          <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => printOrder(order, 'invoice', t)}>{t.ordersPage.invoicePdf}</Button>
        </div>
      );
    }
    return (
      <div className="flex min-w-[260px] flex-wrap justify-end gap-2">
        <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => openDetails(order)}>{t.ordersPage.details}</Button>
        {isReception ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => printOrder(order, 'invoice', t)}>{t.ordersPage.invoicePdf}</Button> : null}
        {(isReception || isKitchen) && restaurant?.enable_kitchen_printing !== false ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => printOrder(order, 'kitchen', t)}>{t.ordersPage.kitchenTicket}</Button> : null}
        {order.status === 'new' && isKitchen ? <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => setPrepareTarget({ order, nextStatus: 'preparing' })}>{t.ordersPage.startPreparing}</Button> : null}
        {order.status === 'preparing' && isKitchen ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => change(order, 'ready')}>{t.ordersPage.ready}</Button> : null}
        {order.status === 'ready' && isWaiter ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => change(order, 'delivered')}>{t.ordersPage.delivered}</Button> : null}
        {isReception && order.status !== 'cancelled' && order.status !== 'delivered' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="danger" onClick={() => change(order, 'cancelled')}>{t.ordersPage.cancel}</Button> : null}
      </div>
    );
  }

  return (
    <AppShell title={roleScreenTitle(user, t)} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-5">
          {[...operationalMetricCards, { status: 'cancelled' as const, icon: 'warning' as const, tone: 'danger' as const }].map((card) => (
            <SmartMetricCard
              key={card.status}
              title={card.status === 'new' ? t.ordersPage.newOrders : card.status === 'preparing' ? t.ordersPage.preparing : card.status === 'ready' ? t.ordersPage.readyOrders : card.status === 'delivered' ? t.ordersPage.completed : t.ordersPage.cancelled}
              value={formatNumber(count(card.status))}
              hint={card.status === 'new' ? t.ordersPage.newHint : card.status === 'preparing' ? t.ordersPage.inKitchen : card.status === 'ready' ? (isWaiter ? t.ordersPage.waiterReadyHint : t.ordersPage.forServing) : card.status === 'delivered' ? t.ordersPage.served : t.ordersPage.needsReview}
              icon={card.icon}
              tone={card.tone}
            />
          ))}
        </div>

        <Card className="overflow-hidden p-0">
          <div className="border-b border-border bg-card/70 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black tracking-tight">{t.ordersPage.tableTitle}</h2>
                <p className="mt-2 text-sm font-bold leading-7 text-muted">{isKitchen ? t.ordersPage.kitchenTableHint : isWaiter ? t.ordersPage.waiterTableHint : t.ordersPage.tableHint}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={restaurant?.enable_kitchen_screen === false ? 'neutral' : 'success'}>{restaurant?.enable_kitchen_screen === false ? t.ordersPage.kitchenManual : t.ordersPage.kitchenEnabled}</Badge>
                <Badge tone={restaurant?.enable_waiter_screen === false ? 'neutral' : 'success'}>{restaurant?.enable_waiter_screen === false ? t.ordersPage.waiterManual : t.ordersPage.waiterEnabled}</Badge>
                <div className="rounded-2xl border border-border bg-background/60 px-4 py-2 text-sm font-black text-muted">
                  {t.ordersPage.visibleOrders}: <span className="text-foreground">{formatNumber(filtered.length)}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_220px_180px_auto] lg:items-end">
              <Input label={t.ordersPage.searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.ordersPage.searchPlaceholder} />
              <label className="grid gap-2 text-sm font-black"><span>{t.ordersPage.status}</span><select className="input-modern" value={status} onChange={(e) => { const next = e.target.value; setStatus(next); router.replace(`/restaurant/orders?status=${next}`); }}>{statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <Input label={t.order.date} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <Button variant="ghost" onClick={() => refresh()}>{t.common.refresh}</Button>
            </div>
          </div>

          {loading ? (
            <div className="p-5"><div className="grid gap-3">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-2xl bg-background/70" />)}</div></div>
          ) : filtered.length === 0 ? (
            <div className="p-5"><SmartEmpty title={t.ordersPage.emptyTitle} description={t.ordersPage.emptyDescription} icon="🧾" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1640px] border-collapse text-right">
                <thead>
                  <tr className="border-b border-border bg-background/80 text-xs font-black uppercase tracking-wide text-muted">
                    <th className="px-4 py-4">{t.ordersPage.orderNumber}</th>
                    <th className="px-4 py-4">{t.order.date}</th>
                    <th className="px-4 py-4">{t.order.time}</th>
                    <th className="px-4 py-4">{t.order.tableNumber}</th>
                    <th className="px-4 py-4">{t.ordersPage.itemsCount}</th>
                    <th className="px-4 py-4">{t.ordersPage.items}</th>
                    <th className="px-4 py-4">{t.ordersPage.customerNote}</th>
                    <th className="px-4 py-4">{t.ordersPage.estimatedPreparation}</th>
                    <th className="px-4 py-4">{t.ordersPage.status}</th>
                    <th className="px-4 py-4">{t.order.total}</th>
                    <th className="px-4 py-4 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((order) => (
                    <tr key={order.id} className="bg-card/30 align-top transition hover:bg-primary/5">
                      <td className="px-4 py-4"><button onClick={() => openDetails(order)} className="text-base font-black text-primary hover:underline">#{order.order_number}</button></td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatDate(order.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatTime(order.created_at)}</td>
                      <td className="px-4 py-4"><span className="inline-flex rounded-2xl border border-border bg-background/70 px-3 py-1 text-sm font-black">{t.dashboardUi.table} {formatNumber(order.table_number)}</span></td>
                      <td className="px-4 py-4"><div className="grid gap-1"><b className="text-base">{formatNumber(getItemsCount(order))}</b><span className="text-xs font-bold text-muted">{formatNumber(getPiecesCount(order))} {t.ordersPage.pieces}</span></div></td>
                      <td className="px-4 py-4">
                        <div className="grid max-w-[520px] gap-2">
                          {(order.items ?? []).map((item) => (
                            <div key={item.id} className="rounded-2xl border border-border/70 bg-background/65 px-3 py-2 text-sm font-bold leading-6">
                              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-black text-foreground">{item.product_name_snapshot}</span><span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted">× {formatNumber(item.quantity)}</span></div>
                              {item.options?.length ? <div className="mt-2 grid gap-1 text-xs text-muted">{item.options.map((option) => <div key={option.id} className="rounded-xl bg-card/80 px-2 py-1"><span className="font-black">{option.option_group_name_snapshot}: </span><span>{option.option_name_snapshot}</span>{!isKitchen && Number(option.option_price_snapshot) ? <span> + {formatMoney(option.option_price_snapshot)}</span> : null}</div>)}</div> : null}
                              {item.note ? <p className="mt-2 rounded-xl bg-warning/10 px-2 py-1 text-xs font-black text-warning">{t.ordersPage.itemNote}: {item.note}</p> : null}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-4">{order.customer_note ? <div className="max-w-[260px] rounded-2xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm font-black leading-7 text-warning">{order.customer_note}</div> : <span className="text-sm font-bold text-muted">{t.common.none}</span>}</td>
                      <td className="px-4 py-4"><span className="text-sm font-black">{order.estimated_preparation_minutes ? `${formatNumber(order.estimated_preparation_minutes)} ${t.ordersPage.minutes}` : t.common.none}</span></td>
                      <td className="px-4 py-4"><StatusBadge status={order.status} /></td>
                      <td className="whitespace-nowrap px-4 py-4 text-base font-black text-primary">{isKitchen ? '—' : formatMoney(order.total)}</td>
                      <td className="px-4 py-4 text-end">{renderRowActions(order)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
      <PreparationModal target={prepareTarget} labels={t} onClose={() => setPrepareTarget(null)} onConfirm={confirmPreparation} />
      {selected ? <OrderDetailsModal order={selected} history={history} labels={t} onClose={() => setSelected(null)} /> : null}
    </AppShell>
  );
}
