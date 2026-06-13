import { apiRequest } from './api/client';

export function getPublicMenu(slug: string) {
  return apiRequest<any>(`/public/restaurants/${slug}/menu`);
}

export function createPublicOrder(payload: any) {
  return apiRequest<any>('/public/orders', { method: 'POST', body: JSON.stringify(payload) });
}

export function resolvePublicTable(slug: string, token: string) {
  return apiRequest<any>(`/public/restaurants/${slug}/tables/resolve?token=${encodeURIComponent(token)}`);
}

export function getPublicOrderStatus(slug: string, orderNumber: string) {
  return apiRequest<any>(`/public/restaurants/${slug}/orders/status?order_number=${encodeURIComponent(orderNumber.trim().replace(/^#/, '').toUpperCase())}`);
}

export function createPublicFeedback(payload: any) {
  return apiRequest<any>('/public/feedback', { method: 'POST', body: JSON.stringify(payload) });
}


export function createPublicServiceRequest(payload: any) {
  return apiRequest<any>('/public/service-requests', { method: 'POST', body: JSON.stringify(payload) });
}
