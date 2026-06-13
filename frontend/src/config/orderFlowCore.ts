import type { IconName } from '@/components/ui/Icon';
import type { Locale } from '@/i18n/config';
import type { UserRole } from '@/types/auth';
import type { Order } from '@/types/entities';
import { getOrderStatusLabel } from './dashboardCore';

export const managementViewerRoles = new Set<UserRole>(['restaurant_owner', 'restaurant_manager']);
export const receptionRoles = new Set<UserRole>(['orders_staff', 'cashier']);
export const kitchenRoles = new Set<UserRole>(['kitchen_staff']);
export const waiterRoles = new Set<UserRole>(['waiter']);
export const operationalRoles = new Set<UserRole>(['orders_staff', 'cashier', 'kitchen_staff', 'waiter']);

export const operationalStatusOrder = ['new', 'preparing', 'ready', 'delivered', 'cancelled'] as const;
export type OperationalOrderStatus = typeof operationalStatusOrder[number];

export const operationalStatusPriority: Record<string, number> = operationalStatusOrder.reduce((acc, status, index) => {
  acc[status] = index;
  return acc;
}, {} as Record<string, number>);

export const operationalMetricCards: Array<{ status: OperationalOrderStatus; icon: IconName; tone: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' }> = [
  { status: 'new', icon: 'bell', tone: 'warning' },
  { status: 'preparing', icon: 'utensils', tone: 'primary' },
  { status: 'ready', icon: 'check', tone: 'success' },
  { status: 'delivered', icon: 'orders', tone: 'success' },
];

export function isManagementViewerRole(role?: string | null) {
  return Boolean(role && managementViewerRoles.has(role as UserRole));
}

export function isReceptionRole(role?: string | null) {
  return Boolean(role && receptionRoles.has(role as UserRole));
}

export function isKitchenRole(role?: string | null) {
  return Boolean(role && kitchenRoles.has(role as UserRole));
}

export function isWaiterRole(role?: string | null) {
  return Boolean(role && waiterRoles.has(role as UserRole));
}

export function compareOperationalOrders(a: Order, b: Order) {
  const statusDiff = (operationalStatusPriority[a.status] ?? 99) - (operationalStatusPriority[b.status] ?? 99);
  if (statusDiff !== 0) return statusDiff;
  const dateDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  if (dateDiff !== 0) return dateDiff;
  return a.id - b.id;
}

export function buildRoleStatusOptions(role: string | null | undefined, locale: Locale) {
  const base = [
    { value: 'all', label: locale === 'en' ? 'All orders' : 'كل الطلبات' },
    ...operationalStatusOrder.map((status) => ({ value: status, label: getOrderStatusLabel(status, locale) })),
  ];
  if (isKitchenRole(role)) return base.filter((item) => ['all', 'new', 'preparing'].includes(item.value));
  if (isWaiterRole(role)) return base.filter((item) => ['ready'].includes(item.value));
  return base;
}

export function roleDefaultStatus(role?: string | null) {
  if (isKitchenRole(role)) return 'all';
  if (isWaiterRole(role)) return 'ready';
  return 'all';
}

export function roleCanPrintKitchenTicket(role?: string | null) {
  return !isWaiterRole(role);
}
