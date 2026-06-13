'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { getDictionary, type Dictionary } from '@/i18n/get-dictionary';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { getDirection, type Locale } from '@/i18n/config';

type Theme = 'light' | 'dark';
interface AppContextValue {
  locale: Locale;
  direction: 'rtl' | 'ltr';
  dictionary: Dictionary;
  setLocale: (locale: Locale) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ar');
  const [theme, setThemeState] = useState<Theme>('light');

  useEffect(() => {
    const storedLocale = (localStorage.getItem('locale') as Locale | null) ?? 'ar';
    const storedTheme = (localStorage.getItem('theme') as Theme | null) ?? 'light';
    setLocaleState(storedLocale);
    setThemeState(storedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = getDirection(locale);
    document.documentElement.dataset.theme = theme;
  }, [locale, theme]);

  const value = useMemo<AppContextValue>(() => ({
    locale,
    direction: getDirection(locale),
    dictionary: getDictionary(locale),
    setLocale: (next) => { localStorage.setItem('locale', next); setLocaleState(next); },
    theme,
    setTheme: (next) => { localStorage.setItem('theme', next); setThemeState(next); }
  }), [locale, theme]);

  return (
    <AppContext.Provider value={value}>
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProviders');
  return ctx;
}
