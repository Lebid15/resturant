export interface Restaurant {
  id: number;
  name: string;
  slug: string;
  logo_url?: string | null;
  cover_image_url?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  description?: string | null;
  primary_color: string;
  secondary_color?: string;
  default_locale?: string;
  timezone?: string;
  theme_mode?: string;
  currency?: string;
  is_active: boolean;
  is_open: boolean;
  allow_public_orders?: boolean;
  public_order_mode?: 'menu_only' | 'reception_approval' | 'direct_to_kitchen';
  require_staff_acceptance?: boolean;
  enable_kitchen_screen?: boolean;
  enable_waiter_screen?: boolean;
  enable_kitchen_printing?: boolean;
  enable_table_reservations?: boolean;
  enable_reservation_preorder?: boolean;
  enable_outside_orders?: boolean;
  require_online_payment_for_reservations?: boolean;
  receipt_header?: string | null;
  receipt_footer?: string | null;
  receipt_show_logo?: boolean;
  qr_public_base_url?: string | null;
  qr_print_note?: string | null;
  qr_show_table_name?: boolean;
  tables_count: number;
  subscription_status: string;
}

export interface Category {
  id: number;
  restaurant_id: number;
  name_ar: string;
  name_en?: string | null;
  image_url?: string | null;
  icon?: string | null;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  products_count?: number;
}

export interface Product {
  id: number;
  restaurant_id: number;
  category_id: number;
  sku?: string | null;
  name_ar: string;
  name_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  image_url?: string | null;
  price: string;
  discount_price?: string | null;
  calories?: number | null;
  preparation_minutes?: number | null;
  kitchen_station?: string;
  tags?: string | null;
  allergens?: string | null;
  is_available: boolean;
  is_featured: boolean;
  is_active?: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface OptionItem {
  id: number;
  option_group_id: number;
  name_ar: string;
  name_en?: string | null;
  price_delta: string;
  sort_order: number;
  is_active: boolean;
}

export interface OptionGroup {
  id: number;
  restaurant_id: number;
  product_id: number;
  name_ar: string;
  name_en?: string | null;
  selection_type: 'single' | 'multiple';
  is_required: boolean;
  min_select: number;
  max_select: number;
  sort_order: number;
  is_active: boolean;
  items: OptionItem[];
}

export interface RestaurantTable {
  id: number;
  restaurant_id: number;
  number: number;
  name?: string | null;
  zone?: string | null;
  seats: number;
  qr_token: string;
  is_active: boolean;
  is_reserved: boolean;
  opened_by_user_id?: number | null;
  opened_at?: string | null;
  bill_delivered_by_user_id?: number | null;
  bill_delivered_at?: string | null;
  closed_by_user_id?: number | null;
  closed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface User {
  id: number;
  restaurant_id: number | null;
  name: string;
  username: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  is_active: boolean;
  last_login_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Plan { id: number; name_ar: string; name_en?: string | null; price: string; duration_days: number; features?: string | null; max_products: number; max_staff: number; is_active: boolean; created_at?: string; updated_at?: string; }
export interface Subscription { id: number; restaurant_id: number; plan_id: number; start_date: string; end_date: string; status: string; created_at?: string; updated_at?: string; }
export interface RestaurantSubscriptionStatus { subscription_id?: number | null; status: string; start_date?: string | null; end_date?: string | null; days_remaining?: number | null; is_expired: boolean; is_expiring_soon: boolean; plan?: Plan | null; }
export interface OrderItemOption { id: number; option_group_name_snapshot: string; option_name_snapshot: string; option_price_snapshot: string; }
export interface OrderItem { id: number; product_name_snapshot: string; unit_price_snapshot: string; quantity: number; total_price: string; note?: string | null; options: OrderItemOption[]; }
export interface Order { id: number; restaurant_id: number; order_number: string; table_number: number; status: string; subtotal: string; service_amount?: string; tax_amount?: string; discount_amount?: string; total: string; payment_status?: string; payment_method?: string | null; paid_amount?: string; payment_note?: string | null; paid_at?: string | null; closed_at?: string | null; customer_note?: string | null; staff_note?: string | null; accepted_by_user_id?: number | null; sent_to_kitchen_by_user_id?: number | null; cancelled_by_user_id?: number | null; waiter_claimed_by_user_id?: number | null; delivered_by_user_id?: number | null; cancellation_reason?: string | null; estimated_preparation_minutes?: number | null; accepted_at?: string | null; sent_to_kitchen_at?: string | null; prepared_at?: string | null; delivered_at?: string | null; waiter_claimed_at?: string | null; cancelled_at?: string | null; created_at: string; updated_at: string; items: OrderItem[]; }

export interface TableBillOrder { id: number; order_number: string; status: string; total: string; payment_status: string; payment_method?: string | null; paid_amount: string; created_at: string; items?: OrderItem[]; }
export interface TableBill { table_number: number; orders_count: number; unpaid_orders_count: number; total_amount: string; paid_amount: string; remaining_amount: string; payment_status: string; payment_method?: string | null; last_order_at?: string | null; order_ids: number[]; orders: TableBillOrder[]; }

export interface Offer {
  id: number;
  restaurant_id?: number;
  title_ar: string;
  title_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  image_url?: string | null;
  type: 'product' | 'category' | 'combo' | 'general';
  discount_type: 'percentage' | 'fixed' | 'new_price';
  discount_value: string;
  target_product_id?: number | null;
  target_category_id?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
  show_banner: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Complaint {
  id: number;
  restaurant_id?: number;
  order_id?: number | null;
  order_number?: string;
  table_number?: number | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  rating?: number | null;
  type?: string;
  service_code?: string | null;
  priority?: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved' | 'archived';
  internal_note?: string | null;
  assigned_to_user_id?: number | null;
  assigned_at?: string | null;
  completed_by_user_id?: number | null;
  completed_at?: string | null;
  created_at: string;
  updated_at?: string;
}
export interface ReportLatestOrder { id: number; order_number: string; table_number: number; status: string; total: string; created_at: string; }
export interface ReportTableRow { table_number: number; orders_count: number; sales_total: string; }
export interface SalesReport { date_from: string; date_to: string; orders_count: number; active_count: number; completed_count: number; cancelled_count: number; sales_total: string; subtotal: string; service_amount: string; tax_amount: string; discount_amount: string; average_order: string; statuses: Record<string, number>; tables: ReportTableRow[]; latest_orders: ReportLatestOrder[]; }
export interface TopProductReport { product_id?: number | null; name: string; quantity: number; orders_count: number; sales_total: string; }
export interface CategorySalesReport { category_id: number; name_ar: string; name_en?: string | null; quantity: number; orders_count: number; sales_total: string; }
export interface HourlySalesReport { hour: number; orders_count: number; sales_total: string; }
export interface DailySalesReport { date: string; orders_count: number; sales_total: string; }
export interface OrderStatusHistory { id: number; user_id?: number | null; from_status?: string | null; to_status: string; note?: string | null; created_at: string; }

export interface PerformanceStaffActivity { user_id?: number | null; name: string; role: string; accepted_count: number; sent_to_kitchen_count: number; prepared_count: number; delivered_count: number; cancelled_count: number; actions_count: number; }
export interface PerformanceCancellationReason { reason: string; count: number; }
export interface PerformanceDelayedOrder { order_id: number; order_number: string; table_number: number; status: string; delay_minutes: number; elapsed_minutes: number; expected_minutes: number; created_at: string; }
export interface PerformanceReport {
  date_from: string;
  date_to: string;
  summary: { orders_count: number; sent_to_kitchen_count: number; prepared_count: number; delivered_count: number; cancelled_count: number; overdue_count: number; avg_accept_minutes: number; avg_kitchen_minutes: number; avg_waiter_minutes: number; avg_total_minutes: number; };
  kitchen_performance: { prepared_count: number; average_minutes: number; fastest_minutes: number; slowest_minutes: number; overdue_count: number; };
  waiter_performance: { delivered_count: number; average_minutes: number; fastest_minutes: number; slowest_minutes: number; };
  staff_activity: PerformanceStaffActivity[];
  cancellation_reasons: PerformanceCancellationReason[];
  delayed_orders: PerformanceDelayedOrder[];
}

export interface KitchenShortage { id: number; restaurant_id: number; created_by_user_id?: number | null; resolved_by_user_id?: number | null; item_name: string; category?: string | null; unit?: string | null; current_quantity?: string | null; severity: 'normal' | 'high' | 'critical' | string; status: 'open' | 'in_progress' | 'resolved' | 'ignored' | string; note?: string | null; resolved_at?: string | null; created_at: string; updated_at?: string; }
export interface KitchenAllDayItem { station: string; product_id?: number | null; name: string; quantity: number; orders_count: number; oldest_order_at?: string | null; }
export interface KitchenStationSummary { station: string; label: string; orders_count: number; items_count: number; pieces_count: number; overdue_count: number; }
export interface KitchenSummary { active_orders_count: number; preparing_count: number; waiting_count: number; overdue_count: number; stations: KitchenStationSummary[]; all_day: KitchenAllDayItem[]; }


export interface PlatformSettings { ai_image_generation_enabled: boolean; ai_image_provider: string; openai_image_configured: boolean; }

export interface PlatformMetrics {
  restaurants_count: number;
  active_restaurants: number;
  inactive_restaurants: number;
  open_restaurants: number;
  closed_restaurants: number;
  orders_count: number;
  orders_today: number;
  active_orders: number;
  active_subscriptions: number;
  expiring_soon_subscriptions: number;
  expired_subscriptions: number;
  suspended_subscriptions: number;
  trial_restaurants: number;
  plans_count: number;
  open_notes: number;
}
export interface PlatformRestaurantOverview {
  restaurant_id: number;
  name: string;
  slug: string;
  is_active: boolean;
  is_open: boolean;
  subscription_status: string;
  plan_name_ar?: string | null;
  plan_name_en?: string | null;
  subscription_end_date?: string | null;
  subscription_days_remaining?: number | null;
  orders_today: number;
  total_orders: number;
  active_orders: number;
  products_count: number;
  staff_count: number;
  tables_count: number;
  last_order_at?: string | null;
  last_activity_at?: string | null;
  last_note?: string | null;
  needs_attention: boolean;
  attention_reason?: string | null;
}
export interface PlatformSubscriptionAlert {
  subscription_id: number;
  restaurant_id: number;
  restaurant_name: string;
  plan_name_ar?: string | null;
  plan_name_en?: string | null;
  status: string;
  end_date: string;
  days_remaining: number;
  severity: 'warning' | 'danger' | string;
}
export interface PlatformRestaurantNote {
  id: number;
  restaurant_id: number;
  created_by_user_id?: number | null;
  title?: string | null;
  note: string;
  priority: 'normal' | 'high' | 'critical' | string;
  status: 'open' | 'in_progress' | 'resolved' | 'archived' | string;
  follow_up_at?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at?: string;
}
export interface PlatformDashboard {
  metrics: PlatformMetrics;
  restaurants: PlatformRestaurantOverview[];
  subscription_alerts: PlatformSubscriptionAlert[];
  recent_notes: PlatformRestaurantNote[];
  subscriptions_by_status: Record<string, number>;
}

export interface OwnerDashboardRecommendation {
  code: string;
  severity: 'normal' | 'high' | 'critical' | string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  action_url?: string | null;
}
export interface OwnerDashboardShortageSummary {
  id: number;
  item_name: string;
  category?: string | null;
  unit?: string | null;
  current_quantity?: string | null;
  severity: string;
  status: string;
  created_at: string;
}
export interface OwnerDashboardSummary {
  generated_at: string;
  operations: {
    orders_today: number;
    revenue_today: string;
    active_orders: number;
    overdue_orders: number;
    delivered_today: number;
    cancelled_today: number;
    cancellation_rate: number;
    average_order: string;
  };
  service: {
    open_service_requests: number;
    open_complaints: number;
    average_rating?: number | null;
  };
  menu_quality: {
    score: number;
    categories_total: number;
    categories_active: number;
    categories_without_image: number;
    empty_categories: number;
    products_total: number;
    products_available: number;
    products_unavailable: number;
    products_without_image: number;
    products_without_description: number;
    products_without_english: number;
    products_without_preparation: number;
    products_without_station: number;
    featured_products: number;
  };
  inventory: {
    open_shortages: number;
    critical_shortages: number;
    latest_shortages: OwnerDashboardShortageSummary[];
  };
  resources: {
    tables_total: number;
    active_tables: number;
    staff_count: number;
  };
  subscription: {
    status: string;
    is_active: boolean;
    is_expired: boolean;
    days_remaining?: number | null;
    plan_name_ar?: string | null;
    plan_name_en?: string | null;
  };
  top_products: TopProductReport[];
  recommendations: OwnerDashboardRecommendation[];
}


export interface QualityCountRow { count: number; }
export interface ServiceQualityStatusRow extends QualityCountRow { status: string; }
export interface ServiceQualityCodeRow extends QualityCountRow { code: string; }
export interface ServiceQualityPriorityRow extends QualityCountRow { priority: string; }
export interface ServiceQualityTableCountRow extends QualityCountRow { table_number: number; }
export interface ServiceQualityDelayedProduct { product_id?: number | null; name: string; quantity: number; delayed_orders_count: number; total_delay_minutes: number; average_delay_minutes: number; }
export interface ServiceQualityTableRow { table_number: number; orders_count: number; delayed_orders_count: number; service_requests_count: number; complaints_count: number; average_rating?: number | null; quality_score: number; }
export interface ServiceQualityLatestComplaint { id: number; table_number?: number | null; rating?: number | null; status: string; priority: string; message: string; created_at: string; }
export interface ServiceQualityReport {
  date_from: string;
  date_to: string;
  summary: {
    quality_score: number;
    orders_count: number;
    delayed_orders_count: number;
    service_requests_count: number;
    open_service_requests_count: number;
    complaints_count: number;
    open_complaints_count: number;
    average_rating?: number | null;
  };
  service_requests: {
    by_status: ServiceQualityStatusRow[];
    by_code: ServiceQualityCodeRow[];
    by_priority: ServiceQualityPriorityRow[];
    top_tables: ServiceQualityTableCountRow[];
  };
  complaints: {
    by_status: ServiceQualityStatusRow[];
    top_tables: ServiceQualityTableCountRow[];
    latest: ServiceQualityLatestComplaint[];
  };
  delayed_products: ServiceQualityDelayedProduct[];
  table_quality: ServiceQualityTableRow[];
}
