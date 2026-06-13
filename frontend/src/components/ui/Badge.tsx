import type { ReactNode } from 'react';
const tones = {
  neutral: 'bg-muted/10 text-foreground ring-muted/20',
  success: 'bg-success/12 text-success ring-success/25',
  warning: 'bg-warning/12 text-warning ring-warning/25',
  danger: 'bg-danger/12 text-danger ring-danger/25',
  primary: 'bg-primary/12 text-primary ring-primary/25',
};
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: keyof typeof tones }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-black ring-1 ${tones[tone]}`}>{children}</span>;
}
