import { API_BASE_URL, apiRequest, getToken } from './api/client';
import type { Category, CategorySalesReport, Complaint, DailySalesReport, HourlySalesReport, PerformanceReport, KitchenShortage, KitchenSummary, Offer, OptionGroup, OptionItem, Order, OrderStatusHistory, Product, Restaurant, RestaurantTable, SalesReport, TopProductReport, User, PlatformSettings, RestaurantSubscriptionStatus, OwnerDashboardSummary, ServiceQualityReport, TableBill } from '@/types/entities';

export function getRestaurantProfile() { return apiRequest<Restaurant>('/restaurant/profile'); }
export function getRestaurantSubscription() { return apiRequest<RestaurantSubscriptionStatus>('/restaurant/subscription'); }
export function getOwnerDashboardSummary() { return apiRequest<OwnerDashboardSummary>('/restaurant/owner-dashboard'); }
export function requestSubscriptionChange(request_type: 'upgrade' | 'renewal' | 'new_plan', note?: string) { return apiRequest<{ message: string }>('/restaurant/subscription/request', { method: 'POST', body: JSON.stringify({ request_type, note }) }); }
export function updateRestaurantProfile(payload: Partial<Restaurant>) { return apiRequest<Restaurant>('/restaurant/profile', { method: 'PUT', body: JSON.stringify(payload) }); }
export function getPlatformFeatures() { return apiRequest<PlatformSettings>('/features'); }

export function listCategories() { return apiRequest<Category[]>('/restaurant/categories'); }
export function createCategory(payload: Partial<Category>) { return apiRequest<Category>('/restaurant/categories', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateCategory(id: number, payload: Partial<Category>) { return apiRequest<Category>(`/restaurant/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deleteCategory(id: number) { return apiRequest<{ message: string }>(`/restaurant/categories/${id}`, { method: 'DELETE' }); }
export function generateCategoryImage(id: number) { return apiRequest<{ url: string; prompt: string; category: Category }>(`/restaurant/categories/${id}/generate-image`, { method: 'POST' }); }

export async function uploadRestaurantImage(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  const result = await apiRequest<{ url: string }>('/restaurant/uploads', { method: 'POST', body: formData });
  return result.url;
}


export function seedDefaultMenu() {
  return apiRequest<{
    created_categories: number;
    created_products: number;
    updated_categories: number;
    updated_products: number;
    total_default_categories: number;
    total_default_products: number;
  }>('/restaurant/menu/defaults', { method: 'POST' });
}

export function listProducts() { return apiRequest<Product[]>('/restaurant/products'); }
export function createProduct(payload: Partial<Product>) { return apiRequest<Product>('/restaurant/products', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateProduct(id: number, payload: Partial<Product>) { return apiRequest<Product>(`/restaurant/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deleteProduct(id: number) { return apiRequest<{ message: string }>(`/restaurant/products/${id}`, { method: 'DELETE' }); }
export function generateProductImage(id: number) { return apiRequest<{ url: string; prompt: string; product: Product }>(`/restaurant/products/${id}/generate-image`, { method: 'POST' }); }

export function listOrders(status?: string) { return apiRequest<Order[]>(`/orders${status ? `?status=${status}` : ''}`); }
export function updateOrderStatus(id: number, status: string, payload: { note?: string; estimated_preparation_minutes?: number | null } = {}) { return apiRequest<Order>(`/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, ...payload }) }); }
export function acceptOrder(id: number) { return apiRequest<Order>(`/orders/${id}/accept`, { method: 'POST' }); }
export function updateOrderReception(id: number, payload: { table_number?: number | null; customer_note?: string | null; staff_note?: string | null }) { return apiRequest<Order>(`/orders/${id}/reception`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function cancelOrder(id: number, reason: string) { return apiRequest<Order>(`/orders/${id}/cancel`, { method: 'PUT', body: JSON.stringify({ reason }) }); }
export function sendOrderToKitchen(id: number) { return apiRequest<Order>(`/orders/${id}/send-to-kitchen`, { method: 'POST' }); }
export function claimOrderForDelivery(id: number) { return apiRequest<Order>(`/orders/${id}/claim-delivery`, { method: 'POST' }); }
export function deliverWaiterOrder(id: number) { return apiRequest<Order>(`/orders/${id}/deliver`, { method: 'POST' }); }
export function listTableBills(includePaid = false) { return apiRequest<TableBill[]>(`/orders/table-bills${includePaid ? '?include_paid=true' : ''}`); }
export function updateTableBillPayment(tableNumber: number, payload: { payment_status: 'unpaid' | 'partial' | 'paid'; payment_method?: string | null; paid_amount?: string | number | null; note?: string | null }) { return apiRequest<TableBill>(`/orders/table-bills/${tableNumber}/payment`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deliverTableBill(tableNumber: number) { return apiRequest<TableBill>(`/orders/table-bills/${tableNumber}/deliver`, { method: 'POST' }); }
export function closeTableFromBill(tableNumber: number) { return apiRequest<{ message: string; table_number: number }>(`/orders/table-bills/${tableNumber}/close-table`, { method: 'POST' }); }

export function listEmployees() { return apiRequest<User[]>('/restaurant/employees'); }
export function createEmployee(payload: { name: string; username: string; password: string; email?: string | null; phone?: string | null; role: string; is_active?: boolean }) { return apiRequest<User>('/restaurant/employees', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateEmployee(id: number, payload: { name?: string; username?: string; password?: string; email?: string | null; phone?: string | null; role?: string; is_active?: boolean }) { return apiRequest<User>(`/restaurant/employees/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }

export function getTodayReport() { return apiRequest<{ orders_count: number; sales_total: string; statuses: Record<string, number> }>('/restaurant/reports/today'); }


export function listOptionGroups(productId?: number) { return apiRequest<OptionGroup[]>(`/restaurant/options/groups${productId ? `?product_id=${productId}` : ''}`); }
export function createOptionGroup(payload: { product_id: number; name_ar: string; name_en?: string | null; selection_type: string; is_required: boolean; min_select: number; max_select: number; sort_order?: number; is_active?: boolean; items?: Array<{ name_ar: string; name_en?: string | null; price_delta?: string | number; sort_order?: number; is_active?: boolean }> }) { return apiRequest<OptionGroup>('/restaurant/options/groups', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateOptionGroup(id: number, payload: Partial<OptionGroup>) { return apiRequest<OptionGroup>(`/restaurant/options/groups/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deleteOptionGroup(id: number, hard = false) { return apiRequest<{ message: string }>(`/restaurant/options/groups/${id}${hard ? '?hard=true' : ''}`, { method: 'DELETE' }); }
export function createOptionItem(groupId: number, payload: { name_ar: string; name_en?: string | null; price_delta?: string | number; sort_order?: number; is_active?: boolean }) { return apiRequest<OptionItem>(`/restaurant/options/groups/${groupId}/items`, { method: 'POST', body: JSON.stringify(payload) }); }
export function updateOptionItem(id: number, payload: Partial<OptionItem>) { return apiRequest<OptionItem>(`/restaurant/options/items/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deleteOptionItem(id: number, hard = false) { return apiRequest<{ message: string }>(`/restaurant/options/items/${id}${hard ? '?hard=true' : ''}`, { method: 'DELETE' }); }

export function listOffers(activeOnly = false) { return apiRequest<Offer[]>(`/restaurant/offers${activeOnly ? '?active_only=true' : ''}`); }
export function createOffer(payload: Partial<Offer>) { return apiRequest<Offer>('/restaurant/offers', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateOffer(id: number, payload: Partial<Offer>) { return apiRequest<Offer>(`/restaurant/offers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function deleteOffer(id: number, hard = false) { return apiRequest<{ message: string }>(`/restaurant/offers/${id}${hard ? '?hard=true' : ''}`, { method: 'DELETE' }); }

export function listComplaints(status?: string) { return apiRequest<Complaint[]>(`/restaurant/feedback${status ? `?status=${status}` : ''}`); }
export function createComplaint(payload: { order_number?: string | null; table_number?: number | null; customer_name?: string | null; customer_phone?: string | null; rating?: number | null; message: string; internal_note?: string | null }) { return apiRequest<Complaint>('/restaurant/feedback', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateComplaint(id: number, payload: { status?: string; internal_note?: string | null }) { return apiRequest<Complaint>(`/restaurant/feedback/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }


export function listServiceRequests(status?: string) { return apiRequest<Complaint[]>(`/restaurant/service-requests${status ? `?status=${status}` : ''}`); }
export function updateServiceRequest(id: number, payload: { status?: string; internal_note?: string | null; priority?: string | null }) { return apiRequest<Complaint>(`/restaurant/service-requests/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function claimServiceRequest(id: number) { return apiRequest<Complaint>(`/restaurant/service-requests/${id}/claim`, { method: 'POST' }); }
export function completeServiceRequest(id: number) { return apiRequest<Complaint>(`/restaurant/service-requests/${id}/complete`, { method: 'POST' }); }

export function getKitchenSummary() { return apiRequest<KitchenSummary>('/restaurant/kitchen/summary'); }
export function listKitchenShortages(status = 'active') { return apiRequest<KitchenShortage[]>(`/restaurant/kitchen/shortages?status=${status}`); }
export function createKitchenShortage(payload: { item_name: string; category?: string | null; unit?: string | null; current_quantity?: string | number | null; severity?: string; note?: string | null }) { return apiRequest<KitchenShortage>('/restaurant/kitchen/shortages', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateKitchenShortage(id: number, payload: { status?: string; severity?: string; note?: string | null; item_name?: string; category?: string | null; unit?: string | null; current_quantity?: string | number | null }) { return apiRequest<KitchenShortage>(`/restaurant/kitchen/shortages/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }

export function listTables() { return apiRequest<RestaurantTable[]>('/restaurant/tables'); }
export function createTable(payload: { number: number; name?: string | null; zone?: string | null; seats?: number; is_active?: boolean; is_reserved?: boolean }) { return apiRequest<RestaurantTable>('/restaurant/tables', { method: 'POST', body: JSON.stringify(payload) }); }
export function updateTable(id: number, payload: Partial<RestaurantTable>) { return apiRequest<RestaurantTable>(`/restaurant/tables/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
export function openTableLifecycle(id: number) { return apiRequest<RestaurantTable>(`/restaurant/tables/${id}/open`, { method: 'POST' }); }
export function closeTableLifecycle(id: number) { return apiRequest<RestaurantTable>(`/restaurant/tables/${id}/close`, { method: 'POST' }); }
export function regenerateTableQr(id: number) { return apiRequest<RestaurantTable>(`/restaurant/tables/${id}/regenerate-qr`, { method: 'POST' }); }
export function deactivateTable(id: number) { return apiRequest<{ message: string }>(`/restaurant/tables/${id}`, { method: 'DELETE' }); }


type ReportParams = { start_date?: string; end_date?: string; limit?: number };
function reportQuery(params: ReportParams = {}) {
  const search = new URLSearchParams();
  if (params.start_date) search.set('start_date', params.start_date);
  if (params.end_date) search.set('end_date', params.end_date);
  if (params.limit) search.set('limit', String(params.limit));
  const value = search.toString();
  return value ? `?${value}` : '';
}

export function getSalesReport(params: ReportParams = {}) { return apiRequest<SalesReport>(`/restaurant/reports/summary${reportQuery(params)}`); }
export function getTopProductsReport(params: ReportParams = {}) { return apiRequest<TopProductReport[]>(`/restaurant/reports/top-products${reportQuery(params)}`); }
export function getCategorySalesReport(params: ReportParams = {}) { return apiRequest<CategorySalesReport[]>(`/restaurant/reports/categories${reportQuery(params)}`); }
export function getHourlySalesReport(params: ReportParams = {}) { return apiRequest<HourlySalesReport[]>(`/restaurant/reports/hourly${reportQuery(params)}`); }
export function getDailySalesReport(params: ReportParams = {}) { return apiRequest<DailySalesReport[]>(`/restaurant/reports/daily${reportQuery(params)}`); }
export function getPerformanceReport(params: ReportParams = {}) { return apiRequest<PerformanceReport>(`/restaurant/reports/performance${reportQuery(params)}`); }
export function getServiceQualityReport(params: ReportParams = {}) { return apiRequest<ServiceQualityReport>(`/restaurant/reports/service-quality${reportQuery(params)}`); }
export function getOrderHistory(id: number) { return apiRequest<OrderStatusHistory[]>(`/orders/${id}/history`); }

export async function downloadOrdersCsv(params: ReportParams = {}) {
  const token = getToken();
  const response = await fetch(`${API_BASE_URL}/restaurant/reports/orders-export${reportQuery(params)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) throw new Error('CSV export failed');
  return response.blob();
}
