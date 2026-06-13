import type { UserRole } from '@/types/auth';

export const ROLE_HOME: Record<UserRole, string> = {
  platform_admin: '/admin/dashboard',
  restaurant_owner: '/restaurant/dashboard',
  restaurant_manager: '/restaurant/dashboard',
  orders_staff: '/orders',
  cashier: '/orders',
  kitchen_staff: '/orders',
  waiter: '/orders',
};
