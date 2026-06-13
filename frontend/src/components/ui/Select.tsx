import type { SelectHTMLAttributes } from 'react';
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { label?: string; hint?: string; options: { value: string; label: string }[]; }
export function Select({ label, hint, options, className = '', ...props }: SelectProps) {
  return (
    <label className="grid gap-2 text-sm font-black">
      {label ? <span>{label}</span> : null}
      <select className={`input-modern ${className}`} {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint ? <span className="text-xs font-bold text-muted">{hint}</span> : null}
    </label>
  );
}
