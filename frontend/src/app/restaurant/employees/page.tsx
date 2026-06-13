'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DataTable } from '@/components/ui/DataTable';
import { InfoPill, PageSection } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { restaurantNav } from '@/lib/nav';
import { buildRoleSelectOptions, getRoleLabel } from '@/config/dashboardCore';
import { formatDateTime, formatNumber } from '@/lib/format';
import { createEmployee, listEmployees, updateEmployee } from '@/services/restaurant';
import type { User } from '@/types/entities';

type EmployeeForm = {
  name: string;
  username: string;
  password: string;
  email: string;
  phone: string;
  role: string;
  is_active: string;
};

const initialForm: EmployeeForm = {
  name: '',
  username: '',
  password: '',
  email: '',
  phone: '',
  role: 'orders_staff',
  is_active: 'true',
};

function buildEditForm(user: User): EmployeeForm {
  return {
    name: user.name ?? '',
    username: user.username ?? '',
    password: '',
    email: user.email ?? '',
    phone: user.phone ?? '',
    role: user.role ?? 'orders_staff',
    is_active: user.is_active ? 'true' : 'false',
  };
}

function sanitizePayload(form: EmployeeForm, includePassword: boolean) {
  const payload: {
    name: string;
    username: string;
    email?: string | null;
    phone?: string | null;
    password?: string;
    role: string;
    is_active: boolean;
  } = {
    name: form.name.trim(),
    username: form.username.trim(),
    email: form.email.trim() || null,
    phone: form.phone.trim() || null,
    role: form.role,
    is_active: form.is_active === 'true',
  };

  if (includePassword && form.password.trim()) payload.password = form.password.trim();
  return payload;
}

export default function EmployeesPage() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const roleOptions = buildRoleSelectOptions(locale);
  const statusOptions = [
    { value: 'true', label: t.common.active },
    { value: 'false', label: t.common.inactive },
  ];
  const [rows, setRows] = useState<User[]>([]);
  const [form, setForm] = useState<EmployeeForm>(initialForm);
  const [editing, setEditing] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<EmployeeForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedIsOwner = editing?.role === 'restaurant_owner';
  const employeesCount = useMemo(() => rows.filter((row) => row.role !== 'restaurant_owner').length, [rows]);
  const activeCount = useMemo(() => rows.filter((row) => row.is_active && row.role !== 'restaurant_owner').length, [rows]);
  const disabledCount = useMemo(() => rows.filter((row) => !row.is_active && row.role !== 'restaurant_owner').length, [rows]);
  const ownerCount = useMemo(() => rows.filter((row) => row.role === 'restaurant_owner').length, [rows]);

  async function refresh() {
    setLoading(true);
    try {
      const data = await listEmployees();
      setRows(data);
    } catch {
      setRows([]);
      toast.error(t.employeesPage.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  function validateEmployeeForm(values: EmployeeForm, requirePassword: boolean) {
    if (!values.name.trim()) return t.employeesPage.nameRequired;
    if (!values.username.trim()) return t.employeesPage.usernameRequired;
    if (requirePassword && !values.password.trim()) return t.employeesPage.passwordRequired;
    return '';
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateEmployeeForm(form, true);
    if (validationError) return toast.error(validationError);
    setSaving(true);
    try {
      const payload = sanitizePayload(form, true);
      if (!payload.password) return toast.error(t.employeesPage.passwordRequired);
      await createEmployee({ ...payload, password: payload.password });
      setForm(initialForm);
      await refresh();
      toast.success(t.employeesPage.created);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.employeesPage.createError);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(user: User) {
    setEditing(user);
    setEditForm(buildEditForm(user));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditing(null);
    setEditForm(null);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !editForm) return;
    if (selectedIsOwner) {
      toast.warning(t.employeesPage.ownerEditBlocked);
      return;
    }

    const validationError = validateEmployeeForm(editForm, false);
    if (validationError) return toast.error(validationError);
    setSaving(true);
    try {
      const payload = sanitizePayload(editForm, Boolean(editForm.password.trim()));
      await updateEmployee(editing.id, payload);
      await refresh();
      toast.success(t.employeesPage.updated);
      setEditing(null);
      setEditForm(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.employeesPage.updateError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={t.employeesPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-4">
          <InfoPill label={t.employeesPage.totalEmployees} value={formatNumber(employeesCount)} tone="neutral" />
          <InfoPill label={t.common.active} value={formatNumber(activeCount)} tone="success" />
          <InfoPill label={t.common.inactive} value={formatNumber(disabledCount)} tone="danger" />
          <InfoPill label={t.employeesPage.owners} value={formatNumber(ownerCount)} tone="primary" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[430px_1fr]">
          <div className="grid content-start gap-5">
            <PageSection icon="employees" title={t.employeesPage.createTitle} description={t.employeesPage.createDescription}>
              <form onSubmit={submit} className="grid gap-3">
                <Input label={t.employeesPage.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                <Input label={t.employeesPage.username} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
                <Input label={t.employeesPage.password} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required hint={t.employeesPage.passwordHint} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label={t.employeesPage.phone} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  <Input label={t.employeesPage.email} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label={t.employeesPage.role} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} options={roleOptions} />
                  <Select label={t.employeesPage.status} value={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.value })} options={statusOptions} />
                </div>
                <Button disabled={saving}>{saving ? t.common.saving : t.employeesPage.addEmployee}</Button>
              </form>
            </PageSection>

            {editing && editForm ? (
              <PageSection icon="shield" title={t.employeesPage.editTitle} description={selectedIsOwner ? t.employeesPage.ownerEditBlocked : t.employeesPage.editDescription} actions={<Button type="button" variant="ghost" onClick={cancelEdit}>{t.common.cancel}</Button>}>
                {selectedIsOwner ? (
                  <div className="rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm font-black text-warning">
                    {t.employeesPage.ownerEditBlocked}
                  </div>
                ) : (
                  <form onSubmit={saveEdit} className="grid gap-3">
                    <Input label={t.employeesPage.name} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
                    <Input label={t.employeesPage.username} value={editForm.username} onChange={(e) => setEditForm({ ...editForm, username: e.target.value })} required />
                    <Input label={t.employeesPage.newPassword} type="password" value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} hint={t.employeesPage.newPasswordHint} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label={t.employeesPage.phone} value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                      <Input label={t.employeesPage.email} type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Select label={t.employeesPage.role} value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} options={roleOptions} />
                      <Select label={t.employeesPage.status} value={editForm.is_active} onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value })} options={statusOptions} />
                    </div>
                    <Button disabled={saving}>{saving ? t.common.saving : t.employeesPage.saveEdit}</Button>
                  </form>
                )}
              </PageSection>
            ) : null}
          </div>

          <PageSection icon="employees" title={t.employeesPage.listTitle} description={t.employeesPage.listDescription} actions={<Button variant="ghost" onClick={refresh}>{t.common.refresh}</Button>}>
            {loading ? (
              <p className="font-black text-muted">{t.common.loading}</p>
            ) : rows.length === 0 ? (
              <SmartEmpty title={t.employeesPage.emptyTitle} description={t.employeesPage.emptyDescription} icon="👥" />
            ) : (
              <DataTable
                data={rows}
                columns={[
                  { key: 'name', label: t.employeesPage.name, render: (row) => <span className="font-black">{row.name}</span> },
                  { key: 'username', label: t.employeesPage.username, render: (row) => row.username },
                  { key: 'phone', label: t.employeesPage.phone, render: (row) => row.phone || '—' },
                  { key: 'role', label: t.employeesPage.role, render: (row) => getRoleLabel(row.role, locale) },
                  { key: 'active', label: t.employeesPage.status, render: (row) => <Badge tone={row.is_active ? 'success' : 'danger'}>{row.is_active ? t.common.active : t.common.inactive}</Badge> },
                  { key: 'updated', label: t.employeesPage.lastUpdate, render: (row) => row.updated_at ? formatDateTime(row.updated_at) : '—' },
                  { key: 'actions', label: t.common.actions, render: (row) => <Button type="button" variant="ghost" onClick={() => startEdit(row)}>{t.common.edit}</Button> },
                ]}
              />
            )}
          </PageSection>
        </div>
      </div>
    </AppShell>
  );
}
