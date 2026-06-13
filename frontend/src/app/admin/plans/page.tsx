'use client';

import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Input, Textarea } from '@/components/ui/Input';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { adminNav } from '@/lib/nav';
import { formatMoney, formatNumber } from '@/lib/format';
import { createPlan, disablePlan, listPlans, updatePlan } from '@/services/platform';
import type { Plan } from '@/types/entities';

interface PlanFormState {
  id?: number;
  name_ar: string;
  name_en: string;
  price: string;
  duration_days: number;
  features: string;
  max_products: number;
  max_staff: number;
  is_active: boolean;
}

const initialForm: PlanFormState = {
  name_ar: '',
  name_en: '',
  price: '0',
  duration_days: 30,
  features: '',
  max_products: 500,
  max_staff: 10,
  is_active: true,
};

function toForm(plan: Plan): PlanFormState {
  return {
    id: plan.id,
    name_ar: plan.name_ar,
    name_en: plan.name_en ?? '',
    price: String(plan.price ?? '0'),
    duration_days: plan.duration_days,
    features: plan.features ?? '',
    max_products: plan.max_products,
    max_staff: plan.max_staff,
    is_active: plan.is_active,
  };
}

export default function Page() {
  const { dictionary: t } = useApp();
  const p = t.platformPages;
  const toast = useToast();
  const [rows, setRows] = useState<Plan[]>([]);
  const [form, setForm] = useState<PlanFormState>(initialForm);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function refresh() {
    try {
      setRows(await listPlans());
    } catch {
      setRows([]);
      toast.error(p.loadError);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name_ar: form.name_ar,
        name_en: form.name_en || null,
        price: form.price,
        duration_days: form.duration_days,
        features: form.features || null,
        max_products: form.max_products,
        max_staff: form.max_staff,
        is_active: form.is_active,
      };
      if (form.id) await updatePlan(form.id, payload as Partial<Plan>);
      else await createPlan(payload as Partial<Plan>);
      toast.success(p.saved);
      setForm(initialForm);
      await refresh();
    } catch {
      toast.error(p.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function disable(row: Plan) {
    try {
      await disablePlan(row.id);
      toast.success(p.saved);
      await refresh();
    } catch {
      toast.error(p.saveError);
    }
  }

  return (
    <AppShell title={p.plansTitle} navItems={adminNav}>
      <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
        <Card>
          <form onSubmit={submit} className="grid gap-4">
            <div>
              <h2 className="text-2xl font-black">{form.id ? p.updatePlan : p.addPlan}</h2>
              <p className="mt-1 text-sm font-bold text-muted">{p.plansTitle}</p>
            </div>
            <Input label={p.planName} value={form.name_ar} onChange={(event) => set('name_ar', event.target.value)} required />
            <Input label={`${p.planName} EN`} value={form.name_en} onChange={(event) => set('name_en', event.target.value)} />
            <div className="grid gap-3 md:grid-cols-2">
              <Input label={p.price} value={form.price} onChange={(event) => set('price', event.target.value)} />
              <Input label={p.durationDays} type="number" value={form.duration_days} onChange={(event) => set('duration_days', Number(event.target.value))} />
              <Input label={p.maxProducts} type="number" value={form.max_products} onChange={(event) => set('max_products', Number(event.target.value))} />
              <Input label={p.maxStaff} type="number" value={form.max_staff} onChange={(event) => set('max_staff', Number(event.target.value))} />
            </div>
            <Textarea label={p.features} value={form.features} onChange={(event) => set('features', event.target.value)} />
            <label className="flex items-center gap-3 rounded-3xl border border-border bg-background/45 p-4 text-sm font-black">
              <input type="checkbox" checked={form.is_active} onChange={(event) => set('is_active', event.target.checked)} />
              <span>{t.common.active}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={saving}>{saving ? t.common.saving : form.id ? p.updatePlan : p.addPlan}</Button>
              {form.id ? <Button type="button" variant="ghost" onClick={() => setForm(initialForm)}>{t.common.cancel}</Button> : null}
            </div>
          </form>
        </Card>

        <DataTable
          data={rows}
          columns={[
            { key: 'name', label: p.planName, render: (row) => <b>{row.name_ar}</b> },
            { key: 'price', label: p.price, render: (row) => formatMoney(row.price) },
            { key: 'duration', label: p.durationDays, render: (row) => formatNumber(row.duration_days) },
            { key: 'limits', label: p.features, render: (row) => <span>{p.maxProducts}: {formatNumber(row.max_products)} • {p.maxStaff}: {formatNumber(row.max_staff)}</span> },
            { key: 'status', label: p.status, render: (row) => <Badge tone={row.is_active ? 'success' : 'danger'}>{row.is_active ? t.common.active : t.common.inactive}</Badge> },
            { key: 'actions', label: t.common.actions, render: (row) => <div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" onClick={() => setForm(toForm(row))}>{t.common.edit}</Button>{row.is_active ? <Button type="button" variant="danger" onClick={() => disable(row)}>{p.disablePlan}</Button> : null}</div> },
          ]}
        />
      </div>
    </AppShell>
  );
}
