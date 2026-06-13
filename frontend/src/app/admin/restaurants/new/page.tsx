'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layouts/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { adminNav } from '@/lib/nav';
import { createRestaurant } from '@/services/platform';

export default function Page() {
  const router = useRouter();
  const { dictionary: t } = useApp();
  const p = t.platformPages;
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', phone: '', address: '', description: '', primary_color: '#d4a853', tables_count: 25, owner_name: '', owner_username: '', owner_password: '' });
  const set = (key: string, value: string | number) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await createRestaurant(form as any);
      toast.success(p.saved);
      router.push('/admin/restaurants');
    } catch {
      toast.error(p.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={p.addRestaurant} navItems={adminNav}>
      <Card className="max-w-5xl">
        <form onSubmit={submit} className="grid gap-5">
          <div>
            <h2 className="text-2xl font-black">{p.addRestaurant}</h2>
            <p className="mt-1 text-sm font-bold text-muted">{p.ownerInfo}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label={p.restaurantName} value={form.name} onChange={(event) => set('name', event.target.value)} required />
            <Input label={p.slug} value={form.slug} onChange={(event) => set('slug', event.target.value)} required />
            <Input label={p.phone} value={form.phone} onChange={(event) => set('phone', event.target.value)} />
            <Input label={p.address} value={form.address} onChange={(event) => set('address', event.target.value)} />
            <Input label={p.primaryColor} value={form.primary_color} onChange={(event) => set('primary_color', event.target.value)} />
            <Input label={p.tablesCount} type="number" value={form.tables_count} onChange={(event) => set('tables_count', Number(event.target.value))} />
            <Input label={p.ownerName} value={form.owner_name} onChange={(event) => set('owner_name', event.target.value)} required />
            <Input label={p.ownerUsername} value={form.owner_username} onChange={(event) => set('owner_username', event.target.value)} required />
            <Input label={p.ownerPassword} type="password" value={form.owner_password} onChange={(event) => set('owner_password', event.target.value)} required />
            <div className="md:col-span-2"><Textarea label={p.description} value={form.description} onChange={(event) => set('description', event.target.value)} /></div>
          </div>
          <Button className="w-full md:w-auto" disabled={saving}>{saving ? t.common.saving : p.saveRestaurant}</Button>
        </form>
      </Card>
    </AppShell>
  );
}
