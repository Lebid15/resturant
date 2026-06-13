'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getMe, login } from '@/services/auth';
import { ROLE_HOME } from '@/lib/permissions';

export default function LoginPage() {
  const router = useRouter();
  const { dictionary: t, locale, setLocale, theme, setTheme } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(username.trim(), password);
      const me = await getMe();
      router.push(ROLE_HOME[me.role]);
    } catch {
      setError(t.auth.loginError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-background p-4 text-foreground sm:p-6 lg:p-8">
      <div className="pointer-events-none absolute -top-32 end-10 h-96 w-96 rounded-full bg-primary/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 start-0 h-[30rem] w-[30rem] rounded-full bg-success/15 blur-3xl" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/35 to-transparent dark:from-white/5" />

      <div className="relative mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-7xl items-center gap-6 lg:grid-cols-[1.08fr_.92fr]">
        <section className="hidden overflow-hidden rounded-[2.3rem] border border-border bg-card/70 p-8 shadow-2xl backdrop-blur-xl lg:block">
          <div className="relative min-h-[620px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-slate-900 to-slate-950 p-8 text-white">
            <div className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 start-12 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl" />

            <div className="relative flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-[1.4rem] bg-white/15 shadow-2xl ring-1 ring-white/20 backdrop-blur">
                <Icon name="utensils" className="h-8 w-8" />
              </div>
              <div>
                <p className="text-sm font-black text-white/65">{t.app.restaurantSystem}</p>
                <h1 className="text-3xl font-black tracking-tight">{t.app.name}</h1>
              </div>
            </div>

            <div className="relative mt-20 max-w-xl">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 text-sm font-black ring-1 ring-white/15 backdrop-blur">
                <Icon name="shield" className="h-4 w-4" />
                {t.auth.secureAccess}
              </p>
              <h2 className="text-5xl font-black leading-tight tracking-tight xl:text-6xl">{t.auth.welcomeTitle}</h2>
              <p className="mt-5 max-w-lg text-lg font-bold leading-9 text-white/72">{t.auth.welcomeSubtitle}</p>
            </div>

            <div className="relative mt-16 grid gap-4 sm:grid-cols-3">
              {[
                { icon: 'orders' as const, label: t.auth.liveOrders },
                { icon: 'products' as const, label: t.auth.manageMenu },
                { icon: 'analytics' as const, label: t.auth.smartReports },
              ].map((item) => (
                <div key={item.label} className="rounded-[1.5rem] border border-white/15 bg-white/10 p-4 shadow-xl backdrop-blur">
                  <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
                    <Icon name={item.icon} className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-black leading-6 text-white/82">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 lg:hidden">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/25">
                <Icon name="utensils" className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-black text-muted">{t.app.shortName}</p>
                <h1 className="text-lg font-black">{t.app.restaurantSystem}</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
                className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border bg-card/70 px-4 text-sm font-black shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <Icon name="globe" className="h-4 w-4" />
                {t.common.language}
              </button>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-card/70 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
                aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
                title={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-[2.2rem] border border-border bg-card/85 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
            <div className="mb-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-xs font-black text-primary ring-1 ring-primary/15">
                <Icon name="shield" className="h-4 w-4" />
                {t.auth.loginBadge}
              </div>
              <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{t.auth.loginTitle}</h2>
              <p className="mt-3 text-sm font-bold leading-7 text-muted">{t.auth.loginSubtitle}</p>
            </div>

            <form onSubmit={submit} className="grid gap-4">
              <label className="grid gap-2 text-sm font-black">
                <span>{t.auth.username}</span>
                <div className="group relative">
                  <span className="pointer-events-none absolute end-4 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-2xl bg-primary/10 text-primary transition group-focus-within:bg-primary group-focus-within:text-white">
                    <Icon name="user" className="h-4 w-4" />
                  </span>
                  <input
                    className="input-modern pe-16"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    autoComplete="username"
                    required
                  />
                </div>
              </label>

              <label className="grid gap-2 text-sm font-black">
                <span>{t.auth.password}</span>
                <div className="group relative">
                  <span className="pointer-events-none absolute end-4 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-2xl bg-primary/10 text-primary transition group-focus-within:bg-primary group-focus-within:text-white">
                    <Icon name="shield" className="h-4 w-4" />
                  </span>
                  <input
                    className="input-modern pe-28"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute start-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-2xl border border-border bg-card/80 text-muted shadow-sm transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    title={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                  </button>
                </div>
              </label>

              {error ? (
                <div className="rounded-2xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm font-black text-danger">
                  {error}
                </div>
              ) : null}
              <Button disabled={loading} className="min-h-12 text-base">
                {loading ? t.auth.loggingIn : t.auth.loginButton}
              </Button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
