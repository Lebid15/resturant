import type { Dictionary } from '@/i18n/get-dictionary';
import { assetUrl, formatDate, formatMoney, formatNumber, formatTime } from '@/lib/format';

export interface PrintableInvoiceItem {
  product: any;
  quantity: number;
  note?: string;
  options: { group: any; item: any }[];
}

export interface PrintableInvoiceData {
  order: any;
  items: PrintableInvoiceItem[];
  total: number;
  table: number;
  note: string;
  createdAt: string;
}

export function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function baseProductPrice(product: any) {
  return Number(product.discount_price || product.price || 0);
}

function optionTotal(options: PrintableInvoiceItem['options'] = []) {
  return options.reduce((sum, selected) => sum + Number(selected.item.price_delta || 0), 0);
}

export function printableItemUnitPrice(product: any, options: PrintableInvoiceItem['options'] = []) {
  return baseProductPrice(product) + optionTotal(options);
}

export function buildPublicInvoiceHtml({
  invoice,
  restaurant,
  dictionary,
  locale,
}: {
  invoice: PrintableInvoiceData;
  restaurant: any;
  dictionary: Dictionary;
  locale: 'ar' | 'en';
}) {
  const t = dictionary.invoice;
  const direction = locale === 'en' ? 'ltr' : 'rtl';
  const textAlign = locale === 'en' ? 'left' : 'right';
  const optionSeparator = dictionary.common.listSeparator;
  const rows = invoice.items.map((item) => {
    const price = printableItemUnitPrice(item.product, item.options);
    const lineTotal = price * item.quantity;
    const productName = locale === 'en' ? (item.product.name_en || item.product.name_ar) : item.product.name_ar;
    const optionsText = item.options.length
      ? `<div class="muted">${escapeHtml(item.options.map((option) => {
          const groupName = locale === 'en' ? (option.group.name_en || option.group.name_ar) : option.group.name_ar;
          const itemName = locale === 'en' ? (option.item.name_en || option.item.name_ar) : option.item.name_ar;
          return `${groupName}: ${itemName}`;
        }).join(optionSeparator))}</div>`
      : '';
    return `<tr><td>${escapeHtml(productName)}${optionsText}</td><td>${escapeHtml(formatNumber(item.quantity))}</td><td>${escapeHtml(formatMoney(price, restaurant.currency))}</td><td>${escapeHtml(formatMoney(lineTotal, restaurant.currency))}</td></tr>`;
  }).join('');

  const receiptTitle = restaurant.receipt_header || restaurant.name;
  const receiptDescription = restaurant.description || restaurant.address || t.defaultDescription;
  const receiptFooter = restaurant.receipt_footer || t.footer;
  const logoHtml = restaurant.receipt_show_logo !== false && restaurant.logo_url ? `<img class="logo" src="${escapeHtml(assetUrl(restaurant.logo_url))}" alt="logo" />` : '';


  return `<!doctype html><html lang="${locale}" dir="${direction}"><head><meta charset="utf-8" /><title>${escapeHtml(t.title)} ${escapeHtml(invoice.order.order_number)}</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Tahoma,sans-serif;color:#101828;background:#fff;direction:${direction};text-align:${textAlign}}.invoice{width:100%;border:1px solid #e5e7eb;border-radius:20px;padding:24px}.header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;border-bottom:1px solid #e5e7eb;padding-bottom:18px;margin-bottom:18px}.brand{display:flex;align-items:center;gap:14px}.logo{width:58px;height:58px;object-fit:contain;border-radius:16px;border:1px solid #e5e7eb;padding:6px}h1{margin:0 0 8px;font-size:28px}.muted{color:#667085;font-size:13px;line-height:1.8}.pill{display:inline-block;padding:8px 12px;border-radius:999px;background:#f2f4f7;font-weight:700;margin-top:6px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:18px}@media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}}.box{border:1px solid #e5e7eb;border-radius:16px;padding:12px;background:#fcfcfd}.label{color:#667085;font-size:12px;margin-bottom:6px}.value{font-size:16px;font-weight:800}table{width:100%;border-collapse:collapse;overflow:hidden;border-radius:16px}th{background:#f9fafb;color:#344054;font-size:13px;text-align:${textAlign}}th,td{border-bottom:1px solid #e5e7eb;padding:12px}td{font-size:14px;font-weight:700}.total{margin-top:18px;display:flex;justify-content:flex-end}.total-box{min-width:260px;border-radius:18px;padding:16px;background:#101828;color:#fff}.total-box .label{color:#d0d5dd}.total-box .value{font-size:24px}.note{margin-top:18px;border:1px solid #e5e7eb;border-radius:16px;padding:14px;min-height:70px}.footer{margin-top:18px;color:#667085;font-size:12px;text-align:center}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><main class="invoice"><section class="header"><div class="brand">${logoHtml}<div><h1>${escapeHtml(receiptTitle)}</h1><div class="muted">${escapeHtml(receiptDescription)}</div></div></div><div><div class="pill">${escapeHtml(t.orderNumber)} #${escapeHtml(invoice.order.order_number)}</div></div></section><section class="grid"><div class="box"><div class="label">${escapeHtml(t.date)}</div><div class="value">${escapeHtml(formatDate(invoice.createdAt))}</div></div><div class="box"><div class="label">${escapeHtml(t.time)}</div><div class="value">${escapeHtml(formatTime(invoice.createdAt))}</div></div><div class="box"><div class="label">${escapeHtml(t.tableNumber)}</div><div class="value">${escapeHtml(formatNumber(invoice.table))}</div></div><div class="box"><div class="label">${escapeHtml(t.totalAmount)}</div><div class="value">${escapeHtml(formatMoney(invoice.total, restaurant.currency))}</div></div><div class="box"><div class="label">${escapeHtml(t.status)}</div><div class="value">${escapeHtml(invoice.order.status || 'new')}</div></div></section><table><thead><tr><th>${escapeHtml(t.item)}</th><th>${escapeHtml(t.quantity)}</th><th>${escapeHtml(t.price)}</th><th>${escapeHtml(t.total)}</th></tr></thead><tbody>${rows}</tbody></table><section class="total"><div class="total-box"><div class="label">${escapeHtml(t.finalTotal)}</div><div class="value">${escapeHtml(formatMoney(invoice.total, restaurant.currency))}</div></div></section>${invoice.note ? `<section class="note"><b>${escapeHtml(t.orderNote)}:</b><br />${escapeHtml(invoice.note)}</section>` : ''}<div class="footer">${escapeHtml(receiptFooter)}</div></main><script>window.addEventListener('load',function(){window.print();});</script></body></html>`;
}


export function buildPublicOrderInvoiceHtml({
  order,
  restaurant,
  dictionary,
  locale,
}: {
  order: any;
  restaurant: any;
  dictionary: Dictionary;
  locale: 'ar' | 'en';
}) {
  const t = dictionary.invoice;
  const direction = locale === 'en' ? 'ltr' : 'rtl';
  const textAlign = locale === 'en' ? 'left' : 'right';
  const statusLabel = (((dictionary.order as unknown as Record<string, string>)[order.status]) ?? order.status) as string;
  const rows = (order.items ?? []).map((item: any) => {
    const optionsText = item.options?.length
      ? `<div class="muted">${escapeHtml(item.options.map((option: any) => `${option.option_group_name_snapshot}: ${option.option_name_snapshot}`).join(dictionary.common.listSeparator))}</div>`
      : '';
    const noteText = item.note ? `<div class="muted"><b>${escapeHtml(t.itemNote)}:</b> ${escapeHtml(item.note)}</div>` : '';
    return `<tr><td>${escapeHtml(item.product_name_snapshot)}${optionsText}${noteText}</td><td>${escapeHtml(formatNumber(item.quantity))}</td><td>${escapeHtml(formatMoney(item.unit_price_snapshot, restaurant.currency))}</td><td>${escapeHtml(formatMoney(item.total_price, restaurant.currency))}</td></tr>`;
  }).join('');

  const receiptTitle = restaurant.receipt_header || restaurant.name;
  const receiptDescription = restaurant.description || restaurant.address || t.defaultDescription;
  const receiptFooter = restaurant.receipt_footer || t.footer;
  const logoHtml = restaurant.receipt_show_logo !== false && restaurant.logo_url ? `<img class="logo" src="${escapeHtml(assetUrl(restaurant.logo_url))}" alt="logo" />` : '';

  return `<!doctype html><html lang="${locale}" dir="${direction}"><head><meta charset="utf-8" /><title>${escapeHtml(t.title)} ${escapeHtml(order.order_number)}</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Tahoma,sans-serif;color:#101828;background:#fff;direction:${direction};text-align:${textAlign}}.invoice{width:100%;border:1px solid #e5e7eb;border-radius:20px;padding:24px}.header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;border-bottom:1px solid #e5e7eb;padding-bottom:18px;margin-bottom:18px}.brand{display:flex;align-items:center;gap:14px}.logo{width:58px;height:58px;object-fit:contain;border-radius:16px;border:1px solid #e5e7eb;padding:6px}h1{margin:0 0 8px;font-size:28px}.muted{color:#667085;font-size:13px;line-height:1.8}.pill{display:inline-block;padding:8px 12px;border-radius:999px;background:#f2f4f7;font-weight:700;margin-top:6px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:18px}@media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}}.box{border:1px solid #e5e7eb;border-radius:16px;padding:12px;background:#fcfcfd}.label{color:#667085;font-size:12px;margin-bottom:6px}.value{font-size:16px;font-weight:800}table{width:100%;border-collapse:collapse;overflow:hidden;border-radius:16px}th{background:#f9fafb;color:#344054;font-size:13px;text-align:${textAlign}}th,td{border-bottom:1px solid #e5e7eb;padding:12px}td{font-size:14px;font-weight:700}.total{margin-top:18px;display:flex;justify-content:flex-end}.total-box{min-width:260px;border-radius:18px;padding:16px;background:#101828;color:#fff}.total-box .label{color:#d0d5dd}.total-box .value{font-size:24px}.note{margin-top:18px;border:1px solid #e5e7eb;border-radius:16px;padding:14px;min-height:70px}.footer{margin-top:18px;color:#667085;font-size:12px;text-align:center}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><main class="invoice"><section class="header"><div class="brand">${logoHtml}<div><h1>${escapeHtml(receiptTitle)}</h1><div class="muted">${escapeHtml(receiptDescription)}</div></div></div><div><div class="pill">${escapeHtml(t.orderNumber)} #${escapeHtml(order.order_number)}</div></div></section><section class="grid"><div class="box"><div class="label">${escapeHtml(t.date)}</div><div class="value">${escapeHtml(formatDate(order.created_at))}</div></div><div class="box"><div class="label">${escapeHtml(t.time)}</div><div class="value">${escapeHtml(formatTime(order.created_at))}</div></div><div class="box"><div class="label">${escapeHtml(t.tableNumber)}</div><div class="value">${escapeHtml(formatNumber(order.table_number))}</div></div><div class="box"><div class="label">${escapeHtml(t.totalAmount)}</div><div class="value">${escapeHtml(formatMoney(order.total, restaurant.currency))}</div></div><div class="box"><div class="label">${escapeHtml(t.status)}</div><div class="value">${escapeHtml(statusLabel)}</div></div></section><table><thead><tr><th>${escapeHtml(t.item)}</th><th>${escapeHtml(t.quantity)}</th><th>${escapeHtml(t.price)}</th><th>${escapeHtml(t.total)}</th></tr></thead><tbody>${rows}</tbody></table><section class="total"><div class="total-box"><div class="label">${escapeHtml(t.finalTotal)}</div><div class="value">${escapeHtml(formatMoney(order.total, restaurant.currency))}</div></div></section>${order.customer_note ? `<section class="note"><b>${escapeHtml(t.orderNote)}:</b><br />${escapeHtml(order.customer_note)}</section>` : ''}<div class="footer">${escapeHtml(receiptFooter)}</div></main><script>window.addEventListener('load',function(){window.print();});</script></body></html>`;
}
