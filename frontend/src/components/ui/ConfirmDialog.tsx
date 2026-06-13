'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

type ConfirmTone = 'primary' | 'warning' | 'danger';

type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
};

type PendingConfirm = ConfirmOptions & {
  resolve: (value: boolean) => void;
};

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

const toneClass: Record<ConfirmTone, string> = {
  primary: 'border-primary/20 bg-primary/10 text-primary',
  warning: 'border-warning/25 bg-warning/10 text-warning',
  danger: 'border-danger/25 bg-danger/10 text-danger',
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    setPending({ ...options, tone: options.tone ?? 'primary', resolve });
  }), []);

  const close = useCallback((value: boolean) => {
    setPending((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pending) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [close, pending]);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {pending ? (
        <div className="fixed inset-0 z-[85] grid place-items-center bg-black/35 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_24px_80px_rgba(15,23,42,.28)]">
            <div className="p-5">
              <div className="mb-4 flex items-start gap-3">
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border ${toneClass[pending.tone ?? 'primary']}`}>
                  <Icon name={pending.tone === 'danger' ? 'warning' : 'shield'} className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-black tracking-tight">{pending.title}</h3>
                  {pending.message ? <p className="mt-2 text-sm font-bold leading-7 text-muted">{pending.message}</p> : null}
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => close(false)}>{pending.cancelLabel ?? 'Cancel'}</Button>
                <Button type="button" variant={pending.tone === 'danger' ? 'danger' : pending.tone === 'warning' ? 'warning' : 'primary'} onClick={() => close(true)}>{pending.confirmLabel ?? 'Confirm'}</Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside ConfirmProvider');
  return context;
}
