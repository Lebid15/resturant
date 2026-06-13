import { apiRequest } from './api/client';
import type { Plan, PlatformDashboard, PlatformRestaurantNote, PlatformSettings, Restaurant, Subscription } from '@/types/entities';

export function getPlatformDashboard() { return apiRequest<PlatformDashboard>('/admin/restaurants/dashboard'); }

export function listRestaurants() { return apiRequest<Restaurant[]>('/admin/restaurants'); }
export function createRestaurant(payload: Partial<Restaurant> & { owner_name?: string; owner_username?: string; owner_password?: string }) { return apiRequest<Restaurant>('/admin/restaurants', { method: 'POST', body: JSON.stringify(payload) }); }
export function activateRestaurant(restaurantId: number) { return apiRequest<Restaurant>(`/admin/restaurants/${restaurantId}/activate`, { method: 'PUT' }); }
export function suspendRestaurant(restaurantId: number) { return apiRequest<Restaurant>(`/admin/restaurants/${restaurantId}/suspend`, { method: 'PUT' }); }

export function listRestaurantPlatformNotes(restaurantId: number, status = 'active') { return apiRequest<PlatformRestaurantNote[]>(`/admin/restaurants/${restaurantId}/notes?status=${encodeURIComponent(status)}`); }
export function createRestaurantPlatformNote(restaurantId: number, payload: { title?: string | null; note: string; priority?: string; follow_up_at?: string | null }) {
  return apiRequest<PlatformRestaurantNote>(`/admin/restaurants/${restaurantId}/notes`, { method: 'POST', body: JSON.stringify(payload) });
}
export function updateRestaurantPlatformNote(restaurantId: number, noteId: number, payload: Partial<PlatformRestaurantNote>) {
  return apiRequest<PlatformRestaurantNote>(`/admin/restaurants/${restaurantId}/notes/${noteId}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export function listPlans() { return apiRequest<Plan[]>('/admin/plans'); }
export function createPlan(payload: Partial<Plan>) { return apiRequest<Plan>('/admin/plans', { method: 'POST', body: JSON.stringify(payload) }); }
export function updatePlan(planId: number, payload: Partial<Plan>) { return apiRequest<Plan>(`/admin/plans/${planId}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function disablePlan(planId: number) { return apiRequest<{ message: string }>(`/admin/plans/${planId}`, { method: 'DELETE' }); }

export function listSubscriptions() { return apiRequest<Subscription[]>('/admin/subscriptions'); }
export function createSubscription(payload: Partial<Subscription>) { return apiRequest<Subscription>('/admin/subscriptions', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateSubscription(subscriptionId: number, payload: Partial<Subscription>) { return apiRequest<Subscription>(`/admin/subscriptions/${subscriptionId}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function extendSubscription(subscriptionId: number, days = 30, status = 'active') { return apiRequest<Subscription>(`/admin/subscriptions/${subscriptionId}/extend`, { method: 'POST', body: JSON.stringify({ days, status }) }); }

export function getPlatformSettings() { return apiRequest<PlatformSettings>('/admin/settings'); }
export function updatePlatformSettings(payload: Partial<PlatformSettings>) { return apiRequest<PlatformSettings>('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }); }
