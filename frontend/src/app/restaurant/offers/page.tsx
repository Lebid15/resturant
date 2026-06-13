'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { InfoPill, PageSection } from '@/components/ui/PageBlocks';
import { SmartEmpty } from '@/components/ui/SmartEmpty';
import { useApp } from '@/components/providers/AppProviders';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { discountTypeOptions, getDiscountTypeLabel, getOfferTypeLabel, offerTypeOptions } from '@/config/dashboardCore';
import { restaurantNav } from '@/lib/nav';
import { assetUrl, formatDate, formatMoney, formatNumber } from '@/lib/format';
import { createOffer, deleteOffer, listCategories, listOffers, listProducts, updateOffer } from '@/services/restaurant';
import type { Category, Offer, Product } from '@/types/entities';

type FormState = {
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  image_url: string;
  type: Offer['type'];
  discount_type: Offer['discount_type'];
  discount_value: string;
  target_product_id: string;
  target_category_id: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  show_banner: boolean;
};

const emptyForm: FormState = {
  title_ar: '',
  title_en: '',
  description_ar: '',
  description_en: '',
  image_url: '',
  type: 'general',
  discount_type: 'percentage',
  discount_value: '',
  target_product_id: '',
  target_category_id: '',
  starts_at: '',
  ends_at: '',
  is_active: true,
  show_banner: true,
};

function toIso(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isExpired(offer: Offer) {
  return Boolean(offer.ends_at && new Date(offer.ends_at) < new Date());
}

export default function OffersPage() {
  const { locale, dictionary: t } = useApp();
  const toast = useToast();
  const confirm = useConfirm();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeOffers = offers.filter((offer) => offer.is_active && !isExpired(offer)).length;
  const bannerOffers = offers.filter((offer) => offer.show_banner && offer.is_active).length;
  const expiredOffers = useMemo(() => offers.filter(isExpired).length, [offers]);

  const offerTypeSelectOptions = offerTypeOptions.map((option) => ({ value: option.value, label: locale === 'en' ? option.en : option.ar }));
  const discountTypeSelectOptions = discountTypeOptions.map((option) => ({ value: option.value, label: locale === 'en' ? option.en : option.ar }));
  const statusOptions = [
    { value: '1', label: t.common.active },
    { value: '0', label: t.common.inactive },
  ];

  async function refresh() {
    setLoading(true);
    try {
      const [offersResult, productsResult, categoriesResult] = await Promise.all([listOffers(), listProducts(), listCategories()]);
      setOffers(offersResult);
      setProducts(productsResult);
      setCategories(categoriesResult);
    } catch {
      toast.error(t.offersPage.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  function validate() {
    if (!form.title_ar.trim()) return t.offersPage.titleRequired;
    if (!form.discount_value) return t.offersPage.discountRequired;
    if (form.type === 'product' && !form.target_product_id) return t.offersPage.targetProductRequired;
    if (form.type === 'category' && !form.target_category_id) return t.offersPage.targetCategoryRequired;
    if (form.starts_at && form.ends_at && new Date(form.ends_at) < new Date(form.starts_at)) return t.offersPage.dateRangeError;
    return '';
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const validationError = validate();
    if (validationError) return toast.error(validationError);
    const payload: Partial<Offer> = {
      title_ar: form.title_ar.trim(),
      title_en: form.title_en.trim() || null,
      description_ar: form.description_ar.trim() || null,
      description_en: form.description_en.trim() || null,
      image_url: form.image_url || null,
      type: form.type,
      discount_type: form.discount_type,
      discount_value: form.discount_value,
      target_product_id: form.type === 'product' ? Number(form.target_product_id) : null,
      target_category_id: form.type === 'category' ? Number(form.target_category_id) : null,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      is_active: form.is_active,
      show_banner: form.show_banner,
    };
    setSaving(true);
    try {
      if (editingId) await updateOffer(editingId, payload);
      else await createOffer(payload);
      setForm({ ...emptyForm });
      setEditingId(null);
      toast.success(editingId ? t.offersPage.updated : t.offersPage.created);
      await refresh();
    } catch {
      toast.error(t.offersPage.saveError);
    } finally {
      setSaving(false);
    }
  }

  function edit(offer: Offer) {
    setEditingId(offer.id);
    setForm({
      title_ar: offer.title_ar,
      title_en: offer.title_en ?? '',
      description_ar: offer.description_ar ?? '',
      description_en: offer.description_en ?? '',
      image_url: offer.image_url ?? '',
      type: offer.type,
      discount_type: offer.discount_type,
      discount_value: String(offer.discount_value ?? ''),
      target_product_id: offer.target_product_id ? String(offer.target_product_id) : '',
      target_category_id: offer.target_category_id ? String(offer.target_category_id) : '',
      starts_at: offer.starts_at ? offer.starts_at.slice(0, 16) : '',
      ends_at: offer.ends_at ? offer.ends_at.slice(0, 16) : '',
      is_active: offer.is_active,
      show_banner: offer.show_banner,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function toggleActive(offer: Offer) {
    try {
      await updateOffer(offer.id, { is_active: !offer.is_active });
      toast.success(offer.is_active ? t.offersPage.deactivated : t.offersPage.activated);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  async function remove(offer: Offer) {
    const approved = await confirm({
      title: t.offersPage.deleteTitle,
      message: t.offersPage.deleteMessage,
      confirmLabel: t.common.delete,
      cancelLabel: t.common.cancel,
      tone: 'danger',
    });
    if (!approved) return;
    try {
      await deleteOffer(offer.id);
      toast.success(t.common.deletedSuccessfully);
      await refresh();
    } catch {
      toast.error(t.common.error);
    }
  }

  return (
    <AppShell title={t.offersPage.title} navItems={restaurantNav}>
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-4">
          <InfoPill label={t.offersPage.totalOffers} value={formatNumber(offers.length)} tone="neutral" />
          <InfoPill label={t.offersPage.activeOffers} value={formatNumber(activeOffers)} tone="success" />
          <InfoPill label={t.offersPage.menuBanners} value={formatNumber(bannerOffers)} tone="primary" />
          <InfoPill label={t.offersPage.expiredOffers} value={formatNumber(expiredOffers)} tone="danger" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[440px_1fr]">
          <PageSection icon="offers" title={editingId ? t.offersPage.editTitle : t.offersPage.create} description={t.offersPage.description}>
            <form onSubmit={submit} className="grid gap-4">
              <Input label={t.offersPage.titleAr} value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} />
              <Input label={t.offersPage.titleEn} value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
              <Textarea label={t.offersPage.descriptionAr} value={form.description_ar} onChange={(e) => setForm({ ...form, description_ar: e.target.value })} />
              <Textarea label={t.offersPage.descriptionEn} value={form.description_en} onChange={(e) => setForm({ ...form, description_en: e.target.value })} />
              <ImageUploader label={t.offersPage.image} value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} height="h-48" />

              <div className="grid gap-3 sm:grid-cols-2">
                <Select label={t.offersPage.offerType} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Offer['type'] })} options={offerTypeSelectOptions} />
                <Select label={t.offersPage.discountType} value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value as Offer['discount_type'] })} options={discountTypeSelectOptions} />
                <Input label={t.offersPage.discountValue} type="number" min={0} value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} />
                <Select label={t.offersPage.status} value={form.is_active ? '1' : '0'} onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })} options={statusOptions} />
              </div>

              {form.type === 'product' ? <Select label={t.offersPage.targetProduct} value={form.target_product_id} onChange={(e) => setForm({ ...form, target_product_id: e.target.value })} options={[{ value: '', label: '—' }, ...products.map((product) => ({ value: String(product.id), label: locale === 'en' && product.name_en ? product.name_en : product.name_ar }))]} /> : null}
              {form.type === 'category' ? <Select label={t.offersPage.targetCategory} value={form.target_category_id} onChange={(e) => setForm({ ...form, target_category_id: e.target.value })} options={[{ value: '', label: '—' }, ...categories.map((category) => ({ value: String(category.id), label: locale === 'en' && category.name_en ? category.name_en : category.name_ar }))]} /> : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Input label={t.offersPage.startDate} type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                <Input label={t.offersPage.endDate} type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
              </div>

              <label className="flex items-center gap-3 rounded-2xl border border-border bg-background/50 p-3 text-sm font-black">
                <input type="checkbox" checked={form.show_banner} onChange={(e) => setForm({ ...form, show_banner: e.target.checked })} />
                {t.offersPage.showBanner}
              </label>
              <div className="flex gap-2">
                <Button disabled={saving}>{saving ? t.common.saving : editingId ? t.common.save : t.common.add}</Button>
                {editingId ? <Button type="button" variant="ghost" onClick={() => { setEditingId(null); setForm({ ...emptyForm }); }}>{t.common.cancel}</Button> : null}
              </div>
            </form>
          </PageSection>

          <div className="grid gap-5">
            <PageSection icon="external" title={t.offersPage.preview}>
              <div className="overflow-hidden rounded-[1.7rem] border border-border bg-background/60">
                {form.image_url ? <img src={assetUrl(form.image_url)} alt={form.title_ar || t.offersPage.previewAlt} className="h-64 w-full object-cover" /> : <div className="grid h-64 place-items-center text-sm font-black text-muted">{t.offersPage.uploadImage}</div>}
                <div className="p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2"><Badge tone="warning">{getOfferTypeLabel(form.type, locale)}</Badge><Badge tone="primary">{getDiscountTypeLabel(form.discount_type, locale)}</Badge>{form.show_banner ? <Badge tone="success">{t.offersPage.banner}</Badge> : null}</div>
                  <h3 className="text-2xl font-black">{form.title_ar || t.offersPage.previewTitle}</h3>
                  <p className="mt-2 text-sm font-bold text-muted">{form.description_ar || t.offersPage.previewDescription}</p>
                </div>
              </div>
            </PageSection>

            <PageSection icon="offers" title={t.offersPage.list} actions={<Button variant="ghost" onClick={refresh}>{t.common.refresh}</Button>}>
              {loading ? <p className="font-black text-muted">{t.common.loading}</p> : offers.length === 0 ? <SmartEmpty title={t.offersPage.noOffers} description={t.offersPage.noOffersDescription} icon="🏷️" /> : (
                <div className="grid gap-3">
                  {offers.map((offer) => <div key={offer.id} className="grid gap-4 rounded-3xl border border-border bg-background/50 p-3 md:grid-cols-[130px_1fr_auto] md:items-center">
                    <div className="h-24 overflow-hidden rounded-2xl bg-card/80">{offer.image_url ? <img src={assetUrl(offer.image_url)} alt={offer.title_ar} className="h-full w-full object-cover" /> : null}</div>
                    <div>
                      <div className="flex flex-wrap gap-2"><b>{locale === 'en' && offer.title_en ? offer.title_en : offer.title_ar}</b><Badge tone={offer.is_active ? 'success' : 'danger'}>{offer.is_active ? t.common.active : t.common.inactive}</Badge>{isExpired(offer) ? <Badge tone="danger">{t.offersPage.expired}</Badge> : null}</div>
                      <p className="mt-1 text-sm font-bold text-muted">{getOfferTypeLabel(offer.type, locale)} • {getDiscountTypeLabel(offer.discount_type, locale)} • {formatMoney(offer.discount_value)} • {offer.ends_at ? `${t.offersPage.ends}: ${formatDate(offer.ends_at)}` : '—'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => edit(offer)}>{t.common.edit}</Button><Button variant="ghost" onClick={() => toggleActive(offer)}>{offer.is_active ? t.common.inactive : t.common.active}</Button><Button variant="danger" onClick={() => remove(offer)}>{t.common.delete}</Button></div>
                  </div>)}
                </div>
              )}
            </PageSection>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
