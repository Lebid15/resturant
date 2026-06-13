'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { restaurantNav } from '@/lib/nav';
import { formatDateTime, formatNumber } from '@/lib/format';
import { createKitchenShortage, listKitchenShortages, updateKitchenShortage } from '@/services/restaurant';
import type { KitchenShortage } from '@/types/entities';

type ShortageForm = {
  item_name: string;
  category: string;
  unit: string;
  current_quantity: string;
  severity: string;
  note: string;
};

const initialForm: ShortageForm = {
  item_name: '',
  category: '',
  unit: '',
  current_quantity: '',
  severity: 'normal',
  note: '',
};

function severityTone(severity?: string): 'neutral' | 'warning' | 'danger' | 'primary' {
  if (severity === 'critical') return 'danger';
  if (severity === 'high') return 'warning';
  if (severity === 'normal') return 'primary';
  return 'neutral';
}

function statusTone(status?: string): 'neutral' | 'warning' | 'success' | 'primary' {
  if (status === 'resolved') return 'success';
  if (status === 'in_progress') return 'primary';
  if (status === 'open') return 'warning';
  return 'neutral';
}

export default function RestaurantInventoryPage() {
  const { locale } = useApp();
  const isEnglish = locale === 'en';
  const toast = useToast();
  const [rows, setRows] = useState<KitchenShortage[]>([]);
  const [status, setStatus] = useState('active');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<ShortageForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const labels = {
    title: isEnglish ? 'Inventory & Kitchen Shortages' : 'المخزون والنواقص',
    description: isEnglish ? 'A lightweight operations register for materials the kitchen reports as low, missing, or resolved.' : 'سجل تشغيلي مبسط للمواد التي يبلغ المطبخ أنها ناقصة أو تحتاج متابعة أو تمت معالجتها.',
    activeShortages: isEnglish ? 'Active shortages' : 'نواقص فعالة',
    critical: isEnglish ? 'Critical' : 'حرج',
    high: isEnglish ? 'High priority' : 'مهم',
    resolved: isEnglish ? 'Resolved' : 'تمت المعالجة',
    addShortage: isEnglish ? 'Add shortage' : 'تسجيل نقص مادة',
    itemName: isEnglish ? 'Material name' : 'اسم المادة',
    category: isEnglish ? 'Category' : 'التصنيف',
    unit: isEnglish ? 'Unit' : 'الوحدة',
    quantity: isEnglish ? 'Current quantity' : 'الكمية الحالية',
    severity: isEnglish ? 'Priority' : 'الأهمية',
    note: isEnglish ? 'Note' : 'ملاحظة',
    save: isEnglish ? 'Save shortage' : 'حفظ النقص',
    search: isEnglish ? 'Search material or note' : 'ابحث باسم المادة أو الملاحظة',
    filter: isEnglish ? 'Filter' : 'الفلترة',
    active: isEnglish ? 'Active' : 'الفعالة',
    all: isEnglish ? 'All' : 'الكل',
    open: isEnglish ? 'Open' : 'مفتوح',
    inProgress: isEnglish ? 'In progress' : 'قيد المعالجة',
    ignored: isEnglish ? 'Ignored' : 'تم التجاهل',
    normal: isEnglish ? 'Normal' : 'عادي',
    markInProgress: isEnglish ? 'Start follow-up' : 'قيد المعالجة',
    markResolved: isEnglish ? 'Resolve' : 'تمت المعالجة',
    ignore: isEnglish ? 'Ignore' : 'تجاهل',
    listTitle: isEnglish ? 'Shortages register' : 'سجل النواقص',
    emptyTitle: isEnglish ? 'No shortages found' : 'لا توجد نواقص مطابقة',
    emptyDescription: isEnglish ? 'Change filters or add a shortage reported by the kitchen.' : 'غيّر الفلترة أو سجّل نقصاً جديداً أبلغه المطبخ.',
    required: isEnglish ? 'Material name is required.' : 'اسم المادة مطلوب.',
    saved: isEnglish ? 'Shortage saved.' : 'تم حفظ النقص.',
    updated: isEnglish ? 'Status updated.' : 'تم تحديث الحالة.',
    error: isEnglish ? 'Operation failed.' : 'تعذرت العملية.',
  };

  async function load() {
    setLoading(true);
    try {
      const data = await listKitchenShortages(status);
      setRows(data);
    } catch {
      toast.error(labels.error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [status]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return rows;
    return rows.filter((item) => [item.item_name, item.category, item.unit, item.note, item.status, item.severity].some((value) => String(value || '').toLowerCase().includes(normalized)));
  }, [rows, query]);

  const activeCount = rows.filter((item) => ['open', 'in_progress'].includes(item.status)).length;
  const criticalCount = rows.filter((item) => ['open', 'in_progress'].includes(item.status) && item.severity === 'critical').length;
  const highCount = rows.filter((item) => ['open', 'in_progress'].includes(item.status) && item.severity === 'high').length;
  const resolvedCount = rows.filter((item) => item.status === 'resolved').length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.item_name.trim()) {
      toast.error(labels.required);
      return;
    }
    setSaving(true);
    try {
      await createKitchenShortage({
        item_name: form.item_name.trim(),
        category: form.category.trim() || null,
        unit: form.unit.trim() || null,
        current_quantity: form.current_quantity.trim() || null,
        severity: form.severity,
        note: form.note.trim() || null,
      });
      setForm(initialForm);
      toast.success(labels.saved);
      await load();
    } catch {
      toast.error(labels.error);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(id: number, nextStatus: string) {
    try {
      await updateKitchenShortage(id, { status: nextStatus });
      toast.success(labels.updated);
      await load();
    } catch {
      toast.error(labels.error);
    }
  }

  return (
    <AppShell title={labels.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <Card className="relative overflow-hidden p-0">
          <div className="pointer-events-none absolute -top-20 end-10 h-56 w-56 rounded-full bg-warning/20 blur-3xl" />
          <div className="relative flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-warning/12 text-warning ring-1 ring-warning/25"><Icon name="warning" /></span>
                <div>
                  <h1 className="text-3xl font-black lg:text-4xl">{labels.title}</h1>
                  <p className="mt-1 max-w-3xl text-sm font-bold leading-6 text-muted">{labels.description}</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <div className="rounded-2xl border border-border bg-background/55 p-3 text-center"><p className="text-xs font-black text-muted">{labels.activeShortages}</p><p className="mt-1 text-2xl font-black">{formatNumber(activeCount)}</p></div>
              <div className="rounded-2xl border border-border bg-background/55 p-3 text-center"><p className="text-xs font-black text-muted">{labels.critical}</p><p className="mt-1 text-2xl font-black text-danger">{formatNumber(criticalCount)}</p></div>
              <div className="rounded-2xl border border-border bg-background/55 p-3 text-center"><p className="text-xs font-black text-muted">{labels.high}</p><p className="mt-1 text-2xl font-black text-warning">{formatNumber(highCount)}</p></div>
              <div className="rounded-2xl border border-border bg-background/55 p-3 text-center"><p className="text-xs font-black text-muted">{labels.resolved}</p><p className="mt-1 text-2xl font-black text-success">{formatNumber(resolvedCount)}</p></div>
            </div>
          </div>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <Card>
            <h2 className="text-xl font-black">{labels.addShortage}</h2>
            <form onSubmit={submit} className="mt-4 grid gap-3">
              <Input value={form.item_name} onChange={(e) => setForm({ ...form, item_name: e.target.value })} placeholder={labels.itemName} />
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={labels.category} />
              <div className="grid grid-cols-2 gap-2">
                <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder={labels.unit} />
                <Input value={form.current_quantity} onChange={(e) => setForm({ ...form, current_quantity: e.target.value })} placeholder={labels.quantity} />
              </div>
              <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} options={[{ value: 'normal', label: labels.normal }, { value: 'high', label: labels.high }, { value: 'critical', label: labels.critical }]} />
              <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={labels.note} />
              <Button disabled={saving}>{saving ? '...' : labels.save}</Button>
            </form>
          </Card>

          <Card className="p-0">
            <div className="border-b border-border p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-xl font-black">{labels.listTitle}</h2>
                  <p className="mt-1 text-sm font-bold text-muted">{labels.description}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} />
                  <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'active', label: labels.active }, { value: 'all', label: labels.all }, { value: 'open', label: labels.open }, { value: 'in_progress', label: labels.inProgress }, { value: 'resolved', label: labels.resolved }, { value: 'ignored', label: labels.ignored }]} />
                </div>
              </div>
            </div>
            <div className="p-5">
              {loading ? (
                <p className="font-black text-muted">...</p>
              ) : filtered.length === 0 ? (
                <SmartEmpty title={labels.emptyTitle} description={labels.emptyDescription} icon="📦" />
              ) : (
                <div className="overflow-hidden rounded-[1.25rem] border border-border">
                  <div className="overflow-x-auto">
                    <table className="min-w-[900px] w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-border bg-card/80 text-xs font-black text-muted">
                          <th className="px-4 py-3 text-start">{labels.itemName}</th>
                          <th className="px-4 py-3 text-start">{labels.category}</th>
                          <th className="px-4 py-3 text-start">{labels.quantity}</th>
                          <th className="px-4 py-3 text-start">{labels.severity}</th>
                          <th className="px-4 py-3 text-start">{labels.filter}</th>
                          <th className="px-4 py-3 text-start">{labels.note}</th>
                          <th className="px-4 py-3 text-start">{labels.save}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((item) => (
                          <tr key={item.id} className="border-b border-border/70 last:border-b-0 hover:bg-primary/5">
                            <td className="px-4 py-4 font-black">{item.item_name}<p className="mt-1 text-xs font-bold text-muted" dir="ltr">{formatDateTime(item.created_at)}</p></td>
                            <td className="px-4 py-4 font-bold text-muted">{item.category || '—'}</td>
                            <td className="px-4 py-4 font-black" dir="ltr">{item.current_quantity || '—'} {item.unit || ''}</td>
                            <td className="px-4 py-4"><Badge tone={severityTone(item.severity)}>{item.severity}</Badge></td>
                            <td className="px-4 py-4"><Badge tone={statusTone(item.status)}>{item.status}</Badge></td>
                            <td className="max-w-[280px] px-4 py-4 font-bold text-muted"><p className="line-clamp-2">{item.note || '—'}</p></td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                {item.status !== 'in_progress' && <Button type="button" variant="ghost" onClick={() => changeStatus(item.id, 'in_progress')}>{labels.markInProgress}</Button>}
                                {item.status !== 'resolved' && <Button type="button" variant="success" onClick={() => changeStatus(item.id, 'resolved')}>{labels.markResolved}</Button>}
                                {item.status !== 'ignored' && <Button type="button" variant="danger" onClick={() => changeStatus(item.id, 'ignored')}>{labels.ignore}</Button>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
