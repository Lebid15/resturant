'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { useApp } from '@/components/providers/AppProviders';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Input } from '@/components/ui/Input';
import { InfoPill, PageSection, StatusMessage } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  categoryFilterOptions,
  categoryMatchesFilter,
  getCategoryFilterLabel,
  getCategoryName,
  getCategoryQualityStats,
  getMenuQualityScore,
  type CategoryFilter,
} from '@/config/menuContentCore';
import { restaurantNav } from '@/lib/nav';
import { assetUrl, formatDate, formatNumber } from '@/lib/format';
import { createCategory, deleteCategory, generateCategoryImage, getPlatformFeatures, listCategories, listProducts, seedDefaultMenu, updateCategory } from '@/services/restaurant';
import type { Category, Product } from '@/types/entities';

const emptyForm = { name_ar: '', image_url: '', sort_order: 0, is_active: true };
type FormState = typeof emptyForm;

export default function CategoriesPage() {
  const { locale, dictionary: t } = useApp();
  const confirmAction = useConfirm();
  const toast = useToast();
  const [rows, setRows] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<FormState>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [generatingId, setGeneratingId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [aiImagesEnabled, setAiImagesEnabled] = useState(false);

  async function refresh() {
    const [cats, prods] = await Promise.allSettled([listCategories(), listProducts()]);
    if (cats.status === 'fulfilled') setRows(cats.value);
    if (prods.status === 'fulfilled') setProducts(prods.value);
  }

  useEffect(() => {
    refresh();
    getPlatformFeatures().then((features) => setAiImagesEnabled(features.ai_image_generation_enabled)).catch(() => setAiImagesEnabled(false));
  }, []);

  const productCountByCategory = useMemo(() => products.reduce<Record<number, number>>((acc, product) => {
    acc[product.category_id] = (acc[product.category_id] ?? 0) + 1;
    return acc;
  }, {}), [products]);

  const productsByCategory = useMemo(() => products.reduce<Record<number, Product[]>>((acc, product) => {
    acc[product.category_id] = [...(acc[product.category_id] ?? []), product];
    return acc;
  }, {}), [products]);

  const stats = useMemo(() => getCategoryQualityStats(rows, productCountByCategory), [productCountByCategory, rows]);
  const qualityScore = getMenuQualityScore(stats);

  const filteredRows = useMemo(() => rows
    .filter((row) => {
      const searchable = `${row.name_ar}`.toLowerCase();
      const matchesQuery = !query.trim() || searchable.includes(query.trim().toLowerCase());
      return matchesQuery && categoryMatchesFilter(row, filter, productCountByCategory[row.id] ?? 0);
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id), [filter, productCountByCategory, query, rows]);

  function startEdit(row: Category) {
    setEditingId(row.id);
    setForm({
      name_ar: row.name_ar,
      image_url: row.image_url ?? '',
      sort_order: row.sort_order,
      is_active: row.is_active,
    });
    setNotice('');
    setError('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.name_ar.trim()) return setError(t.categoriesPage.nameRequired);
    if (!form.image_url) return setError(t.categoriesPage.imageRequired);
    setSaving(true);
    try {
      const payload = {
        ...form,
        name_en: null,
        icon: null,
      };
      if (editingId) await updateCategory(editingId, payload);
      else await createCategory(payload);
      setForm({ ...emptyForm });
      setEditingId(null);
      const successText = editingId ? t.categoriesPage.updated : t.categoriesPage.created;
      setNotice(successText);
      toast.success(successText);
      await refresh();
    } catch (err: any) {
      const errorText = err?.message || t.common.error;
      setError(errorText);
      toast.error(errorText);
    } finally {
      setSaving(false);
    }
  }

  async function addDefaultMenu() {
    setError('');
    setNotice('');
    if (!(await confirmAction({ title: t.common.confirmAction, message: t.categoriesPage.defaultConfirm, confirmLabel: t.common.confirm, cancelLabel: t.common.cancel, tone: 'warning' }))) return;
    setSeeding(true);
    try {
      const result = await seedDefaultMenu();
      const successText = `${t.categoriesPage.defaultReady}: ${formatNumber(result.created_categories)} ${t.categoriesPage.newCategories} / ${formatNumber(result.created_products)} ${t.categoriesPage.newProducts}`;
      setNotice(successText);
      toast.success(successText);
      await refresh();
    } catch (err: any) {
      const errorText = err?.message || t.common.error;
      setError(errorText);
      toast.error(errorText);
    } finally {
      setSeeding(false);
    }
  }

  async function toggleVisibility(row: Category) {
    await updateCategory(row.id, { is_active: !row.is_active });
    await refresh();
  }

  async function generateImage(row: Category) {
    setGeneratingId(row.id);
    setError('');
    setNotice('');
    try {
      await generateCategoryImage(row.id);
      setNotice(t.categoriesPage.imageGenerated);
      toast.success(t.categoriesPage.imageGenerated);
      await refresh();
    } catch (err: any) {
      const errorText = err?.status === 503 ? t.categoriesPage.aiImageNotReady : (err?.message || t.common.error);
      setError(errorText);
      toast.error(errorText);
    } finally {
      setGeneratingId(null);
    }
  }

  async function remove(row: Category) {
    const count = productCountByCategory[row.id] ?? 0;
    if (count > 0) {
      toast.warning({ title: t.common.cannotDelete, message: `${t.categoriesPage.cannotDeleteWithItems}: ${formatNumber(count)}` });
      return;
    }
    if (!(await confirmAction({ title: t.common.confirmAction, message: t.categoriesPage.deleteConfirm, confirmLabel: t.common.delete, cancelLabel: t.common.cancel, tone: 'danger' }))) return;
    await deleteCategory(row.id);
    toast.success(t.common.deletedSuccessfully);
    await refresh();
  }

  return (
    <AppShell title={t.restaurant.categories} navItems={restaurantNav}>
      <div className="grid gap-5">
        <PageSection
          icon="categories"
          title={t.categoriesPage.title}
          description={t.categoriesPage.description}
          actions={<Button type="button" onClick={addDefaultMenu} disabled={seeding}>{seeding ? t.categoriesPage.seeding : t.categoriesPage.seedDefaults}</Button>}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <InfoPill label={t.categoriesPage.total} value={formatNumber(stats.total)} tone="primary" />
            <InfoPill label={t.categoriesPage.visible} value={formatNumber(stats.active)} tone="success" />
            <InfoPill label={t.categoriesPage.missingImages} value={formatNumber(stats.missingImages)} tone={stats.missingImages ? 'warning' : 'success'} />
            <InfoPill label={t.categoriesPage.emptyCategories} value={formatNumber(stats.empty)} tone={stats.empty ? 'danger' : 'success'} />
            <InfoPill label={t.categoriesPage.qualityScore} value={`${formatNumber(qualityScore)}%`} tone={qualityScore >= 80 ? 'success' : qualityScore >= 55 ? 'warning' : 'danger'} dir="ltr" />
          </div>
        </PageSection>

        <StatusMessage type="success" text={notice} />
        <StatusMessage type="error" text={error} />

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <PageSection icon="settings" title={editingId ? t.categoriesPage.editTitle : t.categoriesPage.addTitle} description={t.categoriesPage.formHint}>
            <form onSubmit={submit} className="grid gap-4">
              <Input label={t.categoriesPage.nameAr} placeholder={t.categoriesPage.nameArPlaceholder} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} />
              <ImageUploader label={t.categoriesPage.image} required value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} hint={t.categoriesPage.imageHint} />
              {aiImagesEnabled ? (
                <div className="rounded-3xl border border-primary/20 bg-primary/5 p-4 text-sm font-black text-muted">
                  {t.categoriesPage.aiImageHint}
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label={t.categoriesPage.sortOrder} type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
                <label className="grid gap-2 text-sm font-black">
                  <span>{t.categoriesPage.status}</span>
                  <select className="input-modern" value={form.is_active ? '1' : '0'} onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })}>
                    <option value="1">{t.common.visible}</option>
                    <option value="0">{t.common.hidden}</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={saving}>{saving ? t.common.saving : editingId ? t.common.save : t.common.add}</Button>
                {editingId ? <Button type="button" variant="ghost" onClick={() => { setEditingId(null); setForm({ ...emptyForm }); }}>{t.common.cancel}</Button> : null}
              </div>
            </form>
          </PageSection>

          <PageSection icon="search" title={t.categoriesPage.listTitle} description={t.categoriesPage.listHint} actions={<Badge tone="primary">{formatNumber(filteredRows.length)} {t.restaurant.categories}</Badge>}>
            <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_240px]">
              <Input label={t.common.search} placeholder={t.categoriesPage.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
              <label className="grid gap-2 text-sm font-black">
                <span>{t.categoriesPage.filter}</span>
                <select className="input-modern" value={filter} onChange={(e) => setFilter(e.target.value as CategoryFilter)}>
                  {categoryFilterOptions.map((option) => <option key={option.value} value={option.value}>{getCategoryFilterLabel(option.value, locale)}</option>)}
                </select>
              </label>
            </div>

            {filteredRows.length === 0 ? <SmartEmpty title={t.categoriesPage.emptyTitle} description={t.categoriesPage.emptyDescription} icon="📂" /> : (
              <div className="grid gap-3">
                {filteredRows.map((row) => {
                  const count = productCountByCategory[row.id] ?? 0;
                  const categoryProducts = productsByCategory[row.id] ?? [];
                  return (
                    <article key={row.id} className="grid gap-4 rounded-3xl border border-border bg-background/50 p-3 lg:grid-cols-[170px_1fr_auto] lg:items-center">
                      <div className="h-32 overflow-hidden rounded-2xl bg-card">
                        {row.image_url ? <img src={assetUrl(row.image_url)} alt={getCategoryName(row, locale)} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs font-black text-muted">{t.categoriesPage.noImage}</div>}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-black">{row.name_ar}</h3>
                          <StatusBadge status={row.is_active} type="active" />
                          {!row.image_url ? <Badge tone="warning">{t.categoriesPage.needsImage}</Badge> : null}
                          {count === 0 ? <Badge tone="danger">{t.categoriesPage.emptyBadge}</Badge> : null}
                        </div>
                        <p className="mt-1 text-sm font-black text-muted">{t.categoriesPage.itemsCount}: {formatNumber(count)} • {t.categoriesPage.sortOrder}: {formatNumber(row.sort_order)}</p>
                        {categoryProducts.length ? (
                          <p className="mt-2 line-clamp-2 text-xs font-bold text-muted">
                            {categoryProducts.map((item) => item.name_ar).join(t.common.listSeparator)}
                          </p>
                        ) : null}
                        <p className="mt-2 text-xs font-bold text-muted">{t.categoriesPage.createdAt}: {formatDate(row.created_at)} • {t.categoriesPage.updatedAt}: {formatDate(row.updated_at)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 lg:max-w-[260px] lg:justify-end">
                        {aiImagesEnabled ? (
                          <Button type="button" variant="warning" onClick={() => generateImage(row)} disabled={generatingId === row.id || count === 0}>
                            {generatingId === row.id ? t.categoriesPage.generatingImage : t.categoriesPage.generateImage}
                          </Button>
                        ) : null}
                        <Button type="button" variant="ghost" onClick={() => startEdit(row)}>{t.common.edit}</Button>
                        <Button type="button" variant="ghost" onClick={() => toggleVisibility(row)}>{row.is_active ? t.common.hidden : t.common.visible}</Button>
                        <Button type="button" variant="danger" onClick={() => remove(row)}>{t.common.delete}</Button>
                      </div>
                    </article>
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
