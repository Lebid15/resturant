'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useApp } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/Toast';
import { adminNav } from '@/lib/nav';
import { getPlatformSettings, updatePlatformSettings } from '@/services/platform';
import type { PlatformSettings } from '@/types/entities';

export default function PlatformSettingsPage() {
  const { dictionary: t } = useApp();
  const p = t.platformPages;
  const toast = useToast();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [saving, setSaving] = useState(false);

  async function refresh() {
    try {
      setSettings(await getPlatformSettings());
    } catch {
      toast.error(p.loadError);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function toggleAiImages() {
    if (!settings) return;
    setSaving(true);
    try {
      const updated = await updatePlatformSettings({ ai_image_generation_enabled: !settings.ai_image_generation_enabled });
      setSettings(updated);
      toast.success(p.saved);
    } catch {
      toast.error(p.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={p.settingsTitle} navItems={adminNav}>
      <div className="grid gap-5">
        <Card className="border border-primary/15 bg-card/80">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-black">{p.aiSettings}</h2>
                {settings ? <Badge tone={settings.ai_image_generation_enabled ? 'success' : 'neutral'}>{settings.ai_image_generation_enabled ? p.visible : p.hidden}</Badge> : null}
              </div>
              <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-muted">{p.aiHint}</p>
            </div>
            <Button type="button" onClick={toggleAiImages} disabled={!settings || saving} variant={settings?.ai_image_generation_enabled ? 'warning' : 'success'}>
              {saving ? t.common.saving : settings?.ai_image_generation_enabled ? p.hideAiButton : p.showAiButton}
            </Button>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card><p className="text-sm font-black text-muted">{p.aiProvider}</p><p className="mt-2 text-3xl font-black">{settings?.ai_image_provider ?? 'OpenAI'}</p></Card>
          <Card><p className="text-sm font-black text-muted">{p.openaiKey}</p><p className="mt-2 text-3xl font-black">{settings?.openai_image_configured ? p.configured : p.notConfigured}</p></Card>
          <Card><p className="text-sm font-black text-muted">{p.featureMode}</p><p className="mt-2 text-3xl font-black">{settings?.ai_image_generation_enabled ? p.visible : p.hidden}</p></Card>
        </div>
      </div>
    </AppShell>
  );
}
