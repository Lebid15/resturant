'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { InfoPill, PageSection } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { restaurantNav } from '@/lib/nav';
import { formatNumber } from '@/lib/format';
import { createTable, deactivateTable, getRestaurantProfile, listTables, regenerateTableQr, updateTable } from '@/services/restaurant';
import type { Restaurant, RestaurantTable } from '@/types/entities';

type TableForm = {
  number: string;
  zone: string;
  seats: string;
  is_reserved: boolean;
  is_active: boolean;
};

const emptyTableForm: TableForm = {
  number: '',
  zone: '',
  seats: '4',
  is_reserved: false,
  is_active: true,
};

export default function QrTablesPage() {
  const { dictionary: t } = useApp();
  const toast = useToast();
  const confirm = useConfirm();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [form, setForm] = useState<TableForm>(emptyTableForm);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const qrRef = useRef<HTMLDivElement | null>(null);

  const appUrl = restaurant?.qr_public_base_url?.replace(/\/$/, '') || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const menuUrl = restaurant ? `${appUrl}/menu/${restaurant.slug}` : '';
  const tableMenuUrl = (table: RestaurantTable) => restaurant ? `${appUrl}/menu/${restaurant.slug}?t=${table.qr_token}` : '';
  const activeTables = tables.filter((table) => table.is_active).length;
  const inactiveTables = tables.length - activeTables;
  const reservedTables = tables.filter((table) => table.is_reserved).length;
  const availableTables = tables.length - reservedTables;
  const zones = useMemo(() => new Set(tables.map((table) => table.zone).filter(Boolean)).size, [tables]);

  async function refresh() {
    setLoading(true);
    try {
      const [profile, tableRows] = await Promise.all([getRestaurantProfile(), listTables()]);
      setRestaurant(profile);
      setTables(tableRows);
    } catch {
      toast.error(t.tablesPage.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  function openCreateModal() {
    setEditingTable(null);
    setForm(emptyTableForm);
    setModalOpen(true);
  }

  function openEditModal(table: RestaurantTable) {
    setEditingTable(table);
    setForm({
      number: String(table.number),
      zone: table.zone ?? '',
      seats: String(table.seats ?? 4),
      is_reserved: Boolean(table.is_reserved),
      is_active: table.is_active,
    });
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingTable(null);
    setForm(emptyTableForm);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const number = Number(form.number);
    if (!number || number < 1) return toast.error(t.tablesPage.tableNumberRequired);
    setSaving(true);
    try {
      const payload = {
        number,
        name: null,
        zone: form.zone.trim() || null,
        seats: Number(form.seats || 4),
        is_reserved: form.is_reserved,
        is_active: form.is_active,
      };
      if (editingTable) await updateTable(editingTable.id, payload);
      else await createTable(payload);
      toast.success(editingTable ? t.tablesPage.updated : t.tablesPage.created);
      closeModal();
      await refresh();
    } catch {
      toast.error(t.tablesPage.saveError);
    } finally {
      setSaving(false);
    }
  }

  function saveQrCode() {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg || !restaurant) {
      toast.error(t.tablesPage.qrSaveError);
      return;
    }
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const data = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([data], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${restaurant.slug}-menu-qr.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(t.tablesPage.qrSaved);
  }

  async function copyUrl(value: string) {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    toast.success(t.tablesPage.linkCopied);
  }

  async function toggleTable(table: RestaurantTable) {
    const approved = table.is_active ? await confirm({
      title: t.tablesPage.deactivateTitle,
      message: t.tablesPage.deactivateMessage,
      confirmLabel: t.common.inactive,
      cancelLabel: t.common.cancel,
      tone: 'danger',
    }) : true;
    if (!approved) return;
    try {
      if (table.is_active) await deactivateTable(table.id);
      else await updateTable(table.id, { is_active: true });
      toast.success(table.is_active ? t.tablesPage.deactivated : t.tablesPage.activated);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  async function toggleReservation(table: RestaurantTable) {
    try {
      await updateTable(table.id, { is_reserved: !table.is_reserved });
      toast.success(table.is_reserved ? t.tablesPage.markedAvailable : t.tablesPage.markedReserved);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  async function regenerateQr(table: RestaurantTable) {
    const approved = await confirm({
      title: t.tablesPage.regenerateTitle,
      message: t.tablesPage.regenerateMessage,
      confirmLabel: t.tablesPage.regenerateQr,
      cancelLabel: t.common.cancel,
      tone: 'warning',
    });
    if (!approved) return;
    try {
      await regenerateTableQr(table.id);
      toast.success(t.tablesPage.qrRegenerated);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  return (
    <AppShell title={t.tablesPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <InfoPill label={t.tablesPage.configuredTables} value={formatNumber(tables.length)} tone="neutral" />
          <InfoPill label={t.tablesPage.activeTables} value={formatNumber(activeTables)} tone="success" />
          <InfoPill label={t.tablesPage.inactiveTables} value={formatNumber(inactiveTables)} tone="danger" />
          <InfoPill label={t.tablesPage.availableTables} value={formatNumber(availableTables)} tone="primary" />
          <InfoPill label={t.tablesPage.reservedTables} value={formatNumber(reservedTables)} tone="warning" />
          <InfoPill label={t.tablesPage.zonesCount} value={formatNumber(zones)} tone="primary" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <PageSection icon="qr" title={t.tablesPage.generalQr} description={t.tablesPage.description} actions={<Button variant="ghost" onClick={saveQrCode}>{t.tablesPage.saveQr}</Button>}>
            <div className="text-center">
              {menuUrl ? <div ref={qrRef} className="inline-grid rounded-[2rem] border border-border bg-white p-6 shadow-xl"><QRCodeSVG value={menuUrl} size={230} /></div> : <p className="font-black text-muted">{t.common.loading}</p>}
              <p className="mt-4 break-all rounded-2xl border border-border bg-background/60 p-3 text-sm font-black" dir="ltr">{menuUrl}</p>
              <p className="mt-3 text-sm font-bold leading-7 text-muted">{restaurant?.qr_print_note || t.tablesPage.generalQrHint}</p>
              <div className="mt-4 flex justify-center gap-2"><Button type="button" variant="ghost" onClick={() => copyUrl(menuUrl)}>{t.tablesPage.copyLink}</Button></div>
            </div>
          </PageSection>

          <PageSection icon="qr" title={t.tablesPage.tables} description={t.tablesPage.tablesDescription} actions={<div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={refresh}>{t.common.refresh}</Button><Button onClick={openCreateModal}>{t.tablesPage.addTable}</Button></div>}>
            {loading ? <p className="font-black text-muted">{t.common.loading}</p> : tables.length === 0 ? <SmartEmpty title={t.tablesPage.noTables} description={t.tablesPage.noTablesDescription} icon="▦" /> : (
              <div className="overflow-hidden rounded-[1.5rem] border border-border bg-card/60">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-right text-sm">
                    <thead className="bg-background/80 text-xs font-black text-muted">
                      <tr>
                        <th className="px-4 py-3">{t.tablesPage.tableNumber}</th>
                        <th className="px-4 py-3">{t.tablesPage.location}</th>
                        <th className="px-4 py-3">{t.tablesPage.seats}</th>
                        <th className="px-4 py-3">{t.tablesPage.reservationStatus}</th>
                        <th className="px-4 py-3">{t.tablesPage.operationalStatus}</th>
                        <th className="px-4 py-3">{t.tablesPage.tableQrLink}</th>
                        <th className="px-4 py-3">{t.common.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tables.map((table) => (
                        <tr key={table.id} className="transition hover:bg-background/50">
                          <td className="px-4 py-4 font-black">{restaurant?.qr_show_table_name === false ? formatNumber(table.number) : `${t.tablesPage.table} ${formatNumber(table.number)}`}</td>
                          <td className="px-4 py-4 font-bold text-muted">{table.zone || t.tablesPage.noLocation}</td>
                          <td className="px-4 py-4 font-black">{formatNumber(table.seats)} {t.tablesPage.seatsUnit}</td>
                          <td className="px-4 py-4"><Badge tone={table.is_reserved ? 'warning' : 'success'}>{table.is_reserved ? t.tablesPage.reserved : t.tablesPage.notReserved}</Badge></td>
                          <td className="px-4 py-4"><Badge tone={table.is_active ? 'success' : 'danger'}>{table.is_active ? t.common.active : t.common.inactive}</Badge></td>
                          <td className="px-4 py-4">
                            <div className="grid min-w-52 gap-2">
                              <div className="inline-grid w-fit rounded-2xl bg-white p-2 shadow-sm"><QRCodeSVG value={tableMenuUrl(table)} size={76} /></div>
                              <p className="max-w-72 truncate rounded-xl bg-background/70 p-2 text-xs font-black" dir="ltr">{tableMenuUrl(table)}</p>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-2">
                              <Button variant="ghost" onClick={() => openEditModal(table)}>{t.common.edit}</Button>
                              <Button variant="ghost" onClick={() => copyUrl(tableMenuUrl(table))}>{t.tablesPage.copyTableLink}</Button>
                              <Button variant="warning" onClick={() => regenerateQr(table)}>{t.tablesPage.regenerateQr}</Button>
                              <Button variant={table.is_reserved ? 'success' : 'warning'} onClick={() => toggleReservation(table)}>{table.is_reserved ? t.tablesPage.markAvailable : t.tablesPage.markReserved}</Button>
                              <Button variant={table.is_active ? 'danger' : 'success'} onClick={() => toggleTable(table)}>{table.is_active ? t.common.inactive : t.common.active}</Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </PageSection>
        </div>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl rounded-[2rem] border border-border bg-card p-5 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black">{editingTable ? t.tablesPage.editTable : t.tablesPage.addTable}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{t.tablesPage.modalDescription}</p>
              </div>
              <button type="button" onClick={closeModal} className="grid h-10 w-10 place-items-center rounded-2xl border border-border bg-background/70 text-lg font-black" aria-label={t.common.close}>×</button>
            </div>

            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label={t.tablesPage.tableNumber} type="number" min={1} value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
                <Input label={t.tablesPage.seats} type="number" min={1} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />
              </div>
              <Input label={t.tablesPage.location} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} placeholder={t.tablesPage.locationPlaceholder} />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background/60 p-4 font-black">
                  <span>{t.tablesPage.reservationStatus}</span>
                  <select className="input-modern max-w-48" value={form.is_reserved ? 'reserved' : 'available'} onChange={(e) => setForm({ ...form, is_reserved: e.target.value === 'reserved' })}>
                    <option value="available">{t.tablesPage.notReserved}</option>
                    <option value="reserved">{t.tablesPage.reserved}</option>
                  </select>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background/60 p-4 font-black">
                  <span>{t.tablesPage.operationalStatus}</span>
                  <select className="input-modern max-w-48" value={form.is_active ? 'active' : 'inactive'} onChange={(e) => setForm({ ...form, is_active: e.target.value === 'active' })}>
                    <option value="active">{t.common.active}</option>
                    <option value="inactive">{t.common.inactive}</option>
                  </select>
                </label>
              </div>

              <div className="mt-2 flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" onClick={closeModal}>{t.common.cancel}</Button>
                <Button disabled={saving}>{saving ? t.common.saving : t.tablesPage.saveTable}</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
