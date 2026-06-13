'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from './Badge';
import { Icon, type IconName } from './Icon';
import { listOrders } from '@/services/restaurant';
import type { Order } from '@/types/entities';
import { formatMoney, formatTime, toLatinDigits } from '@/lib/format';
import { actionableOrderStatuses, getOrderStatusLabel } from '@/config/dashboardCore';
import { useApp } from '@/components/providers/AppProviders';

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'order' | 'warning';
  read: boolean;
  href?: string;
};

const READ_STORAGE_KEY = 'smart-menu-read-notifications';

function iconFor(type: NotificationItem['type']): IconName {
  if (type === 'order') return 'orders';
  return 'warning';
}

function readStoredIds() {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    const ids = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set<string>();
  }
}

function writeStoredIds(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // Ignore localStorage errors; the bell should still work visually.
  }
}

function orderNotification(order: Order, readIds: Set<string>, locale: 'ar' | 'en', messageTemplate: string): NotificationItem {
  const id = `order-${order.id}-${order.status}-${order.updated_at ?? order.created_at}`;
  const table = toLatinDigits(order.table_number);
  return {
    id,
    title: `${getOrderStatusLabel(order.status, locale, true)} #${toLatinDigits(order.order_number || order.id)}`,
    message: messageTemplate.replace('{table}', table).replace('{total}', formatMoney(order.total)),
    time: formatTime(order.created_at),
    type: 'order',
    read: readIds.has(id),
    href: '/restaurant/orders',
  };
}

export function NotificationBell() {
  const pathname = usePathname();
  const { locale, dictionary } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const canLoadRestaurantNotifications = pathname?.startsWith('/restaurant') || pathname?.startsWith('/orders');

  const unread = useMemo(() => items.filter((item) => !item.read).length, [items]);

  const loadNotifications = useCallback(async () => {
    if (!canLoadRestaurantNotifications) {
      setItems([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const orders = await listOrders();
      const readIds = readStoredIds();
      const nextItems = orders
        .filter((order) => actionableOrderStatuses.has(order.status))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 8)
        .map((order) => orderNotification(order, readIds, locale, dictionary.shell.orderNotificationMessage));

      setItems(nextItems);
    } catch {
      setItems([]);
      setError(dictionary.shell.notificationLoadError);
    } finally {
      setLoading(false);
    }
  }, [canLoadRestaurantNotifications, dictionary.shell.notificationLoadError, locale]);

  useEffect(() => {
    void loadNotifications();
    if (!canLoadRestaurantNotifications) return;
    const timer = window.setInterval(() => void loadNotifications(), 30000);
    return () => window.clearInterval(timer);
  }, [canLoadRestaurantNotifications, loadNotifications]);

  useEffect(() => {
    function onMouseDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  function markAllRead() {
    const ids = readStoredIds();
    items.forEach((item) => ids.add(item.id));
    writeStoredIds(ids);
    setItems((current) => current.map((item) => ({ ...item, read: true })));
  }

  function markOneRead(id: string) {
    const ids = readStoredIds();
    ids.add(id);
    writeStoredIds(ids);
    setItems((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative grid h-11 w-11 place-items-center rounded-2xl border border-border bg-card/70 text-primary shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/10"
        aria-label={dictionary.shell.notifications}
        aria-expanded={open}
      >
        <Icon name="bell" />
        {unread > 0 ? <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-black text-white">{toLatinDigits(unread)}</span> : null}
      </button>

      {open ? (
        <div className="absolute end-0 top-14 z-[80] w-[390px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-border bg-card shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-border p-4">
            <div>
              <p className="font-black">{dictionary.shell.notifications}</p>
              <p className="mt-1 text-xs font-bold text-muted">
                {loading ? dictionary.shell.loadingNotifications : unread ? `${toLatinDigits(unread)} ${dictionary.shell.unread}` : dictionary.shell.noNewNotifications}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void loadNotifications()} className="rounded-xl bg-background/70 px-3 py-2 text-xs font-black text-muted transition hover:text-primary">
                {dictionary.common.refresh}
              </button>
              {unread ? <button type="button" onClick={markAllRead} className="rounded-xl bg-primary/10 px-3 py-2 text-xs font-black text-primary">{dictionary.shell.markAllRead}</button> : null}
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto p-2">
            {error ? (
              <div className="rounded-3xl border border-warning/25 bg-warning/10 p-4 text-sm font-bold leading-6 text-warning">
                {error}
              </div>
            ) : null}

            {!error && !loading && items.length === 0 ? (
              <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-background/45 p-6 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Icon name="bell" />
                </div>
                <p className="mt-3 text-sm font-black">{dictionary.shell.noNotifications}</p>
                <p className="mt-1 text-xs font-bold leading-6 text-muted">{dictionary.shell.notificationsHint}</p>
              </div>
            ) : null}

            {items.map((item) => {
              const content = (
                <div className={`w-full rounded-3xl p-3 text-right transition hover:bg-background/70 ${item.read ? 'opacity-75' : 'bg-background/50'}`}>
                  <div className="flex gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                      <Icon name={iconFor(item.type)} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-black">{item.title}</p>
                        {!item.read ? <Badge tone="danger">{dictionary.shell.newBadge}</Badge> : null}
                      </div>
                      <p className="mt-1 text-sm font-bold leading-6 text-muted">{item.message}</p>
                      <p className="mt-2 text-xs font-bold text-muted" dir="ltr">{item.time}</p>
                    </div>
                  </div>
                </div>
              );

              if (item.href) {
                return (
                  <Link key={item.id} href={item.href} onClick={() => { markOneRead(item.id); setOpen(false); }}>
                    {content}
                  </Link>
                );
              }

              return (
                <button key={item.id} type="button" onClick={() => markOneRead(item.id)} className="block w-full">
                  {content}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
