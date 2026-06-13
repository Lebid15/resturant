import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'ghost' | 'danger' | 'success' | 'warning';
}

const variants = {
  primary: 'bg-primary text-white shadow-lg shadow-primary/20 hover:-translate-y-0.5 hover:opacity-95',
  ghost: 'border border-border bg-card/60 text-foreground hover:bg-background/70',
  danger: 'bg-danger text-white hover:-translate-y-0.5 hover:opacity-95',
  success: 'bg-success text-white hover:-translate-y-0.5 hover:opacity-95',
  warning: 'bg-warning text-white hover:-translate-y-0.5 hover:opacity-95',
};

export function Button({ children, variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
