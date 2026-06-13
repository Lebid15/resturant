'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useApp } from '@/components/providers/AppProviders';

export default function HomePage() {
  const { dictionary: t } = useApp();
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <Card className="max-w-2xl text-center">
        <h1 className="text-4xl font-black">{t.app.name}</h1>
        <p className="mt-4 text-muted">{t.app.tagline}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/login"><Button>{t.auth.login}</Button></Link>
          <Link href="/menu/demo"><Button variant="ghost">{t.dashboardPage.publicMenu}</Button></Link>
        </div>
      </Card>
    </main>
  );
}
