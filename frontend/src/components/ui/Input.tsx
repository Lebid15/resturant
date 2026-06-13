import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> { label?: string; hint?: string; }
export function Input({ label, hint, className = '', ...props }: InputProps) {
  return (
    <label className="grid gap-2 text-sm font-black">
      {label ? <span>{label}</span> : null}
      <input className={`input-modern ${className}`} {...props} />
      {hint ? <span className="text-xs font-bold text-muted">{hint}</span> : null}
    </label>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> { label?: string; hint?: string; }
export function Textarea({ label, hint, className = '', ...props }: TextareaProps) {
  return (
    <label className="grid gap-2 text-sm font-black">
      {label ? <span>{label}</span> : null}
      <textarea className={`input-modern min-h-28 resize-y ${className}`} {...props} />
      {hint ? <span className="text-xs font-bold text-muted">{hint}</span> : null}
    </label>
  );
}
