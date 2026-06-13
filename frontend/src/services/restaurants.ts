import { apiRequest } from './api/client';
import type { Restaurant } from '@/types/restaurant';

export interface RestaurantCreatePayload {
  name: string;
  slug: string;
  phone?: string;
  address?: string;
  description?: string;
  primary_color?: string;
  is_open?: boolean;
  tables_count: number;
  owner_name?: string;
  owner_username?: string;
  owner_password?: string;
}

export function listRestaurants(): Promise<Restaurant[]> {
  return apiRequest<Restaurant[]>('/admin/restaurants');
}

export function createRestaurant(payload: RestaurantCreatePayload): Promise<Restaurant> {
  return apiRequest<Restaurant>('/admin/restaurants', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function getRestaurantProfile(): Promise<Restaurant> {
  return apiRequest<Restaurant>('/restaurant/profile');
}
