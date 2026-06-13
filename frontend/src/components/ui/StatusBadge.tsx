'use client';

import { Badge } from './Badge';
import { useApp } from '@/components/providers/AppProviders';
import { getOrderStatusLabel, getOrderStatusTone } from '@/config/dashboardCore';

export function StatusBadge({ status, type = 'order' }: { status: string | boolean; type?: 'order' | 'active' | 'available' | 'custom' }) {
  const { locale, dictionary } = useApp();

  if (type === 'active') {
    return <Badge tone={status ? 'success' : 'danger'}>{status ? dictionary.common.visible : dictionary.common.hidden}</Badge>;
  }

  if (type === 'available') {
    return <Badge tone={status ? 'success' : 'danger'}>{status ? dictionary.common.available : dictionary.common.unavailable}</Badge>;
  }

  return <Badge tone={getOrderStatusTone(String(status))}>{getOrderStatusLabel(String(status), locale)}</Badge>;
}
