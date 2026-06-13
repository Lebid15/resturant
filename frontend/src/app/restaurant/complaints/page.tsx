'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { InfoPill, PageSection } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { feedbackStatusOptions, getFeedbackStatusLabel, getFeedbackStatusTone } from '@/config/dashboardCore';
import { restaurantNav } from '@/lib/nav';
import { formatDateTime, formatNumber } from '@/lib/format';
import { createComplaint, listComplaints, updateComplaint } from '@/services/restaurant';
import type { Complaint } from '@/types/entities';

type FormState = {
  table_number: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  rating: string;
  message: string;
  internal_note: string;
};

const emptyForm: FormState = { table_number: '', order_number: '', customer_name: '', customer_phone: '', rating: '', message: '', internal_note: '' };

export default function ComplaintsPage() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState<Complaint[]>([]);
  const [status, setStatus] = useState('all');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => status === 'all' ? rows : rows.filter((row) => row.status === status), [rows, status]);
  const count = (value: string) => rows.filter((row) => row.status === value).length;
  const statusOptions = feedbackStatusOptions.map((option) => ({ value: option.value, label: locale === 'en' ? option.en : option.ar }));

  async function refresh(nextStatus = status) {
    setLoading(true);
    try {
      const result = await listComplaints(nextStatus === 'all' ? undefined : nextStatus);
      setRows(result);
      setNotes(Object.fromEntries(result.map((row) => [row.id, row.internal_note ?? ''])));
    } catch {
      toast.error(t.complaintsPage.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh('all'); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.message.trim()) return toast.error(t.complaintsPage.messageRequired);
    setSaving(true);
    try {
      await createComplaint({
        table_number: form.table_number ? Number(form.table_number) : null,
        order_number: form.order_number.trim() || null,
        customer_name: form.customer_name.trim() || null,
        customer_phone: form.customer_phone.trim() || null,
        rating: form.rating ? Number(form.rating) : null,
        message: form.message.trim(),
        internal_note: form.internal_note.trim() || null,
      });
      setForm(emptyForm);
      toast.success(t.complaintsPage.created);
      await refresh();
    } catch {
      toast.error(t.complaintsPage.createError);
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(row: Complaint, nextStatus: string) {
    try {
      await updateComplaint(row.id, { status: nextStatus, internal_note: notes[row.id] ?? row.internal_note ?? '' });
      toast.success(t.complaintsPage.statusUpdated);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  async function saveNote(row: Complaint) {
    try {
      await updateComplaint(row.id, { internal_note: notes[row.id] ?? '' });
      toast.success(t.complaintsPage.noteSaved);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  return (
    <AppShell title={t.complaintsPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-4">
          <InfoPill label={t.complaintsPage.total} value={formatNumber(rows.length)} tone="neutral" />
          <InfoPill label={getFeedbackStatusLabel('new', locale)} value={formatNumber(count('new'))} tone="warning" />
          <InfoPill label={getFeedbackStatusLabel('in_review', locale)} value={formatNumber(count('in_review'))} tone="primary" />
          <InfoPill label={getFeedbackStatusLabel('resolved', locale)} value={formatNumber(count('resolved'))} tone="success" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <PageSection icon="complaints" title={t.complaintsPage.create} description={t.complaintsPage.description}>
            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label={t.order.tableNumber} type="number" min={1} value={form.table_number} onChange={(e) => setForm({ ...form, table_number: e.target.value })} />
                <Input label={t.complaintsPage.orderNumber} value={form.order_number} onChange={(e) => setForm({ ...form, order_number: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label={t.complaintsPage.customerName} value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
                <Input label={t.complaintsPage.customerPhone} value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} />
              </div>
              <Input label={t.complaintsPage.rating} type="number" min={1} max={5} value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} />
              <Textarea label={t.complaintsPage.message} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              <Textarea label={t.complaintsPage.internalNote} value={form.internal_note} onChange={(e) => setForm({ ...form, internal_note: e.target.value })} />
              <Button disabled={saving}>{saving ? t.common.saving : t.common.add}</Button>
            </form>
          </PageSection>

          <PageSection
            icon="complaints"
            title={t.complaintsPage.list}
            actions={
              <div className="flex gap-2">
                <select className="input-modern" value={status} onChange={(e) => { setStatus(e.target.value); refresh(e.target.value); }}>
                  {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <Button variant="ghost" onClick={() => refresh()}>{t.common.refresh}</Button>
              </div>
            }
          >
            {loading ? <p className="font-black text-muted">{t.common.loading}</p> : filtered.length === 0 ? <SmartEmpty title={t.complaintsPage.noComplaints} description={t.complaintsPage.emptyDescription} icon="💬" /> : (
              <div className="grid gap-3">
                {filtered.map((row) => <div key={row.id} className="rounded-3xl border border-border bg-background/50 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2"><b>{t.complaintsPage.complaint} #{formatNumber(row.id)}</b><Badge tone={getFeedbackStatusTone(row.status)}>{getFeedbackStatusLabel(row.status, locale)}</Badge>{row.rating ? <Badge tone="warning">{formatNumber(row.rating)} / 5</Badge> : null}</div>
                      <p className="mt-3 text-sm font-bold leading-7">{row.message}</p>
                      <p className="mt-2 text-xs font-bold text-muted">{t.order.tableNumber}: {row.table_number ? formatNumber(row.table_number) : '—'} • {t.complaintsPage.customer}: {row.customer_name || '—'} • {formatDateTime(row.created_at)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {row.status === 'new' ? <Button onClick={() => updateStatus(row, 'in_review')}>{getFeedbackStatusLabel('in_review', locale)}</Button> : null}
                      {row.status !== 'resolved' ? <Button variant="success" onClick={() => updateStatus(row, 'resolved')}>{getFeedbackStatusLabel('resolved', locale)}</Button> : null}
                      {row.status !== 'archived' ? <Button variant="ghost" onClick={() => updateStatus(row, 'archived')}>{getFeedbackStatusLabel('archived', locale)}</Button> : null}
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                    <Textarea label={t.complaintsPage.handlingNote} value={notes[row.id] ?? ''} onChange={(e) => setNotes((current) => ({ ...current, [row.id]: e.target.value }))} />
                    <Button variant="ghost" onClick={() => saveNote(row)}>{t.common.save}</Button>
                  </div>
                </div>)}
              </div>
            )}
          </PageSection>
        </div>
      </div>
    </AppShell>
  );
}
