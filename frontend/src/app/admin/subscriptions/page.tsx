'use client';

import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { adminNav } from '@/lib/nav';
import { formatDate, formatNumber } from '@/lib/format';
import { createSubscription, extendSubscription, listPlans, listRestaurants, listSubscriptions, updateSubscription } from '@/services/platform';
import type { Plan, Restaurant, Subscription } from '@/types/entities';

interface SubscriptionFormState {
  id?: number;
  restaurant_id: string;
  plan_id: string;
  start_date: string;
  end_date: string;
  status: string;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function plusDaysIso(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const initialForm: SubscriptionFormState = {
  restaurant_id: '',
  plan_id: '',
  start_date: todayIso(),
  end_date: plusDaysIso(30),
  status: 'active',
};

function toForm(row: Subscription): SubscriptionFormState {
  return {
    id: row.id,
    restaurant_id: String(row.restaurant_id),
    plan_id: String(row.plan_id),
    start_date: row.start_date,
    end_date: row.end_date,
    status: row.status,
  };
}

function isActiveSubscription(row: Subscription) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDate = new Date(row.end_date);
  endDate.setHours(0, 0, 0, 0);
  return row.status === 'active' && endDate >= today;
}

export default function Page() {
  const { dictionary: t, locale } = useApp();
  const p = t.platformPages;
  const toast = useToast();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [form, setForm] = useState<SubscriptionFormState>(initialForm);
  const [saving, setSaving] = useState(false);

  const restaurantOptions = useMemo(() => restaurants.map((restaurant) => ({ value: String(restaurant.id), label: restaurant.name })), [restaurants]);
  const planOptions = useMemo(() => plans.filter((plan) => plan.is_active).map((plan) => ({ value: String(plan.id), label: locale === 'en' && plan.name_en ? plan.name_en : plan.name_ar })), [plans, locale]);
  const statusOptions = [
    { value: 'active', label: p.active },
    { value: 'trial', label: p.trial },
    { value: 'expired', label: p.expired },
    { value: 'suspended', label: p.suspended },
  ];

  function set<K extends keyof SubscriptionFormState>(key: K, value: SubscriptionFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function refresh() {
    try {
      const [restaurantRows, planRows, subscriptionRows] = await Promise.all([listRestaurants(), listPlans(), listSubscriptions()]);
      setRestaurants(restaurantRows);
      setPlans(planRows);
      setSubscriptions(subscriptionRows);
      setForm((current) => ({
        ...current,
        restaurant_id: current.restaurant_id || (restaurantRows[0] ? String(restaurantRows[0].id) : ''),
        plan_id: current.plan_id || (planRows.find((plan) => plan.is_active) ? String(planRows.find((plan) => plan.is_active)?.id) : ''),
      }));
    } catch {
      toast.error(p.loadError);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.restaurant_id || !form.plan_id) return;
    setSaving(true);
    try {
      const payload = {
        restaurant_id: Number(form.restaurant_id),
        plan_id: Number(form.plan_id),
        start_date: form.start_date,
        end_date: form.end_date,
        status: form.status,
      };
      if (form.id) await updateSubscription(form.id, payload as Partial<Subscription>);
      else await createSubscription(payload as Partial<Subscription>);
      toast.success(p.saved);
      setForm(initialForm);
      await refresh();
    } catch {
      toast.error(p.saveError);
    } finally {
      setSaving(false);
    }
  }


  async function quickExtend(row: Subscription, days: number) {
    try {
      await extendSubscription(row.id, days, 'active');
      toast.success(p.saved);
      await refresh();
    } catch {
      toast.error(p.saveError);
    }
  }

  const activeCount = subscriptions.filter(isActiveSubscription).length;
  const expiredCount = subscriptions.length - activeCount;

  return (
    <AppShell title={p.subscriptionsTitle} navItems={adminNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-3">
          <Card><p className="text-sm font-black text-muted">{p.activeSubscriptions}</p><p className="mt-3 text-4xl font-black text-success">{formatNumber(activeCount)}</p></Card>
          <Card><p className="text-sm font-black text-muted">{p.expiredSubscriptions}</p><p className="mt-3 text-4xl font-black text-danger">{formatNumber(expiredCount)}</p></Card>
          <Card><p className="text-sm font-black text-muted">{p.totalPlans}</p><p className="mt-3 text-4xl font-black text-primary">{formatNumber(plans.filter((plan) => plan.is_active).length)}</p></Card>
        </div>

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <Card>
            <form onSubmit={submit} className="grid gap-4">
              <div>
                <h2 className="text-2xl font-black">{form.id ? p.renewSubscription : p.createSubscription}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{p.subscriptionsTitle}</p>
              </div>
              <Select label={p.restaurant} value={form.restaurant_id} onChange={(event) => set('restaurant_id', event.target.value)} options={restaurantOptions} required />
              <Select label={p.plan} value={form.plan_id} onChange={(event) => set('plan_id', event.target.value)} options={planOptions} required />
              <div className="grid gap-3 md:grid-cols-2">
                <Input label={p.startDate} type="date" value={form.start_date} onChange={(event) => set('start_date', event.target.value)} />
                <Input label={p.endDate} type="date" value={form.end_date} onChange={(event) => set('end_date', event.target.value)} />
              </div>
              <Select label={p.status} value={form.status} onChange={(event) => set('status', event.target.value)} options={statusOptions} />
              <div className="flex flex-wrap gap-2">
                <Button disabled={saving}>{saving ? t.common.saving : form.id ? p.renewSubscription : p.createSubscription}</Button>
                {form.id ? <Button type="button" variant="ghost" onClick={() => setForm(initialForm)}>{t.common.cancel}</Button> : null}
              </div>
            </form>
          </Card>

          <DataTable
            data={subscriptions}
            columns={[
              { key: 'restaurant', label: p.restaurant, render: (row) => restaurants.find((restaurant) => restaurant.id === row.restaurant_id)?.name ?? `#${formatNumber(row.restaurant_id)}` },
              { key: 'plan', label: p.plan, render: (row) => {
                const plan = plans.find((item) => item.id === row.plan_id);
                return plan ? (locale === 'en' && plan.name_en ? plan.name_en : plan.name_ar) : `#${formatNumber(row.plan_id)}`;
              } },
              { key: 'start', label: p.startDate, render: (row) => formatDate(row.start_date) },
              { key: 'end', label: p.endDate, render: (row) => formatDate(row.end_date) },
              { key: 'status', label: p.status, render: (row) => <Badge tone={isActiveSubscription(row) ? 'success' : 'danger'}>{row.status}</Badge> },
              { key: 'actions', label: t.common.actions, render: (row) => <div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" onClick={() => setForm(toForm(row))}>{t.common.edit}</Button><Button type="button" variant="success" onClick={() => quickExtend(row, 30)}>{p.extend30Days}</Button><Button type="button" variant="warning" onClick={() => quickExtend(row, 365)}>{p.extendYear}</Button></div> },
            ]}
          />
        </div>
      </div>
    </AppShell>
  );
}
