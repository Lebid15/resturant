'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { InfoPill, PageSection, StatusMessage } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { getOptionSelectionTypeLabel, optionSelectionTypeOptions } from '@/config/dashboardCore';
import { restaurantNav } from '@/lib/nav';
import { formatMoney, formatNumber } from '@/lib/format';
import {
  createOptionGroup,
  createOptionItem,
  deleteOptionGroup,
  deleteOptionItem,
  listOptionGroups,
  listProducts,
  updateOptionGroup,
  updateOptionItem,
} from '@/services/restaurant';
import type { OptionGroup, Product } from '@/types/entities';

type GroupForm = {
  product_id: string;
  name_ar: string;
  name_en: string;
  selection_type: 'single' | 'multiple';
  is_required: boolean;
  min_select: string;
  max_select: string;
};

type ItemForm = { name_ar: string; name_en: string; price_delta: string };

const emptyGroupForm: GroupForm = {
  product_id: '',
  name_ar: '',
  name_en: '',
  selection_type: 'single',
  is_required: false,
  min_select: '0',
  max_select: '1',
};

export default function OptionsPage() {
  const { locale, dictionary: t } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('all');
  const [form, setForm] = useState<GroupForm>(emptyGroupForm);
  const [itemForms, setItemForms] = useState<Record<number, ItemForm>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  const productMap = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const filteredGroups = selectedProductId === 'all' ? groups : groups.filter((group) => String(group.product_id) === selectedProductId);
  const activeGroups = groups.filter((group) => group.is_active).length;
  const itemsCount = groups.reduce((sum, group) => sum + (group.items?.length ?? 0), 0);
  const requiredGroups = groups.filter((group) => group.is_required).length;

  async function refresh(nextProductId = selectedProductId) {
    setLoading(true);
    try {
      const [productsResult, groupsResult] = await Promise.all([
        listProducts(),
        nextProductId === 'all' ? listOptionGroups() : listOptionGroups(Number(nextProductId)),
      ]);
      setProducts(productsResult);
      setGroups(groupsResult);
      if (!form.product_id && productsResult[0]) setForm((current) => ({ ...current, product_id: String(productsResult[0].id) }));
    } catch (error) {
      setMessage({ type: 'error', text: t.common.error });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh('all'); }, []);

  async function submitGroup(e: FormEvent) {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    const minSelect = Number(form.min_select || 0);
    const maxSelect = Number(form.max_select || 1);
    if (!form.product_id) return setMessage({ type: 'error', text: t.options.chooseProductFirst });
    if (!form.name_ar.trim()) return setMessage({ type: 'error', text: t.options.groupNameRequired });
    if (minSelect > maxSelect) return setMessage({ type: 'error', text: t.options.minMaxError });
    try {
      await createOptionGroup({
        product_id: Number(form.product_id),
        name_ar: form.name_ar.trim(),
        name_en: form.name_en.trim() || null,
        selection_type: form.selection_type,
        is_required: form.is_required,
        min_select: minSelect,
        max_select: maxSelect,
        is_active: true,
        items: [],
      });
      setForm((current) => ({ ...emptyGroupForm, product_id: current.product_id }));
      setMessage({ type: 'success', text: t.common.success });
      await refresh();
    } catch {
      setMessage({ type: 'error', text: t.common.error });
    }
  }

  async function toggleGroup(group: OptionGroup, field: 'is_active' | 'is_required') {
    await updateOptionGroup(group.id, { [field]: !group[field] } as Partial<OptionGroup>);
    await refresh();
  }

  async function addItem(groupId: number) {
    const item = itemForms[groupId] ?? { name_ar: '', name_en: '', price_delta: '0' };
    if (!item.name_ar.trim()) return setMessage({ type: 'error', text: t.options.optionNameRequired });
    try {
      await createOptionItem(groupId, {
        name_ar: item.name_ar.trim(),
        name_en: item.name_en.trim() || null,
        price_delta: item.price_delta || '0',
        is_active: true,
      });
      setItemForms((current) => ({ ...current, [groupId]: { name_ar: '', name_en: '', price_delta: '0' } }));
      setMessage({ type: 'success', text: t.common.success });
      await refresh();
    } catch {
      setMessage({ type: 'error', text: t.common.error });
    }
  }

  async function toggleItem(itemId: number, isActive: boolean) {
    await updateOptionItem(itemId, { is_active: !isActive });
    await refresh();
  }

  const groupProductOptions = products.map((product) => ({ value: String(product.id), label: locale === 'en' && product.name_en ? product.name_en : product.name_ar }));

  return (
    <AppShell title={t.options.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-4">
          <InfoPill label={t.options.itemsWithOptions} value={formatNumber(new Set(groups.map((group) => group.product_id)).size)} tone="primary" />
          <InfoPill label={t.options.activeGroups} value={formatNumber(activeGroups)} tone="success" />
          <InfoPill label={t.options.requiredGroups} value={formatNumber(requiredGroups)} tone="warning" />
          <InfoPill label={t.options.optionItems} value={formatNumber(itemsCount)} tone="neutral" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <PageSection icon="sparkles" title={t.options.createGroup} description={t.options.description}>
            <form onSubmit={submitGroup} className="grid gap-4">
              <label className="grid gap-2 text-sm font-black">
                <span>{t.options.chooseProduct}</span>
                <select className="input-modern" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
                  <option value="">—</option>
                  {groupProductOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <Input label={t.options.groupNameAr} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} />
              <Input label={t.options.groupNameEn} value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-black">
                  <span>{t.options.selectionType}</span>
                  <select className="input-modern" value={form.selection_type} onChange={(e) => setForm({ ...form, selection_type: e.target.value as GroupForm['selection_type'], max_select: e.target.value === 'single' ? '1' : form.max_select })}>
                    {optionSelectionTypeOptions.map((option) => <option key={option.value} value={option.value}>{locale === 'en' ? option.en : option.ar}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-black">
                  <span>{t.options.required}</span>
                  <select className="input-modern" value={form.is_required ? '1' : '0'} onChange={(e) => setForm({ ...form, is_required: e.target.value === '1' })}>
                    <option value="1">{t.common.yes}</option>
                    <option value="0">{t.common.no}</option>
                  </select>
                </label>
                <Input label={t.options.minSelect} type="number" min={0} value={form.min_select} onChange={(e) => setForm({ ...form, min_select: e.target.value })} />
                <Input label={t.options.maxSelect} type="number" min={1} value={form.max_select} onChange={(e) => setForm({ ...form, max_select: e.target.value })} />
              </div>
              <StatusMessage type={message.type} text={message.text} />
              <Button>{t.common.save}</Button>
            </form>
          </PageSection>

          <PageSection
            icon="products"
            title={t.options.groupsList}
            actions={
              <select className="input-modern min-w-56" value={selectedProductId} onChange={(e) => { setSelectedProductId(e.target.value); refresh(e.target.value); }}>
                <option value="all">{t.options.allItems}</option>
                {groupProductOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            }
          >
            {loading ? <p className="font-black text-muted">{t.common.loading}</p> : filteredGroups.length === 0 ? (
              <SmartEmpty title={t.options.noGroups} description={t.options.firstGroupHint} icon="✨" />
            ) : (
              <div className="grid gap-4">
                {filteredGroups.map((group) => {
                  const product = productMap.get(group.product_id);
                  const itemForm = itemForms[group.id] ?? { name_ar: '', name_en: '', price_delta: '0' };
                  return (
                    <div key={group.id} className="rounded-[1.5rem] border border-border bg-background/50 p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-black">{locale === 'en' && group.name_en ? group.name_en : group.name_ar}</h3>
                            <Badge tone={group.is_active ? 'success' : 'danger'}>{group.is_active ? t.common.active : t.common.inactive}</Badge>
                            {group.is_required ? <Badge tone="warning">{t.options.required}</Badge> : null}
                          </div>
                          <p className="mt-1 text-sm font-bold text-muted">{product ? (locale === 'en' && product.name_en ? product.name_en : product.name_ar) : '—'} • {getOptionSelectionTypeLabel(group.selection_type, locale)} • {formatNumber(group.min_select)} / {formatNumber(group.max_select)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="ghost" onClick={() => toggleGroup(group, 'is_required')}>{group.is_required ? t.options.makeOptional : t.options.makeRequired}</Button>
                          <Button variant="ghost" onClick={() => toggleGroup(group, 'is_active')}>{group.is_active ? t.common.inactive : t.common.active}</Button>
                          <Button variant="danger" onClick={async () => { await deleteOptionGroup(group.id); await refresh(); }}>{t.common.delete}</Button>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 md:grid-cols-2">
                        {group.items?.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/70 p-3">
                            <div>
                              <b>{locale === 'en' && item.name_en ? item.name_en : item.name_ar}</b>
                              <p className="text-xs font-bold text-muted">{formatMoney(item.price_delta)}</p>
                            </div>
                            <div className="flex gap-2">
                              <Button variant="ghost" onClick={() => toggleItem(item.id, item.is_active)}>{item.is_active ? t.common.inactive : t.common.active}</Button>
                              <Button variant="danger" onClick={async () => { await deleteOptionItem(item.id); await refresh(); }}>{t.common.delete}</Button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 grid gap-3 rounded-2xl bg-card/70 p-3 lg:grid-cols-[1fr_1fr_150px_auto] lg:items-end">
                        <Input label={t.options.itemName} value={itemForm.name_ar} onChange={(e) => setItemForms((current) => ({ ...current, [group.id]: { ...itemForm, name_ar: e.target.value } }))} />
                        <Input label={t.options.groupNameEn} value={itemForm.name_en} onChange={(e) => setItemForms((current) => ({ ...current, [group.id]: { ...itemForm, name_en: e.target.value } }))} />
                        <Input label={t.options.itemPrice} type="number" min={0} value={itemForm.price_delta} onChange={(e) => setItemForms((current) => ({ ...current, [group.id]: { ...itemForm, price_delta: e.target.value } }))} />
                        <Button onClick={() => addItem(group.id)}>{t.options.addItem}</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </PageSection>
        </div>
      </div>
    </AppShell>
  );
}
