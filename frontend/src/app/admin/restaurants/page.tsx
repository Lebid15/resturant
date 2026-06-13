'use client';

import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SmartMetricCard } from '@/components/ui/SmartMetricCard';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { adminNav } from '@/lib/nav';
import { formatDate, formatNumber } from '@/lib/format';
import { activateRestaurant, createRestaurantPlatformNote, getPlatformDashboard, listRestaurantPlatformNotes, suspendRestaurant, updateRestaurantPlatformNote } from '@/services/platform';
import type { PlatformDashboard, PlatformRestaurantNote, PlatformRestaurantOverview } from '@/types/entities';

function badgeTone(value: string | boolean | null | undefined) {
  if (value === true || value === 'active' || value === 'open' || value === 'normal') return 'success' as const;
  if (value === 'trial' || value === 'warning' || value === 'high' || value === 'in_progress') return 'warning' as const;
  if (value === false || value === 'expired' || value === 'suspended' || value === 'danger' || value === 'critical') return 'danger' as const;
  return 'neutral' as const;
}

export default function Page() {
  const { dictionary: t } = useApp();
  const p = t.platformPages;
  const toast = useToast();
  const [dashboard, setDashboard] = useState<PlatformDashboard | null>(null);
  const [selected, setSelected] = useState<PlatformRestaurantOverview | null>(null);
  const [notes, setNotes] = useState<PlatformRestaurantNote[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [notePriority, setNotePriority] = useState('normal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      setDashboard(await getPlatformDashboard());
    } catch {
      toast.error(p.loadError);
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }

  async function openNotes(row: PlatformRestaurantOverview) {
    setSelected(row);
    setNoteTitle('');
    setNoteText('');
    setNotePriority('normal');
    try {
      setNotes(await listRestaurantPlatformNotes(row.restaurant_id));
    } catch {
      setNotes([]);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function toggleRestaurant(row: PlatformRestaurantOverview) {
    try {
      if (row.is_active) await suspendRestaurant(row.restaurant_id);
      else await activateRestaurant(row.restaurant_id);
      toast.success(p.saved);
      await refresh();
    } catch {
      toast.error(p.saveError);
    }
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !noteText.trim()) return;
    setSaving(true);
    try {
      await createRestaurantPlatformNote(selected.restaurant_id, { title: noteTitle || null, note: noteText, priority: notePriority });
      toast.success(p.saved);
      await openNotes(selected);
      await refresh();
    } catch {
      toast.error(p.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function resolveNote(note: PlatformRestaurantNote) {
    if (!selected) return;
    try {
      await updateRestaurantPlatformNote(selected.restaurant_id, note.id, { status: 'resolved' });
      toast.success(p.saved);
      await openNotes(selected);
      await refresh();
    } catch {
      toast.error(p.saveError);
    }
  }

  const rows = dashboard?.restaurants ?? [];
  const metrics = dashboard?.metrics;

  return (
    <AppShell title={p.restaurantsTitle} navItems={adminNav}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black">{p.restaurantsTitle}</h2>
            <p className="mt-1 text-sm font-bold text-muted">{p.restaurantOperationsHint}</p>
          </div>
          <Button type="button" variant="ghost" onClick={refresh} disabled={loading}>{t.common.refresh}</Button>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <SmartMetricCard title={p.activeRestaurants} value={loading ? '—' : formatNumber(metrics?.active_restaurants ?? 0)} icon="restaurants" tone="success" />
          <SmartMetricCard title={p.inactiveRestaurants} value={loading ? '—' : formatNumber(metrics?.inactive_restaurants ?? 0)} icon="warning" tone="warning" />
          <SmartMetricCard title={p.ordersToday} value={loading ? '—' : formatNumber(metrics?.orders_today ?? 0)} icon="orders" tone="primary" />
          <SmartMetricCard title={p.openPlatformNotes} value={loading ? '—' : formatNumber(metrics?.open_notes ?? 0)} icon="complaints" tone="neutral" />
        </div>

        <DataTable
          data={rows}
          columns={[
            { key: 'name', label: p.restaurantName, render: (row) => <div><b>{row.name}</b><p className="mt-1 text-xs text-muted" dir="ltr">/menu/{row.slug}</p></div> },
            { key: 'status', label: p.status, render: (row) => <div className="flex flex-wrap gap-2"><Badge tone={badgeTone(row.is_active)}>{row.is_active ? t.common.active : t.common.inactive}</Badge><Badge tone={badgeTone(row.is_open)}>{row.is_open ? t.common.open : t.common.closed}</Badge></div> },
            { key: 'subscription', label: p.subscription, render: (row) => <div><Badge tone={badgeTone(row.subscription_status)}>{row.subscription_status}</Badge><p className="mt-1 text-xs text-muted">{p.daysRemaining}: {row.subscription_days_remaining ?? '—'}</p></div> },
            { key: 'usage', label: p.usage, render: (row) => <span>{p.ordersToday}: {formatNumber(row.orders_today)} • {p.activeOrders}: {formatNumber(row.active_orders)}</span> },
            { key: 'resources', label: p.resources, render: (row) => <span>{p.products}: {formatNumber(row.products_count)} • {p.staff}: {formatNumber(row.staff_count)} • {p.tablesCount}: {formatNumber(row.tables_count)}</span> },
            { key: 'activity', label: p.lastActivity, render: (row) => row.last_activity_at ? formatDate(row.last_activity_at) : '—' },
            { key: 'actions', label: t.common.actions, render: (row) => <div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" onClick={() => openNotes(row)}>{p.internalNotes}</Button><Button type="button" variant={row.is_active ? 'danger' : 'success'} onClick={() => toggleRestaurant(row)}>{row.is_active ? p.suspendRestaurant : p.activateRestaurant}</Button></div> },
          ]}
        />

        {selected ? (
          <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
            <Card>
              <form onSubmit={submitNote} className="grid gap-4">
                <div>
                  <h3 className="text-2xl font-black">{p.internalNotes}</h3>
                  <p className="mt-1 text-sm font-bold text-muted">{selected.name}</p>
                </div>
                <Input label={p.noteTitle} value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} />
                <Textarea label={p.noteText} value={noteText} onChange={(event) => setNoteText(event.target.value)} required />
                <Select label={p.priority} value={notePriority} onChange={(event) => setNotePriority(event.target.value)} options={[{ value: 'normal', label: p.normal }, { value: 'high', label: p.high }, { value: 'critical', label: p.critical }]} />
                <div className="flex flex-wrap gap-2"><Button disabled={saving}>{saving ? t.common.saving : p.addNote}</Button><Button type="button" variant="ghost" onClick={() => setSelected(null)}>{t.common.close}</Button></div>
              </form>
            </Card>
            <Card>
              <div className="mb-4"><h3 className="text-2xl font-black">{p.notesList}</h3><p className="mt-1 text-sm font-bold text-muted">{p.notesListHint}</p></div>
              <div className="grid gap-3">
                {notes.map((note) => (
                  <div key={note.id} className="rounded-3xl border border-border bg-background/45 p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2"><Badge tone={badgeTone(note.priority)}>{note.priority}</Badge><Badge tone={badgeTone(note.status)}>{note.status}</Badge></div>
                      {note.status !== 'resolved' ? <Button type="button" variant="ghost" onClick={() => resolveNote(note)}>{p.resolveNote}</Button> : null}
                    </div>
                    {note.title ? <p className="font-black">{note.title}</p> : null}
                    <p className="mt-1 text-sm font-bold text-muted">{note.note}</p>
                    <p className="mt-3 text-xs font-bold text-muted">{formatDate(note.created_at)}</p>
                  </div>
                ))}
                {notes.length === 0 ? <p className="rounded-3xl border border-border bg-background/50 p-5 text-center text-sm font-black text-muted">{t.dashboardUi.noData}</p> : null}
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
