'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { useApp } from '@/components/providers/AppProviders';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Input, Textarea } from '@/components/ui/Input';
import { InfoPill, PageSection, StatusMessage } from '@/components/ui/PageBlocks';
import { Select } from '@/components/ui/Select';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  getCategoryName,
  getMenuQualityScore,
  getProductDescription,
  getProductFilterLabel,
  getProductName,
  getProductQualityStats,
  productFilterOptions,
  productMatchesFilter,
  type ProductFilter,
} from '@/config/menuContentCore';
import { restaurantNav } from '@/lib/nav';
import { assetUrl, formatDate, formatMoney, formatNumber } from '@/lib/format';
import { createProduct, deleteProduct, generateProductImage, getPlatformFeatures, listCategories, listProducts, seedDefaultMenu, updateProduct } from '@/services/restaurant';
import type { Category, Product } from '@/types/entities';

const emptyForm = {
  category_id: '',
  name_ar: '',
  description_ar: '',
  image_url: '',
  price: '',
  discount_price: '',
  preparation_minutes: '',
  kitchen_station: 'main',
  sort_order: 0,
  is_available: true,
  is_active: true,
  is_featured: false,
};

type FormState = typeof emptyForm;

export default function ProductsPage() {
  const { locale, dictionary: t } = useApp();
  const confirmAction = useConfirm();
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [generatingImageId, setGeneratingImageId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState<ProductFilter>('all');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [aiImagesEnabled, setAiImagesEnabled] = useState(false);

  async function refresh() {
    const [cats, prods] = await Promise.allSettled([listCategories(), listProducts()]);
    if (cats.status === 'fulfilled') {
      setCategories(cats.value);
      setForm((current) => current.category_id || !cats.value[0] ? current : { ...current, category_id: String(cats.value[0].id) });
    }
    if (prods.status === 'fulfilled') setProducts(prods.value);
  }

  useEffect(() => {
    refresh();
    getPlatformFeatures().then((features) => setAiImagesEnabled(features.ai_image_generation_enabled)).catch(() => setAiImagesEnabled(false));
  }, []);

  const categoryById = useMemo(() => Object.fromEntries(categories.map((cat) => [cat.id, cat])), [categories]);
  const stats = useMemo(() => getProductQualityStats(products), [products]);
  const qualityScore = getMenuQualityScore(stats);

  const filtered = useMemo(() => products
    .filter((product) => {
      const categoryName = getCategoryName(categoryById[product.category_id], locale);
      const searchable = `${product.name_ar} ${product.description_ar ?? ''} ${categoryName}`.toLowerCase();
      const matchesQuery = !query.trim() || searchable.includes(query.trim().toLowerCase());
      const matchesCategory = filterCategory === 'all' || String(product.category_id) === filterCategory;
      return matchesQuery && matchesCategory && productMatchesFilter(product, filterStatus);
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id), [categoryById, filterCategory, filterStatus, locale, products, query]);

  function resetForm(categoryId = categories[0] ? String(categories[0].id) : '') {
    setForm({ ...emptyForm, category_id: categoryId });
    setEditingId(null);
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      category_id: String(product.category_id),
      name_ar: product.name_ar,
      description_ar: product.description_ar ?? '',
      image_url: product.image_url ?? '',
      price: product.price ?? '',
      discount_price: product.discount_price ?? '',
      preparation_minutes: product.preparation_minutes != null ? String(product.preparation_minutes) : '',
      kitchen_station: product.kitchen_station || 'main',
      sort_order: product.sort_order,
      is_available: product.is_available,
      is_active: product.is_active !== false,
      is_featured: product.is_featured,
    });
    setNotice('');
    setError('');
  }

  function buildPayload() {
    return {
      category_id: Number(form.category_id),
      name_ar: form.name_ar.trim(),
      description_ar: form.description_ar.trim() || null,
      image_url: form.image_url || null,
      price: form.price || '0',
      discount_price: form.discount_price || null,
      preparation_minutes: form.preparation_minutes ? Number(form.preparation_minutes) : null,
      kitchen_station: form.kitchen_station || 'main',
      sort_order: form.sort_order,
      is_available: form.is_available,
      is_active: form.is_active,
      is_featured: form.is_featured,
      sku: null,
      name_en: null,
      description_en: null,
      calories: null,
      tags: null,
      allergens: null,
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.category_id) { setError(t.productsPage.categoryRequired); toast.error(t.productsPage.categoryRequired); return; }
    if (!form.name_ar.trim()) { setError(t.productsPage.nameRequired); toast.error(t.productsPage.nameRequired); return; }
    if (!form.price || Number(form.price) < 0) { setError(t.productsPage.priceRequired); toast.error(t.productsPage.priceRequired); return; }
    if (form.discount_price && Number(form.discount_price) > Number(form.price)) { setError(t.productsPage.discountError); toast.error(t.productsPage.discountError); return; }
    setSaving(true);
    try {
      const payload = buildPayload();
      if (editingId) await updateProduct(editingId, payload);
      else await createProduct(payload);
      resetForm(form.category_id);
      const successText = editingId ? t.productsPage.updated : t.productsPage.created;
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
    if (!(await confirmAction({ title: t.common.confirmAction, message: t.productsPage.defaultConfirm, confirmLabel: t.common.confirm, cancelLabel: t.common.cancel, tone: 'warning' }))) return;
    setSeeding(true);
    try {
      const result = await seedDefaultMenu();
      const successText = `${t.productsPage.defaultReady}: ${formatNumber(result.created_categories)} ${t.productsPage.newCategories} / ${formatNumber(result.created_products)} ${t.productsPage.newProducts}`;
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

  async function toggleAvailable(product: Product) {
    await updateProduct(product.id, { is_available: !product.is_available });
    await refresh();
  }

  async function generateImage(product: Product) {
    setGeneratingImageId(product.id);
    setError('');
    setNotice('');
    try {
      await generateProductImage(product.id);
      setNotice(t.productsPage.imageGenerated);
      toast.success(t.productsPage.imageGenerated);
      await refresh();
    } catch (err: any) {
      const message = err?.message || t.productsPage.aiImageNotReady;
      setError(message);
      toast.error(message);
    } finally {
      setGeneratingImageId(null);
    }
  }

  async function remove(product: Product) {
    if (!(await confirmAction({ title: t.common.confirmAction, message: t.productsPage.deleteConfirm, confirmLabel: t.common.delete, cancelLabel: t.common.cancel, tone: 'danger' }))) return;
    await deleteProduct(product.id);
    toast.success(t.common.deletedSuccessfully);
    await refresh();
  }

  const categoryOptions = [{ value: '', label: t.productsPage.chooseCategory }, ...categories.map((cat) => ({ value: String(cat.id), label: getCategoryName(cat, locale) }))];
  const editingProduct = editingId ? products.find((product) => product.id === editingId) : null;

  return (
    <AppShell title={t.restaurant.products} navItems={restaurantNav}>
      <div className="grid gap-5">
        <PageSection
          icon="products"
          title={t.productsPage.title}
          description={t.productsPage.description}
          actions={<Button type="button" onClick={addDefaultMenu} disabled={seeding}>{seeding ? t.productsPage.seeding : t.productsPage.seedDefaults}</Button>}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <InfoPill label={t.productsPage.total} value={formatNumber(stats.total)} tone="primary" />
            <InfoPill label={t.productsPage.available} value={formatNumber(stats.available)} tone="success" />
            <InfoPill label={t.productsPage.missingImages} value={formatNumber(stats.missingImages)} tone={stats.missingImages ? 'warning' : 'success'} />
            <InfoPill label={t.productsPage.missingDescription} value={formatNumber(stats.missingDescription)} tone={stats.missingDescription ? 'warning' : 'success'} />
            <InfoPill label={t.productsPage.missingPrep} value={formatNumber(stats.missingPrep)} tone={stats.missingPrep ? 'warning' : 'success'} />
            <InfoPill label={t.productsPage.qualityScore} value={`${formatNumber(qualityScore)}%`} tone={qualityScore >= 80 ? 'success' : qualityScore >= 55 ? 'warning' : 'danger'} dir="ltr" />
          </div>
        </PageSection>

        <StatusMessage type="success" text={notice} />
        <StatusMessage type="error" text={error} />

        <div className="grid gap-5 2xl:grid-cols-[500px_1fr]">
          <PageSection icon="settings" title={editingId ? t.productsPage.editTitle : t.productsPage.addTitle} description={t.productsPage.formHint}>
            <form onSubmit={submit} className="grid gap-4">
              <Select label={t.productsPage.category} value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} options={categoryOptions} />
              <Input label={t.productsPage.nameAr} placeholder={t.productsPage.nameArPlaceholder} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} />
              <Textarea label={t.productsPage.descriptionAr} placeholder={t.productsPage.descriptionPlaceholder} value={form.description_ar} onChange={(e) => setForm({ ...form, description_ar: e.target.value })} />
              <ImageUploader label={t.productsPage.image} value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} height="h-52" hint={t.productsPage.imageHint} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label={t.productsPage.price} type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                <Input label={t.productsPage.discountPrice} type="number" min="0" value={form.discount_price} onChange={(e) => setForm({ ...form, discount_price: e.target.value })} />
                <Input label={t.productsPage.prepMinutes} type="number" min="0" value={form.preparation_minutes} onChange={(e) => setForm({ ...form, preparation_minutes: e.target.value })} />
                <Input label={t.productsPage.sortOrder} type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
                <label className="grid gap-2 text-sm font-black sm:col-span-2"><span>{t.productsPage.kitchenStation}</span><select className="input-modern" value={form.kitchen_station} onChange={(e) => setForm({ ...form, kitchen_station: e.target.value })}><option value="main">{t.productsPage.stationMain}</option><option value="hot">{t.productsPage.stationHot}</option><option value="cold">{t.productsPage.stationCold}</option><option value="drinks">{t.productsPage.stationDrinks}</option><option value="desserts">{t.productsPage.stationDesserts}</option><option value="grill">{t.productsPage.stationGrill}</option></select></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-2 text-sm font-black"><span>{t.productsPage.availability}</span><select className="input-modern" value={form.is_available ? '1' : '0'} onChange={(e) => setForm({ ...form, is_available: e.target.value === '1' })}><option value="1">{t.common.available}</option><option value="0">{t.common.unavailable}</option></select></label>
                <label className="grid gap-2 text-sm font-black"><span>{t.productsPage.visibility}</span><select className="input-modern" value={form.is_active ? '1' : '0'} onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })}><option value="1">{t.common.visible}</option><option value="0">{t.common.hidden}</option></select></label>
                <label className="grid gap-2 text-sm font-black"><span>{t.productsPage.featured}</span><select className="input-modern" value={form.is_featured ? '1' : '0'} onChange={(e) => setForm({ ...form, is_featured: e.target.value === '1' })}><option value="0">{t.common.no}</option><option value="1">{t.common.yes}</option></select></label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={saving}>{saving ? t.common.saving : editingId ? t.common.save : t.common.add}</Button>
                {aiImagesEnabled && editingProduct ? <Button type="button" variant="ghost" disabled={generatingImageId === editingProduct.id} onClick={() => generateImage(editingProduct)}>{generatingImageId === editingProduct.id ? t.productsPage.generatingImage : t.productsPage.generateImage}</Button> : null}
                {editingId ? <Button type="button" variant="ghost" onClick={() => resetForm()}>{t.common.cancel}</Button> : null}
              </div>
            </form>
          </PageSection>

          <PageSection icon="search" title={t.productsPage.listTitle} description={t.productsPage.listHint} actions={<Badge tone="primary">{formatNumber(filtered.length)} {t.restaurant.products}</Badge>}>
            <div className="mb-4 grid gap-3 xl:grid-cols-[1fr_220px_240px]">
              <Input label={t.common.search} placeholder={t.productsPage.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
              <Select label={t.productsPage.categoryFilter} value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} options={[{ value: 'all', label: t.productsPage.allCategories }, ...categories.map((cat) => ({ value: String(cat.id), label: getCategoryName(cat, locale) }))]} />
              <label className="grid gap-2 text-sm font-black">
                <span>{t.productsPage.statusFilter}</span>
                <select className="input-modern" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as ProductFilter)}>
                  {productFilterOptions.map((option) => <option key={option.value} value={option.value}>{getProductFilterLabel(option.value, locale)}</option>)}
                </select>
              </label>
            </div>

            {filtered.length === 0 ? <SmartEmpty title={t.productsPage.emptyTitle} description={t.productsPage.emptyDescription} icon="🍽️" /> : (
              <div className="grid gap-3">
                {filtered.map((product) => {
                  const category = categoryById[product.category_id];
                  const description = getProductDescription(product, locale);
                  return (
                    <article key={product.id} className="grid gap-4 rounded-3xl border border-border bg-background/50 p-3 lg:grid-cols-[150px_1fr_auto] lg:items-center">
                      <div className="h-28 overflow-hidden rounded-2xl bg-card">{product.image_url ? <img src={assetUrl(product.image_url)} alt={getProductName(product, locale)} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs font-black text-muted">{t.productsPage.noImage}</div>}</div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-black">{getProductName(product, locale)}</h3>
                          <StatusBadge status={product.is_available} type="available" />
                          {product.is_featured ? <Badge tone="warning">{t.productsPage.featuredBadge}</Badge> : null}
                          {product.is_active === false ? <Badge tone="neutral">{t.common.hidden}</Badge> : null}
                          {!product.image_url ? <Badge tone="warning">{t.productsPage.needsImage}</Badge> : null}
                        </div>
                        <p className="mt-1 text-sm font-black text-muted">{category ? getCategoryName(category, locale) : t.common.none} • {formatMoney(product.discount_price || product.price)} • {t.productsPage.kitchenStation}: {product.kitchen_station || 'main'} • {t.productsPage.sortOrder}: {formatNumber(product.sort_order)}</p>
                        {description ? <p className="mt-2 line-clamp-2 text-sm font-bold leading-6 text-muted">{description}</p> : null}
                        <p className="mt-2 text-xs font-bold text-muted">{t.productsPage.createdAt}: {formatDate(product.created_at)} • {t.productsPage.updatedAt}: {formatDate(product.updated_at)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        {aiImagesEnabled ? <Button type="button" variant="ghost" disabled={generatingImageId === product.id} onClick={() => generateImage(product)}>{generatingImageId === product.id ? t.productsPage.generatingImage : t.productsPage.generateImage}</Button> : null}
                        <Button type="button" variant="ghost" onClick={() => startEdit(product)}>{t.common.edit}</Button>
                        <Button type="button" variant="ghost" onClick={() => toggleAvailable(product)}>{product.is_available ? t.common.unavailable : t.common.available}</Button>
                        <Button type="button" variant="danger" onClick={() => remove(product)}>{t.common.delete}</Button>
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
