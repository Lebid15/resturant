'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { getOrderStatusLabel, restaurantNav } from '@/config/dashboardCore';
import { buildRoleStatusOptions, compareOperationalOrders, isKitchenRole, isReceptionRole, isWaiterRole, roleCanPrintKitchenTicket } from '@/config/orderFlowCore';
import { formatDate, formatMoney, formatNumber, formatTime } from '@/lib/format';
import { getMe } from '@/services/auth';
import { getAuthenticatedWebSocketUrl } from '@/services/api/client';
import { acceptOrder, cancelOrder, claimOrderForDelivery, claimServiceRequest, closeTableFromBill, completeServiceRequest, createKitchenShortage, deliverTableBill, deliverWaiterOrder, getOrderHistory, getRestaurantProfile, listKitchenShortages, listOrders, listServiceRequests, listTableBills, listTables, openTableLifecycle, sendOrderToKitchen, updateKitchenShortage, updateOrderReception, updateOrderStatus, updateServiceRequest, updateTableBillPayment } from '@/services/restaurant';
import type { CurrentUser } from '@/types/auth';
import type { Complaint, KitchenShortage, Order, OrderStatusHistory, Restaurant, RestaurantTable, TableBill } from '@/types/entities';

type PreparationTarget = { order: Order; source: 'manual_reception' | 'kitchen_start' } | null;
type ReceptionEditTarget = Order | null;
type CancelTarget = Order | null;
type HistoryTarget = Order | null;
type BillingTarget = TableBill | null;


const receptionOrderViews = new Set(['new', 'preparing', 'ready', 'delivered']);
const operationalSpecialViews = new Set(['bills', 'table-service', 'tables', 'shortages']);

function getOrdersRouteView(pathname?: string | null) {
  const parts = (pathname ?? '').split('/').filter(Boolean);
  return parts[0] === 'orders' ? (parts[1] ?? null) : null;
}

function getStatusFromRoute(pathname?: string | null, fallback?: string | null) {
  const view = getOrdersRouteView(pathname);
  if (view && receptionOrderViews.has(view)) return view;
  if (view && operationalSpecialViews.has(view)) return view;
  return fallback || 'new';
}

function getReceptionViewTitle(view: string | null, labels: any) {
  if (view === 'preparing') return labels.ordersPage.preparing;
  if (view === 'ready') return labels.ordersPage.readyOrders;
  if (view === 'delivered') return labels.ordersPage.deliveredOrders ?? labels.ordersPage.completed;
  if (view === 'bills') return labels.ordersPage.billingTitle;
  if (view === 'table-service') return labels.ordersPage.serviceRequestsTitle;
  if (view === 'tables') return 'الطاولات';
  if (view === 'shortages') return 'النواقص';
  return labels.ordersPage.newOrders;
}

type BillingForm = {
  payment_status: 'unpaid' | 'partial' | 'paid';
  payment_method: string;
  paid_amount: string;
  note: string;
};

type ReceptionEditForm = {
  table_number: string;
  customer_note: string;
  staff_note: string;
};

type ShortageForm = {
  item_name: string;
  category: string;
  unit: string;
  current_quantity: string;
  severity: string;
  note: string;
};

function shortageSeverityTone(severity?: string | null): 'neutral' | 'success' | 'warning' | 'danger' | 'primary' {
  if (severity === 'critical') return 'danger';
  if (severity === 'high') return 'warning';
  return 'primary';
}

function shortageSeverityLabel(severity?: string | null) {
  if (severity === 'critical') return 'حرج';
  if (severity === 'high') return 'مهم';
  return 'عادي';
}

function shortageStatusTone(status?: string | null): 'neutral' | 'success' | 'warning' | 'danger' | 'primary' {
  if (status === 'resolved') return 'success';
  if (status === 'ignored') return 'neutral';
  if (status === 'in_progress') return 'primary';
  return 'warning';
}

function shortageStatusLabel(status?: string | null) {
  if (status === 'resolved') return 'تم الحل';
  if (status === 'ignored') return 'تم التجاهل';
  if (status === 'in_progress') return 'قيد المعالجة';
  return 'مفتوح';
}

function emptyShortageForm(): ShortageForm {
  return { item_name: '', category: '', unit: '', current_quantity: '', severity: 'normal', note: '' };
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getPiecesCount(order: Order) {
  return order.items?.reduce((total, item) => total + Number(item.quantity || 0), 0) ?? 0;
}

function getItemsCount(order: Order) {
  return order.items?.length ?? 0;
}

function minutesSince(value?: string | null) {
  if (!value) return 0;
  const started = new Date(value).getTime();
  if (Number.isNaN(started)) return 0;
  return Math.max(0, Math.floor((Date.now() - started) / 60000));
}

function kitchenElapsedMinutes(order: Order) {
  return minutesSince(order.sent_to_kitchen_at || order.created_at);
}

function kitchenDelayTone(order: Order): 'success' | 'warning' | 'danger' | 'primary' {
  if (order.status !== 'preparing' || !order.estimated_preparation_minutes) return 'primary';
  const elapsed = kitchenElapsedMinutes(order);
  if (elapsed > order.estimated_preparation_minutes) return 'danger';
  if (elapsed >= Math.max(1, Math.floor(order.estimated_preparation_minutes * 0.75))) return 'warning';
  return 'success';
}

function printKitchenTicket(order: Order, labels: any) {
  const win = window.open('', '_blank', 'width=520,height=760');
  if (!win) return;
  const itemRows = (order.items ?? []).map((item) => {
    const options = item.options?.length
      ? `<div class="muted small">${item.options.map((opt) => `${escapeHtml(opt.option_group_name_snapshot)}: ${escapeHtml(opt.option_name_snapshot)}`).join('<br/>')}</div>`
      : '';
    const note = item.note ? `<div class="note"><b>${escapeHtml(labels.ordersPage.itemNote)}:</b> ${escapeHtml(item.note)}</div>` : '';
    return `<tr><td><b>${escapeHtml(item.product_name_snapshot)}</b>${options}${note}</td><td>${escapeHtml(formatNumber(item.quantity))}</td></tr>`;
  }).join('');

  win.document.write(`
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(labels.ordersPage.kitchenTicket)} #${escapeHtml(order.order_number)}</title>
        <style>
          @page{size:auto;margin:10mm}body{font-family:Arial,Tahoma,sans-serif;margin:0;color:#111827;direction:rtl}.sheet{padding:18px}.center{text-align:center}.muted{color:#6b7280}.small{font-size:12px;line-height:1.8}.line{border-top:1px dashed #9ca3af;margin:12px 0}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.box{border:1px solid #e5e7eb;border-radius:12px;padding:8px}.label{font-size:11px;color:#6b7280}.value{font-size:18px;font-weight:900}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border-bottom:1px solid #e5e7eb;padding:9px;text-align:right;vertical-align:top}.note{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:7px;margin-top:6px;font-size:12px;font-weight:700}.customer-note{background:#fef3c7;border:1px solid #f59e0b;border-radius:12px;padding:10px;margin:12px 0;font-weight:800}@media print{button{display:none}.sheet{padding:0}}
        </style>
      </head>
      <body>
        <div class="sheet">
          <button onclick="window.print()">${escapeHtml(labels.dashboardUi.printPdf ?? 'طباعة')}</button>
          <div class="center"><h2>${escapeHtml(labels.ordersPage.kitchenTicket)}</h2><p class="muted">#${escapeHtml(order.order_number)}</p></div>
          <div class="line"></div>
          <div class="meta">
            <div class="box"><div class="label">${escapeHtml(labels.order.date)}</div><div class="value">${escapeHtml(formatDate(order.created_at))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.order.time)}</div><div class="value">${escapeHtml(formatTime(order.created_at))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.order.tableNumber)}</div><div class="value">${escapeHtml(formatNumber(order.table_number))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.ordersPage.status)}</div><div class="value">${escapeHtml(getOrderStatusLabel(order.status, 'ar'))}</div></div>
          </div>
          ${order.estimated_preparation_minutes ? `<div class="box"><div class="label">${escapeHtml(labels.ordersPage.estimatedPreparation)}</div><div class="value">${escapeHtml(formatNumber(order.estimated_preparation_minutes))} ${escapeHtml(labels.ordersPage.minutes)}</div></div>` : ''}
          ${order.customer_note ? `<div class="customer-note"><b>${escapeHtml(labels.ordersPage.customerNote)}:</b><br/>${escapeHtml(order.customer_note)}</div>` : ''}
          <table><thead><tr><th>${escapeHtml(labels.ordersPage.items)}</th><th>${escapeHtml(labels.ordersPage.quantity)}</th></tr></thead><tbody>${itemRows}</tbody></table>
        </div>
      </body>
    </html>
  `);
  win.document.close();
}


function paymentStatusLabel(status?: string | null, labels?: any) {
  if (status === 'paid') return labels?.ordersPage?.paymentPaid ?? 'مدفوع';
  if (status === 'partial') return labels?.ordersPage?.paymentPartial ?? 'مدفوع جزئياً';
  return labels?.ordersPage?.paymentUnpaid ?? 'غير مدفوع';
}

function paymentMethodLabel(method?: string | null, labels?: any) {
  if (method === 'cash') return labels?.ordersPage?.paymentCash ?? 'نقدي';
  if (method === 'card' || method === 'bank') return labels?.ordersPage?.paymentBank ?? 'بطاقة / بنك';
  if (method === 'electronic') return labels?.ordersPage?.paymentElectronic ?? 'دفع إلكتروني';
  if (method === 'mixed') return labels?.ordersPage?.paymentMixed ?? 'مختلط';
  return labels?.common?.none ?? '—';
}

function paymentTone(status?: string | null): 'success' | 'warning' | 'danger' | 'primary' | 'neutral' {
  if (status === 'paid') return 'success';
  if (status === 'partial') return 'warning';
  return 'danger';
}

function mediaUrl(value?: string | null) {
  if (!value) return '';
  if (/^https?:\/\//.test(value)) return value;
  const apiOrigin = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(/\/api\/v1\/?$/, '');
  return `${apiOrigin}${value.startsWith('/') ? value : `/${value}`}`;
}

function printTableBill(bill: TableBill, labels: any, restaurant?: Restaurant | null) {
  const win = window.open('', '_blank', 'width=620,height=780');
  if (!win) return;
  const orderRows = (bill.orders ?? []).map((order) => {
    const items = (order.items ?? []).map((item) => `<div class="small"><b>${escapeHtml(item.product_name_snapshot)}</b> × ${escapeHtml(formatNumber(item.quantity))} — ${escapeHtml(formatMoney(item.total_price))}</div>`).join('');
    return `
      <tr>
        <td>#${escapeHtml(order.order_number)}${items ? `<div class="muted">${items}</div>` : ''}</td>
        <td>${escapeHtml(formatDate(order.created_at))} - ${escapeHtml(formatTime(order.created_at))}</td>
        <td>${escapeHtml(formatMoney(order.total))}</td>
      </tr>
    `;
  }).join('');
  const title = restaurant?.receipt_header || labels.ordersPage.tableBill;
  const footer = restaurant?.receipt_footer || '';
  const logo = restaurant?.receipt_show_logo !== false && restaurant?.logo_url
    ? `<img class="logo" src="${escapeHtml(mediaUrl(restaurant.logo_url))}" alt="${escapeHtml(restaurant.name)}" />`
    : '';
  win.document.write(`
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(labels.ordersPage.tableBill)} ${escapeHtml(bill.table_number)}</title>
        <style>
          @page{size:auto;margin:10mm}body{font-family:Arial,Tahoma,sans-serif;margin:0;color:#111827;direction:rtl}.sheet{padding:18px}.center{text-align:center}.brand{display:flex;align-items:center;justify-content:center;gap:12px}.logo{width:56px;height:56px;object-fit:contain;border:1px solid #e5e7eb;border-radius:14px;padding:6px}.muted{color:#6b7280}.line{border-top:1px dashed #9ca3af;margin:12px 0}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.box{border:1px solid #e5e7eb;border-radius:12px;padding:10px}.label{font-size:11px;color:#6b7280}.value{font-size:18px;font-weight:900}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border-bottom:1px solid #e5e7eb;padding:9px;text-align:right;vertical-align:top}.total{font-size:24px;font-weight:900}.footer{margin-top:16px;text-align:center;color:#6b7280;font-size:12px;line-height:1.9}@media print{button{display:none}.sheet{padding:0}}
        </style>
      </head>
      <body>
        <div class="sheet">
          <button onclick="window.print()">${escapeHtml(labels.dashboardUi.printPdf ?? 'طباعة')}</button>
          <div class="center"><div class="brand">${logo}<div><h2>${escapeHtml(title)}</h2><p class="muted">${escapeHtml(labels.dashboardUi.table)} ${escapeHtml(formatNumber(bill.table_number))}</p></div></div></div>
          <div class="line"></div>
          <div class="meta">
            <div class="box"><div class="label">${escapeHtml(labels.ordersPage.ordersCount)}</div><div class="value">${escapeHtml(formatNumber(bill.orders_count))}</div></div>
            <div class="box"><div class="label">${escapeHtml(labels.ordersPage.lastOrderAt)}</div><div class="value">${escapeHtml(formatTime(bill.last_order_at))}</div></div>
          </div>
          <table><thead><tr><th>${escapeHtml(labels.ordersPage.orderNumber)}</th><th>${escapeHtml(labels.order.date)}</th><th>${escapeHtml(labels.order.total)}</th></tr></thead><tbody>${orderRows}</tbody></table>
          <div class="line"></div>
          <div class="box"><div class="label">${escapeHtml(labels.ordersPage.totalBill)}</div><div class="total">${escapeHtml(formatMoney(bill.total_amount))}</div></div>
          ${footer ? `<div class="footer">${escapeHtml(footer)}</div>` : ''}
        </div>
      </body>
    </html>
  `);
  win.document.close();
}

function roleTitle(user: CurrentUser | null, labels: any) {
  if (user?.role === 'kitchen_staff') return labels.ordersPage.kitchenScreenTitle;
  if (user?.role === 'waiter') return labels.ordersPage.waiterScreenTitle;
  return labels.ordersPage.tableTitle;
}

function roleHint(user: CurrentUser | null, labels: any) {
  if (user?.role === 'kitchen_staff') return labels.ordersPage.kitchenTableHint;
  if (user?.role === 'waiter') return labels.ordersPage.waiterTableHint;
  return labels.ordersPage.receptionTableHint ?? labels.ordersPage.tableHint;
}

function PreparationModal({ target, labels, onClose, onConfirm }: { target: PreparationTarget; labels: any; onClose: () => void; onConfirm: (minutes?: number) => void }) {
  const [minutes, setMinutes] = useState('15');
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-2xl font-black">{target.source === 'kitchen_start' ? 'استلام الطلب' : labels.ordersPage.startPreparing}</h2>
        <p className="mt-2 text-sm font-bold leading-7 text-muted">{labels.ordersPage.preparationHint} #{target.order.order_number}</p>
        <div className="mt-5 grid gap-3">
          <Input label={labels.ordersPage.estimatedPreparation} type="number" min={1} max={240} value={minutes} onChange={(event) => setMinutes(event.target.value)} />
          <div className="grid grid-cols-4 gap-2">
            {[10, 15, 20, 30].map((value) => <Button key={value} type="button" variant="ghost" onClick={() => setMinutes(String(value))}>{formatNumber(value)}</Button>)}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
            <Button type="button" onClick={() => onConfirm(Number(minutes) || undefined)}>{target.source === 'kitchen_start' ? 'استلام الطلب' : labels.ordersPage.startPreparing}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShortageModal({ open, labels, form, setForm, onClose, onConfirm, title, confirmLabel }: { open: boolean; labels: any; form: ShortageForm; setForm: (value: ShortageForm) => void; onClose: () => void; onConfirm: () => void; title?: string; confirmLabel?: string }) {
  if (!open) return null;
  const patch = (key: keyof ShortageForm, value: string) => setForm({ ...form, [key]: value });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-2xl font-black">{title ?? labels.ordersPage.reportShortage}</h2>
        <p className="mt-2 text-sm font-bold leading-7 text-muted">{labels.ordersPage.shortagesHint}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <Input label={labels.ordersPage.shortageItemName} value={form.item_name} onChange={(event) => patch('item_name', event.target.value)} />
          <Input label={labels.ordersPage.shortageCategory} value={form.category} onChange={(event) => patch('category', event.target.value)} />
          <Input label={labels.ordersPage.shortageUnit} value={form.unit} onChange={(event) => patch('unit', event.target.value)} />
          <Input label={labels.ordersPage.currentQuantity} type="number" min={0} value={form.current_quantity} onChange={(event) => patch('current_quantity', event.target.value)} />
          <label className="grid gap-2 text-sm font-black md:col-span-2">
            <span>{labels.ordersPage.shortageSeverity}</span>
            <select className="input-modern" value={form.severity} onChange={(event) => patch('severity', event.target.value)}>
              <option value="normal">{labels.ordersPage.shortageNormal}</option>
              <option value="high">{labels.ordersPage.shortageHigh}</option>
              <option value="critical">{labels.ordersPage.shortageCritical}</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-black md:col-span-2">
            <span>{labels.ordersPage.shortageNote}</span>
            <textarea className="input-modern min-h-28 resize-none" value={form.note} onChange={(event) => patch('note', event.target.value)} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
          <Button type="button" onClick={onConfirm} disabled={!form.item_name.trim()}>{confirmLabel ?? labels.ordersPage.saveShortage}</Button>
        </div>
      </div>
    </div>
  );
}


function ReceptionEditModal({ target, labels, form, setForm, onClose, onConfirm }: { target: ReceptionEditTarget; labels: any; form: ReceptionEditForm; setForm: (value: ReceptionEditForm) => void; onClose: () => void; onConfirm: () => void }) {
  if (!target) return null;
  const patch = (key: keyof ReceptionEditForm, value: string) => setForm({ ...form, [key]: value });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-2xl font-black">{labels.ordersPage.receptionEditTitle}</h2>
        <p className="mt-2 text-sm font-bold leading-7 text-muted">{labels.ordersPage.receptionEditHint} #{target.order_number}</p>
        <div className="mt-5 grid gap-3">
          <Input label={labels.order.tableNumber} type="number" min={1} value={form.table_number} onChange={(event) => patch('table_number', event.target.value)} />
          <label className="grid gap-2 text-sm font-black">
            <span>{labels.ordersPage.customerNote}</span>
            <textarea className="input-modern min-h-24 resize-none" value={form.customer_note} onChange={(event) => patch('customer_note', event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm font-black">
            <span>{labels.ordersPage.staffNote}</span>
            <textarea className="input-modern min-h-24 resize-none" value={form.staff_note} onChange={(event) => patch('staff_note', event.target.value)} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
          <Button type="button" onClick={onConfirm}>{labels.common.save}</Button>
        </div>
      </div>
    </div>
  );
}

function CancelOrderModal({ target, labels, reason, setReason, onClose, onConfirm }: { target: CancelTarget; labels: any; reason: string; setReason: (value: string) => void; onClose: () => void; onConfirm: () => void }) {
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-[2rem] border border-danger/25 bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-2xl font-black text-danger">{labels.ordersPage.cancelOrderTitle}</h2>
        <p className="mt-2 text-sm font-bold leading-7 text-muted">{labels.ordersPage.cancelOrderHint} #{target.order_number}</p>
        <label className="mt-5 grid gap-2 text-sm font-black">
          <span>{labels.ordersPage.cancelReason}</span>
          <textarea className="input-modern min-h-32 resize-none" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
          <Button type="button" variant="danger" onClick={onConfirm} disabled={reason.trim().length < 2}>{labels.ordersPage.confirmCancel}</Button>
        </div>
      </div>
    </div>
  );
}

function OrderHistoryModal({ target, labels, history, loading, onClose }: { target: HistoryTarget; labels: any; history: OrderStatusHistory[]; loading: boolean; onClose: () => void }) {
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black">{labels.ordersPage.auditTrailTitle}</h2>
            <p className="mt-2 text-sm font-bold text-muted">#{target.order_number}</p>
          </div>
          <Button type="button" variant="ghost" onClick={onClose}>{labels.common.close ?? 'إغلاق'}</Button>
        </div>
        <div className="mt-5 grid max-h-[520px] gap-3 overflow-auto pe-1">
          {loading ? <div className="h-24 animate-pulse rounded-3xl bg-background/70" /> : null}
          {!loading && history.length === 0 ? <SmartEmpty title={labels.ordersPage.noStatusHistory} description={labels.ordersPage.auditTrailHint} icon="🧾" /> : null}
          {!loading && history.map((item) => (
            <div key={item.id} className="rounded-3xl border border-border bg-background/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <b className="text-base font-black">{item.from_status ? `${getOrderStatusLabel(item.from_status, 'ar')} → ` : ''}{getOrderStatusLabel(item.to_status, 'ar')}</b>
                  <p className="mt-1 text-xs font-bold text-muted">{formatDate(item.created_at)} • {formatTime(item.created_at)}</p>
                </div>
                <Badge tone="primary">{item.user_id ? `${labels.ordersPage.userId}: ${formatNumber(item.user_id)}` : labels.ordersPage.systemAction}</Badge>
              </div>
              {item.note ? <p className="mt-3 rounded-2xl bg-card/80 p-3 text-sm font-bold leading-7">{item.note}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}



type ReceptionAlert = {
  id: string;
  kind: 'order' | 'service';
  title: string;
  message: string;
  href: string;
  createdAt: number;
};

function playReceptionAlertSound() {
  try {
    const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextCtor) return;
    const context = new AudioContextCtor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    oscillator.frequency.setValueAtTime(660, context.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.36);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.38);
    window.setTimeout(() => context.close().catch(() => undefined), 600);
  } catch {
    // Some browsers block audio until the user interacts with the page.
  }
}

function ReceptionAlertsPanel({ alerts, labels, onOpen, onDismiss, onDismissAll }: { alerts: ReceptionAlert[]; labels: any; onOpen: (alert: ReceptionAlert) => void; onDismiss: (id: string) => void; onDismissAll: () => void }) {
  if (alerts.length === 0) return null;
  return (
    <div className="fixed bottom-5 start-5 z-[70] grid w-[calc(100vw-2.5rem)] max-w-md gap-3">
      <div className="rounded-[1.5rem] border border-primary/30 bg-card/95 p-3 shadow-2xl backdrop-blur">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <b className="text-sm font-black">{labels.ordersPage.receptionAlertsTitle ?? 'تنبيهات الاستقبال'}</b>
            <p className="mt-1 text-xs font-bold text-muted">{labels.ordersPage.receptionAlertsHint ?? 'طلبات تحتاج متابعة فورية.'}</p>
          </div>
          <button type="button" className="rounded-full border border-border px-3 py-1 text-xs font-black text-muted hover:bg-background" onClick={onDismissAll}>{labels.ordersPage.dismissAllAlerts ?? 'إخفاء الكل'}</button>
        </div>
        <div className="grid max-h-[460px] gap-2 overflow-auto pe-1">
          {alerts.map((alert) => (
            <div key={alert.id} className={`rounded-[1.25rem] border p-4 ${alert.kind === 'order' ? 'border-warning/35 bg-warning/10' : 'border-primary/30 bg-primary/10'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xl">{alert.kind === 'order' ? '🔔' : '🛎️'}</span>
                    <b className="text-base font-black">{alert.title}</b>
                  </div>
                  <p className="mt-2 text-sm font-bold leading-7 text-foreground/85">{alert.message}</p>
                  <p className="mt-1 text-xs font-bold text-muted">{new Date(alert.createdAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <button type="button" className="rounded-full border border-border bg-card px-2 py-1 text-xs font-black text-muted hover:bg-background" onClick={() => onDismiss(alert.id)}>×</button>
              </div>
              <div className="mt-3 flex justify-end">
                <Button type="button" className="min-h-9 px-4 py-1.5 text-xs" onClick={() => onOpen(alert)}>{labels.ordersPage.openAlert ?? 'فتح'}</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BillingPaymentModal({ target, labels, form, setForm, onClose, onConfirm }: { target: BillingTarget; labels: any; form: BillingForm; setForm: (value: BillingForm) => void; onClose: () => void; onConfirm: () => void }) {
  if (!target) return null;
  const patch = (key: keyof BillingForm, value: string) => setForm({ ...form, [key]: value });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-2xl font-black">{labels.ordersPage.registerPayment}</h2>
        <p className="mt-2 text-sm font-bold leading-7 text-muted">{labels.dashboardUi.table} {formatNumber(target.table_number)} • {labels.ordersPage.remainingAmount}: {formatMoney(target.remaining_amount)}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <label className="grid gap-2 text-sm font-black">
            <span>{labels.ordersPage.paymentStatus}</span>
            <select className="input-modern" value={form.payment_status} onChange={(event) => patch('payment_status', event.target.value)}>
              <option value="unpaid">{labels.ordersPage.paymentUnpaid}</option>
              <option value="partial">{labels.ordersPage.paymentPartial}</option>
              <option value="paid">{labels.ordersPage.paymentPaid}</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-black">
            <span>{labels.ordersPage.paymentMethod}</span>
            <select className="input-modern" value={form.payment_method} onChange={(event) => patch('payment_method', event.target.value)}>
              <option value="cash">{labels.ordersPage.paymentCash}</option>
              <option value="bank">{labels.ordersPage.paymentBank}</option>
              <option value="electronic">{labels.ordersPage.paymentElectronic}</option>
              <option value="mixed">{labels.ordersPage.paymentMixed}</option>
            </select>
          </label>
          {form.payment_status === 'partial' ? <Input label={labels.ordersPage.paidAmount} type="number" min={0} value={form.paid_amount} onChange={(event) => patch('paid_amount', event.target.value)} /> : null}
          <label className="grid gap-2 text-sm font-black md:col-span-2">
            <span>{labels.ordersPage.paymentNote}</span>
            <textarea className="input-modern min-h-24 resize-none" value={form.note} onChange={(event) => patch('note', event.target.value)} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{labels.common.cancel}</Button>
          <Button type="button" onClick={onConfirm}>{labels.ordersPage.savePayment}</Button>
        </div>
      </div>
    </div>
  );
}

export default function OrdersConsolePage() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeView = getOrdersRouteView(pathname);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(() => getStatusFromRoute(pathname, searchParams.get('status')));
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [prepareTarget, setPrepareTarget] = useState<PreparationTarget>(null);
  const [serviceRequests, setServiceRequests] = useState<Complaint[]>([]);
  const [tableBills, setTableBills] = useState<TableBill[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [billingTarget, setBillingTarget] = useState<BillingTarget>(null);
  const [billingForm, setBillingForm] = useState<BillingForm>({ payment_status: 'paid', payment_method: 'cash', paid_amount: '', note: '' });
  const [kitchenShortages, setKitchenShortages] = useState<KitchenShortage[]>([]);
  const [shortageModalOpen, setShortageModalOpen] = useState(false);
  const [editingShortage, setEditingShortage] = useState<KitchenShortage | null>(null);
  const [shortageForm, setShortageForm] = useState<ShortageForm>(emptyShortageForm());
  const [receptionEditTarget, setReceptionEditTarget] = useState<ReceptionEditTarget>(null);
  const [receptionEditForm, setReceptionEditForm] = useState<ReceptionEditForm>({ table_number: '', customer_note: '', staff_note: '' });
  const [cancelTarget, setCancelTarget] = useState<CancelTarget>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [historyTarget, setHistoryTarget] = useState<HistoryTarget>(null);
  const [historyRows, setHistoryRows] = useState<OrderStatusHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [receptionAlerts, setReceptionAlerts] = useState<ReceptionAlert[]>([]);
  const seenReceptionAlertIds = useRef<Set<string>>(new Set());

  const isKitchen = isKitchenRole(user?.role);
  const isWaiter = isWaiterRole(user?.role);
  const isReception = Boolean(user && isReceptionRole(user.role));

  async function refresh(showLoading = false) {
    if (showLoading) setLoading(true);
    try {
      setOrders(await listOrders());
    } catch {
      setOrders([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  async function refreshServiceRequests() {
    try {
      setServiceRequests(await listServiceRequests());
    } catch {
      setServiceRequests([]);
    }
  }

  async function refreshTableBills() {
    if (!isReception && !isWaiter) {
      setTableBills([]);
      return;
    }
    try {
      setTableBills(await listTableBills(false));
    } catch {
      setTableBills([]);
    }
  }

  async function refreshTables() {
    if (!isWaiter && !isReception) {
      setTables([]);
      return;
    }
    try {
      setTables(await listTables());
    } catch {
      setTables([]);
    }
  }

  async function refreshKitchenData() {
    if (!isKitchen) {
      setKitchenShortages([]);
      return;
    }
    try {
      setKitchenShortages(await listKitchenShortages());
    } catch {
      setKitchenShortages([]);
    }
  }

  useEffect(() => {
    setLoading(true);
    getMe().then(setUser).catch(() => setUser(null));
    getRestaurantProfile().then(setRestaurant).catch(() => setRestaurant(null));
    refresh(true);
    refreshServiceRequests();
    refreshTableBills();
    refreshTables();
    refreshKitchenData();
    const timer = window.setInterval(() => { refresh(false); refreshServiceRequests(); refreshTableBills(); refreshTables(); refreshKitchenData(); }, 30000);
    return () => window.clearInterval(timer);
  }, [user?.role]);

  useEffect(() => {
    setStatus(getStatusFromRoute(pathname, searchParams.get('status')));
  }, [pathname, searchParams]);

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
      socket.onmessage = (event) => {
        handleRealtimeReceptionMessage(event);
        refresh(false);
        refreshServiceRequests();
        refreshTableBills();
        refreshTables();
        refreshKitchenData();
      };
      socket.onclose = () => { if (!isClosed) reconnectTimer = window.setTimeout(connect, 5000); };
      socket.onerror = () => socket?.close();
    };
    connect();
    return () => { isClosed = true; if (reconnectTimer) window.clearTimeout(reconnectTimer); socket?.close(); };
  }, [restaurant?.id, user?.role]);

  const roleScopedOrders = useMemo(() => {
    let scoped = orders;
    if (isKitchen) scoped = scoped.filter((order) => Boolean(order.sent_to_kitchen_at) && ['new', 'preparing'].includes(order.status));
    if (isWaiter) scoped = scoped.filter((order) => ['ready', 'delivered'].includes(order.status));
    return scoped;
  }, [orders, isKitchen, isWaiter]);

  const filteredOrders = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return roleScopedOrders
      .filter((order) => status === 'all' || status === 'kitchen' || order.status === status)
      .filter((order) => {
        const itemsText = order.items?.map((item) => item.product_name_snapshot).join(' ').toLowerCase() ?? '';
        return !normalized || order.order_number.toLowerCase().includes(normalized) || String(order.table_number).includes(normalized) || itemsText.includes(normalized);
      })
      .sort(compareOperationalOrders);
  }, [roleScopedOrders, query, status]);

  const count = (value: string) => roleScopedOrders.filter((order) => order.status === value).length;
  const activeServiceRequests = serviceRequests.filter((request) => !['resolved', 'archived'].includes(request.status));
  const activeKitchenShortages = kitchenShortages.filter((item) => ['open', 'in_progress'].includes(item.status));
  const showBillingView = (isReception || isWaiter) && routeView === 'bills';
  const showTableServiceView = (isReception || isWaiter) && routeView === 'table-service';
  const showTablesView = (isReception || isWaiter) && routeView === 'tables';
  const showKitchenShortagesView = isKitchen && routeView === 'shortages';
  const showOrdersView = !showBillingView && !showTableServiceView && !showTablesView && !showKitchenShortagesView;
  const receptionViewTitle = getReceptionViewTitle(routeView, t);

  function serviceRequestLabel(code?: string | null) {
    if (code === 'waiter') return t.ordersPage.serviceWaiter;
    if (code === 'water') return t.ordersPage.serviceWater;
    if (code === 'napkins') return t.ordersPage.serviceNapkins;
    if (code === 'cleaning') return t.ordersPage.serviceCleaning;
    if (code === 'bill') return t.ordersPage.serviceBill;
    return t.ordersPage.serviceRequest;
  }

  function pushReceptionAlert(alert: ReceptionAlert) {
    if (!isReception) return;
    if (seenReceptionAlertIds.current.has(alert.id)) return;
    seenReceptionAlertIds.current.add(alert.id);
    setReceptionAlerts((current) => [alert, ...current].slice(0, 6));
    playReceptionAlertSound();
  }

  function openReceptionAlert(alert: ReceptionAlert) {
    setReceptionAlerts((current) => current.filter((item) => item.id !== alert.id));
    router.push(alert.href);
  }

  function handleRealtimeReceptionMessage(raw: MessageEvent) {
    let payload: any = null;
    try {
      payload = JSON.parse(raw.data);
    } catch {
      return;
    }
    if (!payload || !isReception) return;
    if (payload.type === 'order_created') {
      const orderNumber = payload.order_number ? `#${payload.order_number}` : '';
      const tableLabel = payload.table_number ? `${t.dashboardUi.table} ${formatNumber(payload.table_number)}` : t.dashboardUi.table;
      const totalLabel = payload.total ? `${t.order.total}: ${formatMoney(payload.total)}` : '';
      pushReceptionAlert({
        id: `order-${payload.order_id ?? payload.order_number ?? Date.now()}`,
        kind: 'order',
        title: t.ordersPage.newOrderAlertTitle ?? 'طلب جديد',
        message: [tableLabel, orderNumber, totalLabel].filter(Boolean).join(' • '),
        href: '/orders/new',
        createdAt: Date.now(),
      });
    }
    if (payload.type === 'service_request_created') {
      const serviceLabel = serviceRequestLabel(payload.service_code);
      const tableLabel = payload.table_number ? `${t.dashboardUi.table} ${formatNumber(payload.table_number)}` : t.dashboardUi.table;
      pushReceptionAlert({
        id: `service-${payload.request_id ?? Date.now()}`,
        kind: 'service',
        title: t.ordersPage.newServiceAlertTitle ?? 'طلب خدمة طاولة',
        message: `${tableLabel} • ${serviceLabel}`,
        href: '/orders/table-service',
        createdAt: Date.now(),
      });
    }
  }

  function openBillingPayment(bill: TableBill) {
    setBillingTarget(bill);
    setBillingForm({
      payment_status: bill.payment_status === 'partial' ? 'partial' : 'paid',
      payment_method: bill.payment_method && bill.payment_method !== 'mixed' ? bill.payment_method : 'cash',
      paid_amount: bill.remaining_amount || '',
      note: '',
    });
  }

  async function saveBillingPayment() {
    if (!billingTarget) return;
    try {
      await updateTableBillPayment(billingTarget.table_number, {
        payment_status: billingForm.payment_status,
        payment_method: billingForm.payment_status === 'unpaid' ? null : billingForm.payment_method,
        paid_amount: billingForm.payment_status === 'partial' ? billingForm.paid_amount : null,
        note: billingForm.note.trim() || null,
      });
      setBillingTarget(null);
      await refreshTableBills();
      await refresh(false);
      toast.success(t.ordersPage.paymentSaved);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function changeServiceRequest(request: Complaint, nextStatus: string) {
    try {
      await updateServiceRequest(request.id, { status: nextStatus });
      await refreshServiceRequests();
      toast.success(t.ordersPage.statusChanged);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function claimWaiterService(request: Complaint) {
    try {
      await claimServiceRequest(request.id);
      await refreshServiceRequests();
      toast.success('تم استلام خدمة الطاولة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function completeWaiterService(request: Complaint) {
    try {
      await completeServiceRequest(request.id);
      await refreshServiceRequests();
      toast.success('تم إنهاء خدمة الطاولة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function claimReadyOrder(order: Order) {
    try {
      await claimOrderForDelivery(order.id);
      await refresh(false);
      toast.success('تم استلام الطلب الجاهز باسمك');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function deliverReadyOrder(order: Order) {
    try {
      await deliverWaiterOrder(order.id);
      await refresh(false);
      toast.success('تم تسليم الطلب');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function deliverBillToCustomer(bill: TableBill) {
    try {
      await deliverTableBill(bill.table_number);
      await refreshTableBills();
      await refreshTables();
      toast.success('تم تسجيل تسليم الفاتورة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function closeCustomerTable(tableNumber: number) {
    try {
      await closeTableFromBill(tableNumber);
      await refreshTableBills();
      await refreshTables();
      toast.success('تم إغلاق الطاولة وأصبحت متاحة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function settleAndCloseCustomerTable(bill: TableBill) {
    try {
      if (Number(bill.remaining_amount || 0) > 0) {
        await updateTableBillPayment(bill.table_number, {
          payment_status: 'paid',
          payment_method: bill.payment_method && bill.payment_method !== 'mixed' ? bill.payment_method : 'cash',
          paid_amount: null,
          note: 'paid_before_table_close',
        });
      }
      await closeTableFromBill(bill.table_number);
      await refreshTableBills();
      await refreshTables();
      toast.success('تم تسجيل الدفع وإغلاق الطاولة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function openWaiterTable(table: RestaurantTable) {
    try {
      await openTableLifecycle(table.id);
      await refreshTables();
      toast.success('تم فتح الطاولة باسمك');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function closeWaiterTable(table: RestaurantTable) {
    try {
      await closeTableFromBill(table.number);
      await refreshTables();
      toast.success('تم إغلاق الطاولة');
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  function openCreateShortage() {
    setEditingShortage(null);
    setShortageForm(emptyShortageForm());
    setShortageModalOpen(true);
  }

  function openEditShortage(shortage: KitchenShortage) {
    setEditingShortage(shortage);
    setShortageForm({
      item_name: shortage.item_name ?? '',
      category: shortage.category ?? '',
      unit: shortage.unit ?? '',
      current_quantity: shortage.current_quantity ? String(shortage.current_quantity) : '',
      severity: shortage.severity ?? 'normal',
      note: shortage.note ?? '',
    });
    setShortageModalOpen(true);
  }

  function closeShortageModal() {
    setShortageModalOpen(false);
    setEditingShortage(null);
    setShortageForm(emptyShortageForm());
  }

  async function saveKitchenShortage() {
    try {
      const payload = {
        item_name: shortageForm.item_name.trim(),
        category: shortageForm.category.trim() || null,
        unit: shortageForm.unit.trim() || null,
        current_quantity: shortageForm.current_quantity || null,
        severity: shortageForm.severity,
        note: shortageForm.note.trim() || null,
      };
      if (editingShortage) {
        await updateKitchenShortage(editingShortage.id, payload);
        toast.success('تم تعديل النقص');
      } else {
        await createKitchenShortage(payload);
        toast.success(t.ordersPage.shortageSaved);
      }
      closeShortageModal();
      await refreshKitchenData();
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function changeKitchenShortage(shortage: KitchenShortage, nextStatus: string) {
    try {
      await updateKitchenShortage(shortage.id, { status: nextStatus });
      await refreshKitchenData();
      toast.success(t.ordersPage.statusChanged);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function acceptReceptionOrder(order: Order) {
    try {
      await acceptOrder(order.id);
      await refresh(false);
      toast.success(t.ordersPage.orderAcceptedMessage);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  function openReceptionEdit(order: Order) {
    setReceptionEditTarget(order);
    setReceptionEditForm({
      table_number: String(order.table_number || ''),
      customer_note: order.customer_note || '',
      staff_note: order.staff_note || '',
    });
  }

  async function saveReceptionEdit() {
    if (!receptionEditTarget) return;
    try {
      await updateOrderReception(receptionEditTarget.id, {
        table_number: Number(receptionEditForm.table_number) || receptionEditTarget.table_number,
        customer_note: receptionEditForm.customer_note,
        staff_note: receptionEditForm.staff_note,
      });
      setReceptionEditTarget(null);
      await refresh(false);
      toast.success(t.ordersPage.receptionEditSaved);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  function openCancelOrder(order: Order) {
    setCancelTarget(order);
    setCancelReason(order.cancellation_reason || '');
  }

  async function confirmCancelOrder() {
    if (!cancelTarget) return;
    try {
      await cancelOrder(cancelTarget.id, cancelReason.trim());
      setCancelTarget(null);
      setCancelReason('');
      await refresh(false);
      toast.success(t.ordersPage.orderCancelledMessage);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function openHistory(order: Order) {
    setHistoryTarget(order);
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      setHistoryRows(await getOrderHistory(order.id));
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function change(order: Order, nextStatus: string, options: { estimated_preparation_minutes?: number | null } = {}) {
    try {
      await updateOrderStatus(order.id, nextStatus, options);
      await refresh(false);
      toast.success(t.ordersPage.statusChanged);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  async function sendToKitchen(order: Order) {
    try {
      await sendOrderToKitchen(order.id);
      await refresh(false);
      toast.success(t.ordersPage.sentToKitchenMessage ?? t.ordersPage.statusChanged);
    } catch (error: any) {
      toast.error(error?.message || t.common.error);
    }
  }

  function confirmPreparation(minutes?: number) {
    if (!prepareTarget) return;
    change(prepareTarget.order, 'preparing', { estimated_preparation_minutes: minutes ?? null });
    setPrepareTarget(null);
  }

  function setStatusFilter(next: string) {
    setStatus(next);
    if ((isReception || isWaiter) && receptionOrderViews.has(next)) {
      router.replace(`/orders/${next}`);
      return;
    }
    router.replace(`/orders?status=${next}`);
  }

  function stageAction(order: Order) {
    if (isReception) {
      if (order.status === 'new') {
        if (restaurant?.enable_kitchen_screen === false) {
          return <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => setPrepareTarget({ order, source: 'manual_reception' })}>{t.ordersPage.startPreparing}</Button>;
        }
        return order.sent_to_kitchen_at
          ? null
          : <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => sendToKitchen(order)}>{t.ordersPage.sendToKitchen ?? 'إرسال للمطبخ'}</Button>;
      }
      if (order.status === 'preparing' && restaurant?.enable_kitchen_screen === false) {
        return <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => change(order, 'ready')}>{t.ordersPage.ready}</Button>;
      }
      if (order.status === 'ready' && restaurant?.enable_waiter_screen === false) {
        return <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => change(order, 'delivered')}>{t.ordersPage.delivered}</Button>;
      }
      return null;
    }
    if (isKitchen) {
      if (order.status === 'new') return <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => setPrepareTarget({ order, source: 'kitchen_start' })}>استلام الطلب</Button>;
      if (order.status === 'preparing') return <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => change(order, 'ready')}>إرسال للتسليم</Button>;
      return null;
    }
    if (isWaiter && order.status === 'ready') {
      if (!order.waiter_claimed_by_user_id) {
        return <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => claimReadyOrder(order)}>استلام الطلب</Button>;
      }
      if (order.waiter_claimed_by_user_id === user?.id) {
        return <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => deliverReadyOrder(order)}>تم التسليم</Button>;
      }
      return <Badge tone="warning">مستلم من نادل آخر</Badge>;
    }
    return null;
  }

  function actions(order: Order) {
    const action = stageAction(order);
    const canEditBeforeKitchen = isReception && order.status === 'new' && !order.sent_to_kitchen_at;
    return (
      <div className="flex min-w-[290px] flex-wrap justify-end gap-2">
        {restaurant?.enable_kitchen_printing !== false && order.status !== 'delivered' && roleCanPrintKitchenTicket(user?.role) ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => printKitchenTicket(order, t)}>{t.ordersPage.kitchenTicket}</Button> : null}
        {canEditBeforeKitchen ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => openReceptionEdit(order)}>{t.ordersPage.editBeforeKitchen}</Button> : null}
        {action}
        {isReception && order.status !== 'delivered' && order.status !== 'cancelled' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="danger" onClick={() => openCancelOrder(order)}>{t.ordersPage.cancel}</Button> : null}
      </div>
    );
  }

  const statusOptions = buildRoleStatusOptions(user?.role, locale);

  return (
    <AppShell title={roleTitle(user, t)} navItems={restaurantNav}>
      <div className="grid gap-5">
        {showTableServiceView ? (
          <Card className="overflow-hidden p-0">
            <div className="border-b border-border bg-card/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black">{t.ordersPage.serviceRequestsTitle}</h2>
                  <p className="mt-2 text-sm font-bold leading-7 text-muted">{t.ordersPage.serviceRequestsHint}</p>
                </div>
                <Badge tone={activeServiceRequests.length ? 'warning' : 'success'}>{formatNumber(activeServiceRequests.length)}</Badge>
              </div>
            </div>
            {activeServiceRequests.length === 0 ? (
              <div className="p-5"><SmartEmpty title={t.ordersPage.noServiceRequests} description={t.ordersPage.serviceRequestsHint} icon="🛎️" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-border bg-background/80 text-xs font-black uppercase tracking-wide text-muted">
                      <th className="px-4 py-4">{t.order.tableNumber}</th>
                      <th className="px-4 py-4">{t.ordersPage.serviceRequest}</th>
                      <th className="px-4 py-4">{t.order.time}</th>
                      <th className="px-4 py-4">{t.ordersPage.priority ?? 'الأولوية'}</th>
                      <th className="px-4 py-4">{t.ordersPage.status}</th>
                      <th className="px-4 py-4">{t.ordersPage.customerNote}</th>
                      <th className="px-4 py-4 text-end">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activeServiceRequests
                      .slice()
                      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                      .map((request) => (
                        <tr key={request.id} className="bg-card/30 align-top transition hover:bg-primary/5">
                          <td className="px-4 py-4"><span className="inline-flex rounded-2xl border border-border bg-background/70 px-3 py-1 text-sm font-black">{request.table_number ? `${t.dashboardUi.table} ${formatNumber(request.table_number)}` : '—'}</span></td>
                          <td className="px-4 py-4"><b className="text-sm font-black">{serviceRequestLabel(request.service_code)}</b></td>
                          <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatTime(request.created_at)}</td>
                          <td className="px-4 py-4"><Badge tone={request.priority === 'urgent' || request.priority === 'high' ? 'danger' : 'primary'}>{request.priority === 'urgent' || request.priority === 'high' ? (t.ordersPage.highPriority ?? 'مهم') : (t.ordersPage.normalPriority ?? 'عادي')}</Badge></td>
                          <td className="px-4 py-4"><Badge tone={request.status === 'new' ? 'warning' : 'primary'}>{request.status === 'new' ? t.ordersPage.newOrders : request.status}</Badge></td>
                          <td className="px-4 py-4"><div className="max-w-[340px] rounded-2xl bg-background/65 px-3 py-2 text-sm font-bold leading-7">{request.message || t.common.none}</div></td>
                          <td className="px-4 py-4 text-end">
                            <div className="flex min-w-[210px] flex-wrap justify-end gap-2">
                              {request.status === 'new' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => isWaiter ? claimWaiterService(request) : changeServiceRequest(request, 'in_review')}>{isWaiter ? 'استلام الخدمة' : t.ordersPage.markInReview}</Button> : null}
                              {request.status === 'in_review' && (!request.assigned_to_user_id || request.assigned_to_user_id === user?.id || !isWaiter) ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => isWaiter ? completeWaiterService(request) : changeServiceRequest(request, 'resolved')}>{isWaiter ? 'إنهاء الخدمة' : t.ordersPage.markResolved}</Button> : null}
                              {request.status === 'new' && !isWaiter ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => changeServiceRequest(request, 'resolved')}>{t.ordersPage.markResolved}</Button> : null}
                              {isWaiter && request.assigned_to_user_id && request.assigned_to_user_id !== user?.id ? <Badge tone="warning">مستلمة من موظف آخر</Badge> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}


        {showTablesView ? (
          <Card className="overflow-hidden p-0">
            <div className="border-b border-border bg-card/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black">الطاولات</h2>
                  <p className="mt-2 text-sm font-bold leading-7 text-muted">فتح الطاولة عند استقبال الزبون وإغلاقها بعد تسوية الفاتورة.</p>
                </div>
                <Badge tone="primary">{formatNumber(tables.length)}</Badge>
              </div>
            </div>
            {tables.length === 0 ? (
              <div className="p-5"><SmartEmpty title="لا توجد طاولات" description="أضف الطاولات من إعدادات QR والطاولات." icon="🪑" /></div>
            ) : (
              <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
                {tables.map((table) => (
                  <div key={table.id} className="rounded-[1.6rem] border border-border bg-background/55 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-black">{t.dashboardUi.table} {formatNumber(table.number)}</h3>
                        <p className="mt-1 text-xs font-bold text-muted">{table.zone || table.name || 'صالة المطعم'} • {formatNumber(table.seats)} كراسي</p>
                      </div>
                      <Badge tone={table.is_reserved ? 'warning' : 'success'}>{table.is_reserved ? 'مشغولة' : 'متاحة'}</Badge>
                    </div>
                    <div className="mt-4 grid gap-2 text-xs font-bold text-muted">
                      <span>فتح الطاولة: {table.opened_at ? `${formatDate(table.opened_at)} - ${formatTime(table.opened_at)}` : '—'}</span>
                      <span>تسليم الفاتورة: {table.bill_delivered_at ? formatTime(table.bill_delivered_at) : '—'}</span>
                    </div>
                    <div className="mt-4 flex flex-wrap justify-end gap-2">
                      {!table.is_reserved ? (
                        <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => openWaiterTable(table)}>فتح طاولة</Button>
                      ) : tableBills.some((bill) => bill.table_number === table.number) ? (
                        <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => router.push('/orders/bills')}>الفاتورة / إغلاق الطاولة</Button>
                      ) : (
                        <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => closeWaiterTable(table)}>إغلاق الطاولة بدون فاتورة</Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : null}


        {showBillingView ? (
          <Card className="overflow-hidden p-0">
            <div className="border-b border-border bg-card/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black">{t.ordersPage.billingTitle}</h2>
                  <p className="mt-2 text-sm font-bold leading-7 text-muted">{t.ordersPage.billingHint}</p>
                </div>
                <Badge tone={tableBills.length ? 'primary' : 'success'}>{formatNumber(tableBills.length)}</Badge>
              </div>
            </div>
            {tableBills.length === 0 ? (
              <div className="p-5"><SmartEmpty title={t.ordersPage.noOpenBills} description={t.ordersPage.billingHint} icon="💳" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-border bg-background/80 text-xs font-black uppercase tracking-wide text-muted">
                      <th className="px-4 py-4">{t.order.tableNumber}</th>
                      <th className="px-4 py-4">{t.ordersPage.ordersCount}</th>
                      <th className="px-4 py-4">{t.ordersPage.totalBill}</th>
                      <th className="px-4 py-4">{t.ordersPage.paidAmount}</th>
                      <th className="px-4 py-4">{t.ordersPage.remainingAmount}</th>
                      <th className="px-4 py-4">{t.ordersPage.paymentStatus}</th>
                      <th className="px-4 py-4">{t.ordersPage.paymentMethod}</th>
                      <th className="px-4 py-4">{t.ordersPage.lastOrderAt}</th>
                      <th className="px-4 py-4 text-end">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tableBills
                      .slice()
                      .sort((a, b) => Number(b.remaining_amount || 0) - Number(a.remaining_amount || 0))
                      .map((bill) => (
                        <tr key={bill.table_number} className="bg-card/30 align-top transition hover:bg-primary/5">
                          <td className="px-4 py-4"><span className="inline-flex rounded-2xl border border-border bg-background/70 px-3 py-1 text-sm font-black">{t.dashboardUi.table} {formatNumber(bill.table_number)}</span></td>
                          <td className="px-4 py-4"><div className="grid gap-1"><b className="text-base">{formatNumber(bill.orders_count)}</b><span className="text-xs font-bold text-muted">{formatNumber(bill.unpaid_orders_count)} {t.ordersPage.unpaidOrders}</span></div></td>
                          <td className="whitespace-nowrap px-4 py-4 text-base font-black text-primary">{formatMoney(bill.total_amount)}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatMoney(bill.paid_amount)}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-base font-black text-danger">{formatMoney(bill.remaining_amount)}</td>
                          <td className="px-4 py-4"><Badge tone={paymentTone(bill.payment_status)}>{paymentStatusLabel(bill.payment_status, t)}</Badge></td>
                          <td className="px-4 py-4"><span className="text-sm font-black">{paymentMethodLabel(bill.payment_method, t)}</span></td>
                          <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatTime(bill.last_order_at)}</td>
                          <td className="px-4 py-4 text-end">
                            <div className="flex min-w-[220px] flex-wrap justify-end gap-2">
                              <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => printTableBill(bill, t, restaurant)}>{t.ordersPage.printBill}</Button>
                              <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => deliverBillToCustomer(bill)}>تسليم الفاتورة</Button>
                              {isWaiter && Number(bill.remaining_amount || 0) > 0 ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => settleAndCloseCustomerTable(bill)}>تأكيد الدفع وإغلاق الطاولة</Button> : null}
                              {isWaiter && Number(bill.remaining_amount || 0) <= 0 ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => closeCustomerTable(bill.table_number)}>إغلاق الطاولة</Button> : null}
                              {!isWaiter ? <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => openBillingPayment(bill)}>{t.ordersPage.registerPayment}</Button> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}

        {showKitchenShortagesView ? (
          <Card className="overflow-hidden p-0">
            <div className="border-b border-border bg-card/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black">النواقص</h2>
                  <p className="mt-2 text-sm font-bold leading-7 text-muted">إدارة نواقص المطبخ: إضافة نقص جديد، تعديل البيانات، ووضعه قيد المعالجة أو تم الحل.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={activeKitchenShortages.length ? 'warning' : 'success'}>{formatNumber(activeKitchenShortages.length)} نشط</Badge>
                  <Button type="button" className="min-h-10 px-4 text-sm" onClick={openCreateShortage}>إضافة نقص</Button>
                </div>
              </div>
            </div>
            {kitchenShortages.length === 0 ? (
              <div className="p-5"><SmartEmpty title="لا توجد نواقص" description="عند وجود نقص في مادة أو صنف اضغط إضافة نقص ليظهر للإدارة مباشرة." icon="⚠️" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-border bg-background/80 text-xs font-black uppercase tracking-wide text-muted">
                      <th className="px-4 py-4">المادة / الصنف</th>
                      <th className="px-4 py-4">القسم</th>
                      <th className="px-4 py-4">الكمية الحالية</th>
                      <th className="px-4 py-4">الخطورة</th>
                      <th className="px-4 py-4">الحالة</th>
                      <th className="px-4 py-4">الملاحظة</th>
                      <th className="px-4 py-4">آخر تحديث</th>
                      <th className="px-4 py-4 text-end">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {kitchenShortages
                      .slice()
                      .sort((a, b) => Number(['open', 'in_progress'].includes(b.status)) - Number(['open', 'in_progress'].includes(a.status)) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                      .map((shortage) => (
                        <tr key={shortage.id} className="bg-card/30 align-top transition hover:bg-primary/5">
                          <td className="px-4 py-4"><b className="text-base font-black text-foreground">{shortage.item_name}</b><p className="mt-1 text-xs font-bold text-muted">#{formatNumber(shortage.id)}</p></td>
                          <td className="px-4 py-4 text-sm font-black">{shortage.category || '—'}</td>
                          <td className="px-4 py-4 text-sm font-black">{shortage.current_quantity ? `${formatNumber(shortage.current_quantity)} ${shortage.unit || ''}` : (shortage.unit || '—')}</td>
                          <td className="px-4 py-4"><Badge tone={shortageSeverityTone(shortage.severity)}>{shortageSeverityLabel(shortage.severity)}</Badge></td>
                          <td className="px-4 py-4"><Badge tone={shortageStatusTone(shortage.status)}>{shortageStatusLabel(shortage.status)}</Badge></td>
                          <td className="px-4 py-4"><div className="max-w-[340px] rounded-2xl bg-background/65 px-3 py-2 text-sm font-bold leading-7">{shortage.note || t.common.none}</div></td>
                          <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatDate(shortage.updated_at || shortage.created_at)} - {formatTime(shortage.updated_at || shortage.created_at)}</td>
                          <td className="px-4 py-4 text-end">
                            <div className="flex min-w-[300px] flex-wrap justify-end gap-2">
                              <Button className="min-h-9 px-3 py-1.5 text-xs" variant="ghost" onClick={() => openEditShortage(shortage)}>تعديل</Button>
                              {shortage.status === 'open' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="warning" onClick={() => changeKitchenShortage(shortage, 'in_progress')}>قيد المعالجة</Button> : null}
                              {shortage.status !== 'resolved' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="success" onClick={() => changeKitchenShortage(shortage, 'resolved')}>تم الحل</Button> : null}
                              {shortage.status !== 'ignored' && shortage.status !== 'resolved' ? <Button className="min-h-9 px-3 py-1.5 text-xs" variant="danger" onClick={() => changeKitchenShortage(shortage, 'ignored')}>تجاهل</Button> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}

        {showOrdersView ? (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-border bg-card/70 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black tracking-tight">{isReception || isWaiter ? receptionViewTitle : roleTitle(user, t)}</h2>
                <p className="mt-2 text-sm font-bold leading-7 text-muted">{isReception ? t.ordersPage.receptionTableHint : roleHint(user, t)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isKitchen ? (
                  <Badge tone={activeKitchenShortages.length ? 'warning' : 'success'}>النواقص: {formatNumber(activeKitchenShortages.length)}</Badge>
                ) : (
                  <>
                    <Badge tone={restaurant?.enable_kitchen_screen === false ? 'neutral' : 'success'}>{restaurant?.enable_kitchen_screen === false ? t.ordersPage.kitchenManual : t.ordersPage.kitchenEnabled}</Badge>
                    <Badge tone={restaurant?.enable_waiter_screen === false ? 'neutral' : 'success'}>{restaurant?.enable_waiter_screen === false ? t.ordersPage.waiterManual : t.ordersPage.waiterEnabled}</Badge>
                  </>
                )}
                <div className="rounded-2xl border border-border bg-background/60 px-4 py-2 text-sm font-black text-muted">
                  {t.ordersPage.visibleOrders}: <span className="text-foreground">{formatNumber(filteredOrders.length)}</span>
                </div>
              </div>
            </div>
            <div className={isKitchen ? 'mt-5 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end' : 'mt-5 grid gap-3 lg:grid-cols-[1fr_220px_auto] lg:items-end'}>
              <Input label={t.ordersPage.searchLabel} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.ordersPage.searchPlaceholder} />
              {!isReception && !isKitchen ? <label className="grid gap-2 text-sm font-black"><span>{t.ordersPage.status}</span><select className="input-modern" value={status} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label> : null}
              <Button variant="ghost" onClick={() => refresh(true)}>{t.common.refresh}</Button>
            </div>
          </div>

          {loading ? (
            <div className="p-5"><div className="grid gap-3">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-2xl bg-background/70" />)}</div></div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-5"><SmartEmpty title={t.ordersPage.emptyTitle} description={t.ordersPage.emptyDescription} icon="🧾" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1320px] border-collapse text-right">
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
                    {isKitchen ? <th className="px-4 py-4">{t.ordersPage.elapsed}</th> : null}
                    <th className="px-4 py-4">{t.ordersPage.status}</th>
                    {!isKitchen && !isWaiter ? <th className="px-4 py-4">{t.order.total}</th> : null}
                    <th className="px-4 py-4 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="bg-card/30 align-top transition hover:bg-primary/5">
                      <td className="px-4 py-4"><b className="text-base font-black text-primary">#{order.order_number}</b></td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatDate(order.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-black">{formatTime(order.created_at)}</td>
                      <td className="px-4 py-4"><span className="inline-flex rounded-2xl border border-border bg-background/70 px-3 py-1 text-sm font-black">{t.dashboardUi.table} {formatNumber(order.table_number)}</span></td>
                      <td className="px-4 py-4"><div className="grid gap-1"><b className="text-base">{formatNumber(getItemsCount(order))}</b><span className="text-xs font-bold text-muted">{formatNumber(getPiecesCount(order))} {t.ordersPage.pieces}</span></div></td>
                      <td className="px-4 py-4">
                        <div className="grid max-w-[520px] gap-2">
                          {(order.items ?? []).map((item) => (
                            <div key={item.id} className="rounded-2xl border border-border/70 bg-background/65 px-3 py-2 text-sm font-bold leading-6">
                              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-black text-foreground">{item.product_name_snapshot}</span><span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted">× {formatNumber(item.quantity)}</span></div>
                              {item.options?.length ? <div className="mt-2 grid gap-1 text-xs text-muted">{item.options.map((option) => <div key={option.id} className="rounded-xl bg-card/80 px-2 py-1"><span className="font-black">{option.option_group_name_snapshot}: </span><span>{option.option_name_snapshot}</span></div>)}</div> : null}
                              {item.note ? <p className="mt-2 rounded-xl bg-warning/10 px-2 py-1 text-xs font-black text-warning">{t.ordersPage.itemNote}: {item.note}</p> : null}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-4">{order.customer_note ? <div className="max-w-[260px] rounded-2xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm font-black leading-7 text-warning">{order.customer_note}</div> : <span className="text-sm font-bold text-muted">{t.common.none}</span>}</td>
                      <td className="px-4 py-4"><span className="text-sm font-black">{order.estimated_preparation_minutes ? `${formatNumber(order.estimated_preparation_minutes)} ${t.ordersPage.minutes}` : t.common.none}</span></td>
                      {isKitchen ? <td className="px-4 py-4"><Badge tone={kitchenDelayTone(order)}>{formatNumber(kitchenElapsedMinutes(order))} {t.ordersPage.minutes}</Badge><p className="mt-1 text-[11px] font-bold text-muted">{t.ordersPage.sinceSentToKitchen}</p></td> : null}
                      <td className="px-4 py-4"><StatusBadge status={order.status} /></td>
                      {!isKitchen && !isWaiter ? <td className="whitespace-nowrap px-4 py-4 text-base font-black text-primary">{formatMoney(order.total)}</td> : null}
                      <td className="px-4 py-4 text-end">{actions(order)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        ) : null}
      </div>
      {isReception ? <ReceptionAlertsPanel alerts={receptionAlerts} labels={t} onOpen={openReceptionAlert} onDismiss={(id) => setReceptionAlerts((current) => current.filter((alert) => alert.id !== id))} onDismissAll={() => setReceptionAlerts([])} /> : null}
      <PreparationModal target={prepareTarget} labels={t} onClose={() => setPrepareTarget(null)} onConfirm={confirmPreparation} />
      <ShortageModal open={shortageModalOpen} labels={t} form={shortageForm} setForm={setShortageForm} onClose={closeShortageModal} onConfirm={saveKitchenShortage} title={editingShortage ? 'تعديل نقص' : undefined} confirmLabel={editingShortage ? t.common.save : undefined} />
      <ReceptionEditModal target={receptionEditTarget} labels={t} form={receptionEditForm} setForm={setReceptionEditForm} onClose={() => setReceptionEditTarget(null)} onConfirm={saveReceptionEdit} />
      <CancelOrderModal target={cancelTarget} labels={t} reason={cancelReason} setReason={setCancelReason} onClose={() => setCancelTarget(null)} onConfirm={confirmCancelOrder} />
      <OrderHistoryModal target={historyTarget} labels={t} history={historyRows} loading={historyLoading} onClose={() => setHistoryTarget(null)} />
      <BillingPaymentModal target={billingTarget} labels={t} form={billingForm} setForm={setBillingForm} onClose={() => setBillingTarget(null)} onConfirm={saveBillingPayment} />
    </AppShell>
  );
}
