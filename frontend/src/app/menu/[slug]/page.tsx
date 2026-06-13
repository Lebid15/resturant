'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useApp } from '@/components/providers/AppProviders';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { assetUrl, formatDate, formatMoney, formatNumber, formatTime } from '@/lib/format';
import { buildPublicInvoiceHtml, buildPublicOrderInvoiceHtml, printableItemUnitPrice } from '@/lib/invoiceTemplates';
import { createPublicFeedback, createPublicOrder, createPublicServiceRequest, getPublicMenu, getPublicOrderStatus, resolvePublicTable } from '@/services/public';

interface SelectedOption { group: any; item: any; }
interface CartItem { id: string; product: any; quantity: number; note?: string; options: SelectedOption[]; }
interface InvoiceData { order: any; items: CartItem[]; total: number; table: number; note: string; createdAt: string; }
interface ComplaintForm {
  table_number: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  rating: number;
  message: string;
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary';

function itemUnitPrice(product: any, options: SelectedOption[] = []) {
  return printableItemUnitPrice(product, options);
}

function cartKey(product: any, options: SelectedOption[], note = '') {
  const ids = options.map((option) => option.item.id).sort((a, b) => a - b).join(',');
  return `${product.id}:${ids}:${note.trim()}`;
}

export default function PublicMenuPage() {
  const { locale, dictionary } = useApp();
  const t = dictionary.publicMenu;
  const orderLabels = dictionary.order;
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [data, setData] = useState<any>(null);
  const [openedCategory, setOpenedCategory] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'featured' | 'discount' | 'fast'>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [table, setTable] = useState(1);
  const [tableToken, setTableToken] = useState('');
  const [tableLocked, setTableLocked] = useState(false);
  const [note, setNote] = useState('');
  const [success, setSuccess] = useState<any>(null);
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [error, setError] = useState('');
  const [customizingProduct, setCustomizingProduct] = useState<any>(null);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOption[]>([]);
  const [itemNote, setItemNote] = useState('');

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusOrderNumber, setStatusOrderNumber] = useState('');
  const [statusOrder, setStatusOrder] = useState<any>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [complaintForm, setComplaintForm] = useState<ComplaintForm>({
    table_number: 1,
    order_number: '',
    customer_name: '',
    customer_phone: '',
    rating: 5,
    message: '',
  });
  const [complaintLoading, setComplaintLoading] = useState(false);
  const [complaintError, setComplaintError] = useState('');
  const [complaintSuccess, setComplaintSuccess] = useState('');
  const [serviceRequestLoading, setServiceRequestLoading] = useState('');
  const [serviceRequestSuccess, setServiceRequestSuccess] = useState('');
  const [serviceRequestError, setServiceRequestError] = useState('');

  const menuTopRef = useRef<HTMLDivElement | null>(null);
  const separator = dictionary.common.listSeparator;
  const restaurant = data?.restaurant;
  const categories = data?.categories ?? [];
  const offers = data?.offers ?? [];
  const orderMode = restaurant?.public_order_mode ?? (restaurant?.allow_public_orders === false ? 'menu_only' : restaurant?.require_staff_acceptance ? 'reception_approval' : 'direct_to_kitchen');
  const orderingEnabled = Boolean(restaurant?.is_open && restaurant?.allow_public_orders !== false && orderMode !== 'menu_only');
  const modeLabel = orderMode === 'menu_only' ? t.orderModeMenuOnly : orderMode === 'direct_to_kitchen' ? t.orderModeDirectToKitchen : t.orderModeReceptionApproval;
  const modeHint = orderMode === 'menu_only' ? t.orderModeMenuOnlyHint : orderMode === 'direct_to_kitchen' ? t.orderModeDirectToKitchenHint : t.orderModeReceptionApprovalHint;
  const serviceActions = [
    { code: 'waiter', label: t.serviceWaiter, priority: 'high' },
    { code: 'water', label: t.serviceWater, priority: 'normal' },
    { code: 'napkins', label: t.serviceNapkins, priority: 'normal' },
    { code: 'cleaning', label: t.serviceCleaning, priority: 'high' },
    { code: 'bill', label: t.serviceBill, priority: 'high' },
  ];
  const activeCategory = useMemo(() => categories.find((cat: any) => cat.id === openedCategory) ?? null, [categories, openedCategory]);
  const flatProducts = useMemo(() => categories.flatMap((cat: any) => (cat.products ?? []).map((product: any) => ({ ...product, category_name_ar: cat.name_ar, category_name_en: cat.name_en, category_id: cat.id }))), [categories]);
  const total = useMemo(() => cart.reduce((sum, item) => sum + itemUnitPrice(item.product, item.options) * item.quantity, 0), [cart]);
  const itemsCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const nameOf = (entity: any) => locale === 'en'
    ? (entity?.name_en || entity?.name_ar || entity?.title_en || entity?.title_ar)
    : (entity?.name_ar || entity?.title_ar || entity?.name_en || entity?.title_en);
  const descriptionOf = (entity: any) => locale === 'en'
    ? (entity?.description_en || entity?.description_ar)
    : (entity?.description_ar || entity?.description_en);


  function productMatches(product: any) {
    const query = searchTerm.trim().toLowerCase();
    const haystack = [
      product.name_ar,
      product.name_en,
      product.description_ar,
      product.description_en,
      product.tags,
      product.allergens,
      product.category_name_ar,
      product.category_name_en,
    ].filter(Boolean).join(' ').toLowerCase();
    const matchesSearch = !query || haystack.includes(query);
    const matchesFilter = quickFilter === 'all'
      || (quickFilter === 'featured' && product.is_featured)
      || (quickFilter === 'discount' && product.discount_price)
      || (quickFilter === 'fast' && Number(product.preparation_minutes || 0) > 0 && Number(product.preparation_minutes || 0) <= 10);
    return matchesSearch && matchesFilter;
  }

  const filteredProducts = flatProducts.filter(productMatches);
  const activeProducts = activeCategory ? (activeCategory.products ?? []).map((product: any) => ({ ...product, category_name_ar: activeCategory.name_ar, category_name_en: activeCategory.name_en, category_id: activeCategory.id })).filter(productMatches) : [];

  function filterButtonClass(value: typeof quickFilter) {
    return `rounded-full border px-4 py-2 text-xs font-black transition ${quickFilter === value ? 'border-primary bg-primary text-white shadow-sm' : 'border-border bg-card/70 text-muted hover:text-foreground'}`;
  }

  function productMeta(product: any) {
    const meta: string[] = [];
    if (product.preparation_minutes) meta.push(t.prepTime.replace('{minutes}', formatNumber(product.preparation_minutes)));
    if (product.calories) meta.push(t.calories.replace('{calories}', formatNumber(product.calories)));
    if (product.allergens) meta.push(t.allergens.replace('{allergens}', product.allergens));
    return meta;
  }

  useEffect(() => {
    if (typeof window === 'undefined' || !slug) return;
    const searchParams = new URLSearchParams(window.location.search);
    const tokenParam = searchParams.get('t') || searchParams.get('table_token');
    if (tokenParam) {
      resolvePublicTable(slug, tokenParam)
        .then((result) => {
          const tableNumber = Number(result.table_number || 1);
          setTableToken(tokenParam);
          setTableLocked(true);
          setTable(tableNumber);
          setComplaintForm((current) => ({ ...current, table_number: tableNumber }));
        })
        .catch(() => {
          setTableToken('');
          setTableLocked(false);
          setError(t.unavailable);
        });
      return;
    }

    const tableParam = Number(searchParams.get('table'));
    if (tableParam > 0) {
      setTable(tableParam);
      setComplaintForm((current) => ({ ...current, table_number: tableParam }));
    }
  }, [slug, t.unavailable]);

  useEffect(() => {
    if (!slug) return;
    getPublicMenu(slug)
      .then((result) => {
        setData(result);
        setOpenedCategory(null);
      })
      .catch(() => setError(t.unavailable));
  }, [slug, t.unavailable]);

  useEffect(() => {
    if (!statusModalOpen || !statusOrderNumber.trim()) return undefined;
    const timer = window.setInterval(() => loadOrderStatus(statusOrderNumber, false), 30000);
    return () => window.clearInterval(timer);
  }, [statusModalOpen, statusOrderNumber, slug]);

  function openCategory(categoryId: number) {
    setOpenedCategory(categoryId);
    setSuccess(null);
    window.setTimeout(() => menuTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  function addToCart(product: any, options: SelectedOption[] = [], noteValue = '') {
    setSuccess(null);
    setInvoice(null);
    const id = cartKey(product, options, noteValue);
    setCart((current) => {
      const exists = current.find((item) => item.id === id);
      if (exists) return current.map((item) => item.id === id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { id, product, quantity: 1, options, note: noteValue }];
    });
  }

  function startAdd(product: any) {
    const groups = product.option_groups ?? [];
    if (!groups.length) return addToCart(product, [], '');
    setCustomizingProduct(product);
    setSelectedOptions([]);
    setItemNote('');
  }

  function addSameItem(itemId: string) {
    setCart((current) => current.map((item) => item.id === itemId ? { ...item, quantity: item.quantity + 1 } : item));
  }

  function remove(itemId: string) {
    setCart((current) => current.flatMap((item) => item.id !== itemId ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []));
  }

  function clearCart() {
    setCart([]);
    setNote('');
  }

  function groupSelectedCount(group: any) {
    return selectedOptions.filter((selected) => selected.group.id === group.id).length;
  }

  function toggleOption(group: any, item: any) {
    setError('');
    setSelectedOptions((current) => {
      const exists = current.some((selected) => selected.item.id === item.id);
      if (exists) return current.filter((selected) => selected.item.id !== item.id);
      if (group.selection_type === 'single') return [...current.filter((selected) => selected.group.id !== group.id), { group, item }];
      const count = current.filter((selected) => selected.group.id === group.id).length;
      if (count >= group.max_select) return current;
      return [...current, { group, item }];
    });
  }

  function validateProductOptions(product: any) {
    for (const group of product.option_groups ?? []) {
      const count = groupSelectedCount(group);
      const minSelect = group.is_required ? Number(group.min_select || 0) : 0;
      if (count < minSelect) return t.chooseAtLeast.replace('{count}', formatNumber(minSelect)).replace('{name}', nameOf(group));
      if (count > Number(group.max_select || 1)) return t.exceededMax.replace('{name}', nameOf(group));
    }
    return '';
  }

  function confirmCustomProduct() {
    if (!customizingProduct) return;
    const validation = validateProductOptions(customizingProduct);
    if (validation) return setError(validation);
    addToCart(customizingProduct, selectedOptions, itemNote);
    setCustomizingProduct(null);
    setSelectedOptions([]);
    setItemNote('');
  }

  async function submit() {
    if (!cart.length || !restaurant || !orderingEnabled) return;
    setError('');
    const invoiceItems = cart.map((item) => ({ ...item, options: [...item.options] }));
    const invoiceNote = note;
    const invoiceTable = table;
    const invoiceTotal = total;
    const invoiceCreatedAt = new Date().toISOString();
    try {
      const order = await createPublicOrder({
        restaurant_slug: slug,
        table_number: table,
        table_token: tableToken || undefined,
        customer_note: note,
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          note: item.note,
          options: item.options.map((selected) => ({ option_item_id: selected.item.id })),
        })),
      });
      setSuccess(order);
      setInvoice({ order, items: invoiceItems, total: invoiceTotal, table: invoiceTable, note: invoiceNote, createdAt: order.created_at || invoiceCreatedAt });
      setStatusOrderNumber(order.order_number);
      setStatusOrder(order);
      setComplaintForm((current) => ({ ...current, table_number: invoiceTable, order_number: order.order_number }));
      clearCart();
    } catch (err: any) {
      setError(err?.message || t.submitError);
    }
  }

  function printInvoice() {
    if (!invoice || !restaurant) return;
    const html = buildPublicInvoiceHtml({ invoice, restaurant, dictionary, locale });
    const popup = window.open('', '_blank', 'width=900,height=1000');
    if (!popup) return;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
  }

  function printOrderInvoice(order: any) {
    if (!restaurant) return;
    const html = buildPublicOrderInvoiceHtml({ order, restaurant, dictionary, locale });
    const popup = window.open('', '_blank', 'width=900,height=1000');
    if (!popup) return;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
  }

  function openStatusModal(orderNumber = statusOrderNumber) {
    setStatusModalOpen(true);
    if (orderNumber.trim()) loadOrderStatus(orderNumber, true);
  }

  async function loadOrderStatus(orderNumber = statusOrderNumber, showLoader = true) {
    const normalized = orderNumber.trim().replace(/^#/, '').toUpperCase();
    if (!slug || !normalized) {
      setStatusError(t.orderNumberRequired);
      return;
    }
    setStatusOrderNumber(normalized);
    if (showLoader) setStatusLoading(true);
    setStatusError('');
    try {
      const order = await getPublicOrderStatus(slug, normalized);
      setStatusOrder(order);
      setComplaintForm((current) => ({ ...current, table_number: order.table_number, order_number: order.order_number }));
    } catch (err: any) {
      setStatusOrder(null);
      setStatusError(err?.message || t.statusLoadError);
    } finally {
      setStatusLoading(false);
    }
  }

  async function copyOrderNumber(orderNumber: string) {
    if (!orderNumber || typeof navigator === 'undefined') return;
    await navigator.clipboard?.writeText(orderNumber);
  }

  function openComplaintModal() {
    setComplaintForm((current) => ({ ...current, table_number: table }));
    setComplaintSuccess('');
    setComplaintError('');
    setComplaintModalOpen(true);
  }


  async function sendServiceRequest(serviceCode: string, priority = 'normal') {
    if (!restaurant || !slug) return;
    setServiceRequestLoading(serviceCode);
    setServiceRequestSuccess('');
    setServiceRequestError('');
    const action = serviceActions.find((item) => item.code === serviceCode);
    try {
      await createPublicServiceRequest({
        restaurant_slug: slug,
        table_number: table,
        table_token: tableToken || undefined,
        service_code: serviceCode,
        priority,
        message: action?.label,
      });
      setServiceRequestSuccess(t.serviceRequestSent.replace('{service}', action?.label || t.tableServiceTitle));
    } catch (err: any) {
      setServiceRequestError(err?.message || t.serviceRequestError);
    } finally {
      setServiceRequestLoading('');
    }
  }

  async function submitComplaint() {
    if (!slug) return;
    if (!complaintForm.message.trim()) {
      setComplaintError(t.complaintMessageRequired);
      return;
    }
    setComplaintLoading(true);
    setComplaintError('');
    setComplaintSuccess('');
    try {
      await createPublicFeedback({
        restaurant_slug: slug,
        table_number: Number(complaintForm.table_number) || undefined,
        order_number: complaintForm.order_number.trim() || undefined,
        customer_name: complaintForm.customer_name.trim() || undefined,
        customer_phone: complaintForm.customer_phone.trim() || undefined,
        rating: Number(complaintForm.rating) || undefined,
        message: complaintForm.message.trim(),
      });
      setComplaintSuccess(t.complaintSent);
      setComplaintForm((current) => ({ ...current, order_number: '', customer_name: '', customer_phone: '', rating: 5, message: '' }));
    } catch (err: any) {
      setComplaintError(err?.message || t.complaintError);
    } finally {
      setComplaintLoading(false);
    }
  }

  function statusLabel(status: string) {
    return ((orderLabels as unknown as Record<string, string>)[status] ?? status) as string;
  }

  function statusTone(status: string): BadgeTone {
    if (status === 'new') return 'primary';
    if (status === 'preparing') return 'warning';
    if (status === 'ready') return 'success';
    if (status === 'cancelled') return 'danger';
    return 'neutral';
  }

  function orderPieces(order: any) {
    return (order.items ?? []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);
  }

  function remainingText(order: any) {
    if (order.status === 'new') return t.statusWaitingKitchen;
    if (order.status === 'ready') return t.statusReadyNow;
    if (order.status === 'delivered') return t.statusDelivered;
    if (order.status === 'cancelled') return t.statusCancelled;
    const minutes = Number(order.estimated_preparation_minutes || 0);
    const start = order.sent_to_kitchen_at || order.updated_at || order.created_at;
    if (order.status === 'preparing' && minutes > 0 && start) {
      const end = new Date(start).getTime() + minutes * 60_000;
      const remaining = Math.ceil((end - Date.now()) / 60_000);
      if (remaining > 0) return t.remainingMinutes.replace('{minutes}', formatNumber(remaining));
      return t.almostReady;
    }
    return t.statusInProgress;
  }

  function renderOrderItems(order: any) {
    return (order.items ?? []).map((item: any) => (
      <div key={item.id} className="rounded-2xl border border-border bg-card/80 p-3">
        <div className="flex items-start justify-between gap-3">
          <b className="leading-7">{item.product_name_snapshot}</b>
          <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary">× {formatNumber(item.quantity)}</span>
        </div>
        {item.options?.length ? (
          <div className="mt-2 grid gap-1 text-xs font-bold text-muted">
            {item.options.map((option: any) => (
              <span key={option.id}>{option.option_group_name_snapshot}: {option.option_name_snapshot}</span>
            ))}
          </div>
        ) : null}
        {item.note ? <div className="mt-2 rounded-xl bg-warning/10 p-2 text-xs font-black text-warning">{item.note}</div> : null}
      </div>
    ));
  }

  if (error && !data) {
    return <main className="grid min-h-screen place-items-center p-4"><Card><p className="font-black text-danger">{error}</p></Card></main>;
  }

  if (!data) {
    return <main className="grid min-h-screen place-items-center bg-background p-4 text-foreground"><Card><p className="font-black text-muted">{t.loading}</p></Card></main>;
  }

  return (
    <main className="min-h-screen bg-background text-foreground" style={{ ['--color-primary' as any]: restaurant.primary_color }}>
      <section className="relative min-h-[320px] overflow-hidden border-b border-border bg-card md:min-h-[420px]">
        <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/28 to-black/5" />
        {restaurant.cover_image_url ? (
          <img src={assetUrl(restaurant.cover_image_url)} alt={restaurant.name} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-primary/10 to-black/10" />
        )}
        <div className="relative flex min-h-[320px] w-full flex-col justify-end px-4 py-7 md:min-h-[420px] md:px-10 md:py-10">
          <div className="flex items-end gap-4 md:gap-5">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[1.8rem] border border-white/20 bg-white/95 text-4xl shadow-2xl md:h-24 md:w-24">
              {restaurant.logo_url ? <img src={assetUrl(restaurant.logo_url)} alt={restaurant.name} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : '🍽️'}
            </div>
            <div className="max-w-4xl text-white">
              <h1 className="text-3xl font-black md:text-5xl">{restaurant.name}</h1>
            </div>
          </div>
        </div>
      </section>

      <section className="sticky top-0 z-40 border-b border-border bg-background shadow-sm">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 md:px-6">
          <div className="rounded-[1.4rem] border border-border bg-card p-2 shadow-sm"><div className="flex gap-2 overflow-x-auto pb-1">
            {serviceActions.map((action) => (
              <Button
                key={action.code}
                type="button"
                variant={action.code === 'bill' ? 'primary' : 'ghost'}
                className="min-h-11 shrink-0 rounded-2xl px-4 text-sm"
                disabled={Boolean(serviceRequestLoading)}
                onClick={() => sendServiceRequest(action.code, action.priority)}
              >
                {serviceRequestLoading === action.code ? t.sendingServiceRequest : action.label}
              </Button>
            ))}
            <Button onClick={() => openStatusModal()} variant="ghost" className="min-h-11 shrink-0 rounded-2xl px-4 text-sm">{t.orderStatusButton}</Button>
            <Button onClick={openComplaintModal} variant="ghost" className="min-h-11 shrink-0 rounded-2xl px-4 text-sm">{t.complaintButton}</Button>
          </div>
          </div>
          {serviceRequestSuccess ? <p className="rounded-2xl bg-success/10 px-3 py-2 text-xs font-black text-success">{serviceRequestSuccess}</p> : null}
          {serviceRequestError ? <p className="rounded-2xl bg-danger/10 px-3 py-2 text-xs font-black text-danger">{serviceRequestError}</p> : null}
        </div>
      </section>

      <div className="grid w-full gap-5 px-3 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <section ref={menuTopRef} className="grid gap-5">
          {success && invoice ? (
            <Card className="border-success/30 bg-success/10 p-4">
              <div className="grid gap-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h2 className="text-2xl font-black text-success">{t.orderInfoTitle}</h2>
                    <p className="mt-1 text-sm font-bold text-muted">{t.orderInfoDescription}</p>
                  </div>
                  <Badge tone="success">{t.orderSent}</Badge>
                </div>
                <div className="grid gap-3 rounded-[1.5rem] border border-success/25 bg-card/80 p-4 md:grid-cols-[1fr_auto]">
                  <div>
                    <div className="text-sm font-bold text-muted">{t.orderNumber}</div>
                    <div className="mt-1 text-3xl font-black tracking-[0.18em] text-success">#{success.order_number}</div>
                    <p className="mt-2 text-sm font-black text-warning">{t.copyOrderNumberNote}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:justify-end">
                    <Button onClick={() => copyOrderNumber(success.order_number)} variant="ghost">{t.copyOrderNumber}</Button>
                    <Button onClick={() => openStatusModal(success.order_number)} variant="success">{t.trackThisOrder}</Button>
                    <Button onClick={printInvoice} variant="ghost">{t.printInvoicePdf}</Button>
                    <Button onClick={() => {
                      setComplaintForm((current) => ({ ...current, table_number: success.table_number, order_number: success.order_number }));
                      setComplaintModalOpen(true);
                    }} variant="ghost">{t.complaintAndRating}</Button>
                  </div>
                </div>
                <div className="grid gap-2 text-sm font-bold text-muted sm:grid-cols-2 lg:grid-cols-4">
                  <span className="rounded-2xl bg-card/70 p-3">{orderLabels.date}: {formatDate(invoice.createdAt)}</span>
                  <span className="rounded-2xl bg-card/70 p-3">{orderLabels.time}: {formatTime(invoice.createdAt)}</span>
                  <span className="rounded-2xl bg-card/70 p-3">{orderLabels.tableNumber}: {formatNumber(invoice.table)}</span>
                  <span className="rounded-2xl bg-card/70 p-3">{orderLabels.total}: {formatMoney(invoice.total, restaurant.currency)}</span>
                </div>
              </div>
            </Card>
          ) : null}

          {!openedCategory ? (
            <>
              {offers.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {offers.map((offer: any) => (
                    <Card key={offer.id} className="overflow-hidden p-0">
                      <div className="relative min-h-32 bg-primary/10 p-5">
                        {offer.image_url ? <img src={assetUrl(offer.image_url)} alt={nameOf(offer)} className="absolute inset-0 h-full w-full object-cover opacity-35" /> : null}
                        <div className="relative">
                          <Badge tone="warning">{t.specialOffer}</Badge>
                          <h3 className="mt-3 text-2xl font-black">{nameOf(offer)}</h3>
                          <p className="mt-1 text-sm font-bold text-muted">{descriptionOf(offer)}</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : null}
              <Card className="p-4 md:p-5">
                <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                  <Input label={t.searchMenu} value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder={t.searchMenuPlaceholder} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setQuickFilter('all')} className={filterButtonClass('all')}>{t.filterAll}</button>
                    <button type="button" onClick={() => setQuickFilter('featured')} className={filterButtonClass('featured')}>{t.filterFeatured}</button>
                    <button type="button" onClick={() => setQuickFilter('discount')} className={filterButtonClass('discount')}>{t.filterDiscount}</button>
                    <button type="button" onClick={() => setQuickFilter('fast')} className={filterButtonClass('fast')}>{t.filterFast}</button>
                  </div>
                </div>
                {(searchTerm.trim() || quickFilter !== 'all') ? (
                  <div className="mt-4 grid gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-2xl font-black">{t.searchResults}</h2>
                      <Badge tone="primary">{formatNumber(filteredProducts.length)} {t.itemUnit}</Badge>
                    </div>
                    {!filteredProducts.length ? <div className="rounded-[1.4rem] border border-dashed border-border bg-background/60 p-6 text-center text-sm font-black text-muted">{t.noSearchResults}</div> : null}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {filteredProducts.map((product: any) => (
                        <Card key={`${product.category_id}-${product.id}`} className="overflow-hidden p-0 transition hover:-translate-y-1 hover:shadow-2xl">
                          <div className="relative h-52 bg-background md:h-60">
                            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/10 to-black/5 text-4xl text-muted">{t.productImage}</div>
                            {product.image_url ? <img src={assetUrl(product.image_url)} alt={nameOf(product)} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
                            <div className="absolute left-4 top-4"><Badge tone="primary">{locale === 'en' ? product.category_name_en || product.category_name_ar : product.category_name_ar}</Badge></div>
                            {product.is_featured ? <div className="absolute right-4 top-4"><Badge tone="warning">{t.featured}</Badge></div> : null}
                          </div>
                          <div className="grid gap-3 p-4 md:p-5">
                            <div className="flex min-h-14 items-start justify-between gap-3">
                              <h3 className="line-clamp-2 text-xl font-black leading-8 md:text-2xl">{nameOf(product)}</h3>
                              <div className="shrink-0 text-left font-black text-primary">
                                {product.discount_price ? <><span className="block text-xs text-muted line-through">{formatMoney(product.price, restaurant.currency)}</span><span>{formatMoney(product.discount_price, restaurant.currency)}</span></> : formatMoney(product.price, restaurant.currency)}
                              </div>
                            </div>
                            <p className="line-clamp-2 min-h-12 text-sm font-bold leading-6 text-muted">{descriptionOf(product) || t.descriptionUnavailable}</p>
                            {productMeta(product).length ? <div className="flex flex-wrap gap-2">{productMeta(product).map((meta) => <span key={meta} className="rounded-full bg-background px-3 py-1 text-[11px] font-black text-muted">{meta}</span>)}</div> : null}
                            {product.tags ? <p className="text-xs font-black text-primary">{product.tags}</p> : null}
                            {product.option_groups?.length ? <p className="text-xs font-black text-primary">{t.hasOptions}</p> : null}
                            <Button onClick={() => startAdd(product)} disabled={!orderingEnabled} className="min-h-12 w-full text-base">{orderMode === 'menu_only' ? t.menuOnlyButton : product.option_groups?.length ? t.chooseOptions : t.addToOrder}</Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Card>

              <Card className="p-4 md:p-5">
                <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h2 className="text-2xl font-black md:text-3xl">{t.categories}</h2>
                    <p className="mt-1 text-sm font-bold text-muted">{t.categoriesHint}</p>
                  </div>
                  <Badge tone="primary">{formatNumber(categories.length)} {t.categories}</Badge>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {categories.map((cat: any) => (
                    <button key={cat.id} onClick={() => openCategory(cat.id)} className="group relative min-h-52 overflow-hidden rounded-[2rem] border border-border bg-background text-right shadow-sm transition hover:-translate-y-1 hover:shadow-xl md:min-h-64">
                      <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/15 to-black/5 text-5xl text-muted">🍽️</div>
                      {cat.image_url ? <img src={assetUrl(cat.image_url)} alt={nameOf(cat)} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                      <div className="relative flex h-full flex-col justify-end p-5 text-white">
                        <b className="line-clamp-2 text-2xl leading-9 md:text-3xl">{nameOf(cat)}</b>
                        <p className="mt-2 w-fit rounded-full bg-white/20 px-3 py-1 text-xs font-black backdrop-blur">{formatNumber(cat.products?.length ?? 0)} {t.itemUnit}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>
            </>
          ) : activeCategory ? (
            <section className="grid gap-5">
              <Card className="overflow-hidden p-0 shadow-sm">
                <div className="flex flex-col gap-4 border-b border-border p-4 md:flex-row md:items-end md:justify-between md:p-6">
                  <div className="grid gap-3">
                    <button onClick={() => setOpenedCategory(null)} className="w-fit rounded-2xl border border-border bg-background px-4 py-2 text-sm font-black transition hover:border-primary hover:text-primary">← {t.backToCategories}</button>
                    <div>
                      <h2 className="text-3xl font-black md:text-4xl">{nameOf(activeCategory)}</h2>
                      <p className="mt-2 text-sm font-bold text-muted md:text-base">{t.chooseItems}</p>
                    </div>
                  </div>
                  <Badge tone="primary">{formatNumber(activeCategory.products?.length ?? 0)} {t.itemUnit}</Badge>
                </div>
                <div className="relative min-h-72 bg-background md:min-h-[430px]">
                  <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/10 to-black/10 text-6xl">🍽️</div>
                  {activeCategory.image_url ? <img src={assetUrl(activeCategory.image_url)} alt={nameOf(activeCategory)} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/15 to-transparent" />
                </div>
              </Card>
              <Card className="p-4">
                <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                  <Input label={t.searchInsideCategory} value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder={t.searchMenuPlaceholder} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setQuickFilter('all')} className={filterButtonClass('all')}>{t.filterAll}</button>
                    <button type="button" onClick={() => setQuickFilter('featured')} className={filterButtonClass('featured')}>{t.filterFeatured}</button>
                    <button type="button" onClick={() => setQuickFilter('discount')} className={filterButtonClass('discount')}>{t.filterDiscount}</button>
                    <button type="button" onClick={() => setQuickFilter('fast')} className={filterButtonClass('fast')}>{t.filterFast}</button>
                  </div>
                </div>
              </Card>
              {!activeProducts.length ? <div className="rounded-[1.5rem] border border-dashed border-border bg-card p-6 text-center text-sm font-black text-muted">{t.noSearchResults}</div> : null}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {activeProducts.map((product: any) => (
                  <Card key={product.id} className="overflow-hidden p-0 transition hover:-translate-y-1 hover:shadow-2xl">
                    <div className="relative h-52 bg-background md:h-60">
                      <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/10 to-black/5 text-4xl text-muted">{t.productImage}</div>
                      {product.image_url ? <img src={assetUrl(product.image_url)} alt={nameOf(product)} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
                      {product.is_featured ? <div className="absolute right-4 top-4"><Badge tone="warning">{t.featured}</Badge></div> : null}
                    </div>
                    <div className="grid gap-3 p-4 md:p-5">
                      <div className="flex min-h-14 items-start justify-between gap-3">
                        <h3 className="line-clamp-2 text-xl font-black leading-8 md:text-2xl">{nameOf(product)}</h3>
                        <div className="shrink-0 text-left font-black text-primary">
                          {product.discount_price ? <><span className="block text-xs text-muted line-through">{formatMoney(product.price, restaurant.currency)}</span><span>{formatMoney(product.discount_price, restaurant.currency)}</span></> : formatMoney(product.price, restaurant.currency)}
                        </div>
                      </div>
                      <p className="line-clamp-2 min-h-12 text-sm font-bold leading-6 text-muted">{descriptionOf(product) || t.descriptionUnavailable}</p>
                      {product.option_groups?.length ? <p className="text-xs font-black text-primary">{t.hasOptions}</p> : null}
                      {productMeta(product).length ? <div className="flex flex-wrap gap-2">{productMeta(product).map((meta) => <span key={meta} className="rounded-full bg-background px-3 py-1 text-[11px] font-black text-muted">{meta}</span>)}</div> : null}
                      {product.tags ? <p className="text-xs font-black text-primary">{product.tags}</p> : null}
                      <Button onClick={() => startAdd(product)} disabled={!orderingEnabled} className="min-h-12 w-full text-base">{orderMode === 'menu_only' ? t.menuOnlyButton : product.option_groups?.length ? t.chooseOptions : t.addToOrder}</Button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </section>

        <aside className="order-first lg:order-none">
          <Card className="sticky top-24 grid gap-4 p-4 shadow-2xl md:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">{t.currentOrder}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{t.reviewBeforeSend}</p>
              </div>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-black text-primary">{formatNumber(itemsCount)} {t.itemUnit}</span>
            </div>
            {success && invoice ? (
              <div className="grid gap-3 rounded-[1.2rem] border border-success/30 bg-success/10 p-3 text-sm font-black text-success">
                <div>{t.lastOrderSent} #{success.order_number}</div>
                <div className="grid grid-cols-2 gap-2 text-xs text-foreground">
                  <span className="rounded-xl bg-card/70 p-2">{orderLabels.date}: {formatDate(invoice.createdAt)}</span>
                  <span className="rounded-xl bg-card/70 p-2">{orderLabels.time}: {formatTime(invoice.createdAt)}</span>
                  <span className="rounded-xl bg-card/70 p-2">{orderLabels.tableNumber}: {formatNumber(invoice.table)}</span>
                  <span className="rounded-xl bg-card/70 p-2">{orderLabels.total}: {formatMoney(invoice.total, restaurant.currency)}</span>
                </div>
              </div>
            ) : null}
            <div className="grid max-h-[38vh] gap-2 overflow-auto pr-1 lg:max-h-[44vh]">
              {!cart.length ? <div className="rounded-[1.4rem] border border-dashed border-border bg-background/60 p-5 text-center text-sm font-black text-muted">{t.emptyCart}</div> : null}
              {cart.map((item) => (
                <div key={item.id} className="grid gap-2 rounded-[1.2rem] border border-border bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <b className="line-clamp-2 text-sm leading-6">{nameOf(item.product)}</b>
                      {item.options.length ? <p className="mt-1 text-xs font-bold text-muted">{item.options.map((option) => nameOf(option.item)).join(separator)}</p> : null}
                      {item.note ? <p className="mt-1 text-xs font-black text-warning">{item.note}</p> : null}
                    </div>
                    <span className="shrink-0 text-sm font-black text-primary">{formatMoney(itemUnitPrice(item.product, item.options) * item.quantity, restaurant.currency)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 rounded-full bg-card p-1">
                      <button onClick={() => remove(item.id)} className="grid h-8 w-8 place-items-center rounded-full bg-danger/10 text-lg font-black text-danger">−</button>
                      <span className="min-w-8 text-center text-sm font-black">{formatNumber(item.quantity)}</span>
                      <button onClick={() => addSameItem(item.id)} className="grid h-8 w-8 place-items-center rounded-full bg-success/10 text-lg font-black text-success">+</button>
                    </div>
                    <span className="text-xs font-bold text-muted">{formatMoney(itemUnitPrice(item.product, item.options), restaurant.currency)} {t.unitPrice}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-[1.4rem] bg-primary/10 p-4">
              <div className="text-sm font-bold text-muted">{t.total}</div>
              <div className="mt-1 text-2xl font-black text-primary">{formatMoney(total, restaurant.currency)}</div>
            </div>
            <div className="grid gap-3">
              <Input label={t.tableNumber} type="number" min={1} max={restaurant.tables_count} value={table} disabled={tableLocked} onChange={(e) => setTable(Number(e.target.value))} />
              {tableLocked ? <p className="rounded-2xl border border-success/20 bg-success/10 p-3 text-xs font-black text-success">تم تحديد رقم الطاولة تلقائياً من رمز QR الآمن.</p> : null}
              <Textarea className="min-h-20" label={t.optionalNote} placeholder={t.notePlaceholder} value={note} onChange={(e) => setNote(e.target.value)} />
              {!orderingEnabled ? <p className="rounded-2xl border border-warning/30 bg-warning/10 p-3 text-xs font-black text-warning">{modeHint}</p> : null}
              <Button onClick={submit} disabled={!cart.length || !orderingEnabled} className="min-h-12 w-full text-base">{orderMode === 'menu_only' ? t.menuOnlyButton : t.sendOrder}</Button>
              {invoice ? <Button onClick={printInvoice} variant="ghost" className="min-h-12 w-full">{t.printInvoicePdf}</Button> : null}
              {cart.length ? <button onClick={clearCart} className="text-sm font-black text-danger">{t.clearOrder}</button> : null}
            </div>
            {error ? <p className="text-sm font-black text-danger">{error}</p> : null}
          </Card>
        </aside>
      </div>

      {customizingProduct ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/45 p-3 backdrop-blur-sm md:place-items-center">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-[2rem] border border-border bg-card p-4 shadow-2xl md:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">{nameOf(customizingProduct)}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{t.chooseSuitableOptions}</p>
              </div>
              <button onClick={() => setCustomizingProduct(null)} className="rounded-2xl border border-border px-4 py-2 text-sm font-black">{t.close}</button>
            </div>
            <div className="grid gap-4">
              {customizingProduct.option_groups?.map((group: any) => (
                <div key={group.id} className="rounded-[1.4rem] border border-border bg-background/55 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-black">{nameOf(group)}</h3>
                      <p className="text-xs font-bold text-muted">{group.selection_type === 'single' ? t.singleChoice : t.multipleChoice} • {group.is_required ? t.required : t.optional} • {formatNumber(group.min_select)} / {formatNumber(group.max_select)}</p>
                    </div>
                    {group.is_required ? <Badge tone="warning">{t.requiredBadge}</Badge> : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.items?.map((item: any) => {
                      const checked = selectedOptions.some((selected) => selected.item.id === item.id);
                      return (
                        <button key={item.id} onClick={() => toggleOption(group, item)} className={`rounded-2xl border p-3 text-right transition ${checked ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card/70'}`}>
                          <div className="flex items-center justify-between gap-3"><b>{nameOf(item)}</b><span className="text-sm font-black">{Number(item.price_delta) ? `+ ${formatMoney(item.price_delta, restaurant.currency)}` : t.free}</span></div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <Textarea className="mt-4 min-h-20" label={t.itemNote} value={itemNote} onChange={(event) => setItemNote(event.target.value)} placeholder={t.itemNotePlaceholder} />
            <div className="mt-4 rounded-[1.4rem] bg-primary/10 p-4">
              <div className="text-sm font-bold text-muted">{t.itemPriceWithOptions}</div>
              <div className="mt-1 text-2xl font-black text-primary">{formatMoney(itemUnitPrice(customizingProduct, selectedOptions), restaurant.currency)}</div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button onClick={confirmCustomProduct} className="flex-1">{t.addToOrder}</Button>
              <Button variant="ghost" onClick={() => setCustomizingProduct(null)}>{t.cancel}</Button>
            </div>
            {error ? <p className="mt-3 text-sm font-black text-danger">{error}</p> : null}
          </div>
        </div>
      ) : null}

      {statusModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-3 backdrop-blur-sm md:place-items-center">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-auto rounded-[2rem] border border-border bg-card p-4 shadow-2xl md:p-6">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-2xl font-black">{t.orderStatusTitle}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{t.orderStatusDescription}</p>
              </div>
              <button onClick={() => setStatusModalOpen(false)} className="w-fit rounded-2xl border border-border px-4 py-2 text-sm font-black">{t.close}</button>
            </div>
            <div className="grid gap-3 rounded-[1.5rem] border border-border bg-background/60 p-3 md:grid-cols-[1fr_auto]">
              <Input label={t.orderNumber} value={statusOrderNumber} onChange={(event) => setStatusOrderNumber(event.target.value)} placeholder={t.orderNumberPlaceholder} />
              <div className="flex items-end"><Button onClick={() => loadOrderStatus(statusOrderNumber, true)} disabled={statusLoading} className="min-h-12 w-full md:w-auto">{statusLoading ? t.checkingStatus : t.checkOrderStatus}</Button></div>
            </div>
            <p className="mt-2 text-sm font-black text-warning">{t.statusPrivacyNote}</p>
            {statusError ? <p className="mt-3 rounded-2xl bg-danger/10 p-3 text-sm font-black text-danger">{statusError}</p> : null}
            <div className="mt-4 grid gap-3">
              {!statusLoading && !statusOrder ? <div className="rounded-[1.5rem] border border-dashed border-border bg-background/60 p-6 text-center font-black text-muted">{t.noOrderForNumber}</div> : null}
              {statusOrder ? (
                <div key={statusOrder.id} className="rounded-[1.7rem] border border-border bg-background/70 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="grid gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={statusTone(statusOrder.status)}>{statusLabel(statusOrder.status)}</Badge>
                        <span className="text-sm font-black text-muted">#{statusOrder.order_number}</span>
                      </div>
                      <div className="grid gap-2 text-sm font-bold text-muted sm:grid-cols-2 lg:grid-cols-4">
                        <span>{orderLabels.date}: {formatDate(statusOrder.created_at)}</span>
                        <span>{orderLabels.time}: {formatTime(statusOrder.created_at)}</span>
                        <span>{orderLabels.tableNumber}: {formatNumber(statusOrder.table_number)}</span>
                        <span>{orderLabels.total}: {formatMoney(statusOrder.total, restaurant.currency)}</span>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-primary/10 p-3 text-sm font-black text-primary">{remainingText(statusOrder)}</div>
                  </div>
                  {statusOrder.customer_note ? <div className="mt-3 rounded-2xl bg-warning/10 p-3 text-sm font-black text-warning">{t.customerNote}: {statusOrder.customer_note}</div> : null}
                  <div className="mt-3 grid gap-2 md:grid-cols-2">{renderOrderItems(statusOrder)}</div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button onClick={() => printOrderInvoice(statusOrder)} variant="ghost">{t.printInvoicePdf}</Button>
                    <Button onClick={() => {
                      setComplaintForm((current) => ({ ...current, table_number: statusOrder.table_number, order_number: statusOrder.order_number }));
                      setStatusModalOpen(false);
                      setComplaintModalOpen(true);
                    }} variant="ghost">{t.complaintAndRating}</Button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {complaintModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-3 backdrop-blur-sm md:place-items-center">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-[2rem] border border-border bg-card p-4 shadow-2xl md:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">{t.complaintTitle}</h2>
                <p className="mt-1 text-sm font-bold text-muted">{t.complaintDescription}</p>
              </div>
              <button onClick={() => setComplaintModalOpen(false)} className="rounded-2xl border border-border px-4 py-2 text-sm font-black">{t.close}</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label={t.tableNumber} type="number" min={1} value={complaintForm.table_number} onChange={(event) => setComplaintForm((current) => ({ ...current, table_number: Number(event.target.value) }))} />
              <Input label={t.complaintOrderNumber} value={complaintForm.order_number} onChange={(event) => setComplaintForm((current) => ({ ...current, order_number: event.target.value }))} placeholder={t.complaintOrderPlaceholder} />
              <Input label={t.customerName} value={complaintForm.customer_name} onChange={(event) => setComplaintForm((current) => ({ ...current, customer_name: event.target.value }))} />
              <Input label={t.customerPhone} value={complaintForm.customer_phone} onChange={(event) => setComplaintForm((current) => ({ ...current, customer_phone: event.target.value }))} />
              <Input label={t.rating} type="number" min={1} max={5} value={complaintForm.rating} onChange={(event) => setComplaintForm((current) => ({ ...current, rating: Number(event.target.value) }))} />
            </div>
            <Textarea className="mt-3 min-h-32" label={t.complaintMessage} value={complaintForm.message} onChange={(event) => setComplaintForm((current) => ({ ...current, message: event.target.value }))} placeholder={t.complaintMessagePlaceholder} />
            {complaintError ? <p className="mt-3 rounded-2xl bg-danger/10 p-3 text-sm font-black text-danger">{complaintError}</p> : null}
            {complaintSuccess ? <p className="mt-3 rounded-2xl bg-success/10 p-3 text-sm font-black text-success">{complaintSuccess}</p> : null}
            <div className="mt-4 flex gap-2">
              <Button onClick={submitComplaint} disabled={complaintLoading} className="flex-1">{complaintLoading ? dictionary.common.saving : t.sendComplaint}</Button>
              <Button onClick={() => setComplaintModalOpen(false)} variant="ghost">{t.cancel}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
