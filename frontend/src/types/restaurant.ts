export interface Restaurant {
  id: number;
  name: string;
  slug: string;
  logo_url?: string | null;
  cover_image_url?: string | null;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
  primary_color: string;
  is_active: boolean;
  is_open: boolean;
  tables_count: number;
  subscription_status: string;
}
