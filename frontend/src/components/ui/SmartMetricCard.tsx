import { Card } from './Card';
import { Icon, isIconName, type IconName } from './Icon';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
const barTone: Record<Tone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-muted',
};

export function SmartMetricCard({ title, value, hint, icon, tone = 'primary' }: { title: string; value: string | number; hint?: string; icon: IconName | string; tone?: Tone }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute -left-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-black text-muted">{title}</p>
          <p className="mt-3 text-3xl font-black tracking-tight">{value}</p>
          {hint ? <p className="mt-2 text-xs font-bold leading-6 text-muted">{hint}</p> : null}
        </div>
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary shadow-inner shadow-white/10">{isIconName(icon) ? <Icon name={icon} className="h-7 w-7" /> : <span className="text-3xl">{icon}</span>}</div>
      </div>
      <div className={`relative mt-5 h-1.5 rounded-full ${barTone[tone]}`} />
    </Card>
  );
}
