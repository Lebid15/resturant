'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

type ToastItem = {
  id: number;
  tone: ToastTone;
  title?: string;
  message: string;
};

type ToastInput = string | { title?: string; message: string };

type ToastContextValue = {
  show: (tone: ToastTone, input: ToastInput) => void;
  success: (input: ToastInput) => void;
  error: (input: ToastInput) => void;
  warning: (input: ToastInput) => void;
  info: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const toneClasses: Record<ToastTone, string> = {
  success: 'border-success/20 bg-success/10 text-success',
  error: 'border-danger/20 bg-danger/10 text-danger',
  warning: 'border-warning/25 bg-warning/10 text-warning',
  info: 'border-primary/20 bg-primary/10 text-primary',
};

const iconByTone: Record<ToastTone, 'check' | 'warning' | 'bell'> = {
  success: 'check',
  error: 'warning',
  warning: 'warning',
  info: 'bell',
};

function normalize(input: ToastInput) {
  return typeof input === 'string' ? { message: input } : input;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((tone: ToastTone, input: ToastInput) => {
    const normalized = normalize(input);
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((current) => [...current.slice(-3), { id, tone, ...normalized }]);
    window.setTimeout(() => remove(id), 4500);
  }, [remove]);

  const value = useMemo<ToastContextValue>(() => ({
    show,
    success: (input) => show('success', input),
    error: (input) => show('error', input),
    warning: (input) => show('warning', input),
    info: (input) => show('info', input),
  }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-[90] flex flex-col items-end gap-2 lg:top-5">
        {items.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto w-full max-w-md rounded-[1.35rem] border bg-card/96 p-3.5 shadow-[0_20px_60px_rgba(15,23,42,.18)] backdrop-blur-2xl ${toneClasses[item.tone]}`}
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-background/70">
                <Icon name={iconByTone[item.tone]} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                {item.title ? <p className="text-sm font-black text-foreground">{item.title}</p> : null}
                <p className="text-sm font-bold leading-6 text-muted">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(item.id)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border bg-background/60 text-muted transition hover:bg-background hover:text-foreground"
                aria-label="Dismiss notification"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
