import type { ReactNode } from 'react';
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`glass-card rounded-[1.35rem] p-5 ${className}`}>{children}</section>;
}
