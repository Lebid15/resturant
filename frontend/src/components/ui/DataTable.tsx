'use client';
import type { ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProviders';
import { Card } from './Card';

export interface Column<T> { key: string; label: string; render: (row: T) => ReactNode; }
export function DataTable<T>({ columns, data, empty }: { columns: Column<T>[]; data: T[]; empty?: string }) {
  const { dictionary: t } = useApp();
  return <Card><div className="overflow-x-auto"><table className="w-full border-collapse text-sm"><thead><tr className="border-b border-border text-muted">{columns.map((c) => <th key={c.key} className="whitespace-nowrap p-3 text-start font-black">{c.label}</th>)}</tr></thead><tbody>{data.map((row, index) => <tr key={index} className="border-b border-border last:border-b-0">{columns.map((c) => <td key={c.key} className="whitespace-nowrap p-3 align-middle">{c.render(row)}</td>)}</tr>)}{data.length === 0 ? <tr><td colSpan={columns.length} className="p-8 text-center text-muted">{empty || t.dashboardUi.noData}</td></tr> : null}</tbody></table></div></Card>;
}
