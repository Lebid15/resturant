export type UserRole = 'platform_admin' | 'restaurant_owner' | 'restaurant_manager' | 'orders_staff' | 'cashier' | 'kitchen_staff' | 'waiter';
export interface CurrentUser { id: number; restaurant_id: number | null; name: string; username: string; email?: string | null; phone?: string | null; role: UserRole; is_active: boolean; last_login_at?: string | null; }
