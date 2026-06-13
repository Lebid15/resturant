import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const toneClass: Record<Tone, string> = {
  primary: 'border-primary/15 bg-primary/10 text-primary',
  success: 'border-success/15 bg-success/10 text-success',
  warning: 'border-warning/20 bg-warning/10 text-warning',
  danger: 'border-danger/20 bg-danger/10 text-danger',
  neutral: 'border-border bg-background/45 text-muted',
};

export function PageSection({ icon, title, description, children, actions }: { icon: IconName; title: string; description?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[1.7rem] border border-border bg-card/86 p-4 shadow-[0_18px_55px_rgba(15,23,42,.08)] backdrop-blur-2xl lg:p-5">
      <div className="pointer-events-none absolute -top-20 end-6 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mb-5 flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-primary/15 bg-primary/10 text-primary shadow-sm">
            <Icon name={icon} className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-black tracking-tight lg:text-2xl">{title}</h2>
            {description ? <p className="mt-1 text-sm font-bold leading-6 text-muted">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="relative">{children}</div>
    </section>
  );
}

export function InfoPill({ label, value, tone = 'neutral', dir }: { label: string; value: ReactNode; tone?: Tone; dir?: 'rtl' | 'ltr' }) {
  return (
    <div className={`rounded-2xl border px-3 py-2.5 text-center shadow-sm ${toneClass[tone]}`}>
      <p className="text-[11px] font-black opacity-80">{label}</p>
      <p className="mt-1 truncate text-sm font-black text-foreground" dir={dir}>{value}</p>
    </div>
  );
}

export function StatusMessage({ type, text }: { type: 'success' | 'error' | ''; text: string }) {
  if (!text) return null;
  return (
    <div className={`rounded-2xl border px-4 py-3 text-sm font-black ${type === 'error' ? 'border-danger/25 bg-danger/10 text-danger' : 'border-success/25 bg-success/10 text-success'}`}>
      {text}
    </div>
  );
}
