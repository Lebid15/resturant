'use client';
import { useState } from 'react';
import { useApp } from '@/components/providers/AppProviders';
import { assetUrl } from '@/lib/format';
import { uploadRestaurantImage } from '@/services/restaurant';

export function ImageUploader({
  label,
  value,
  onChange,
  required = false,
  hint,
  height = 'h-44',
}: {
  label: string;
  value?: string | null;
  onChange: (url: string) => void;
  required?: boolean;
  hint?: string;
  height?: string;
}) {
  const { dictionary: t } = useApp();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file?: File) {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const url = await uploadRestaurantImage(file);
      onChange(url);
    } catch (err: any) {
      setError(err?.message || t.uploader.uploadError);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-2 text-sm font-black">
      <div className="flex items-center justify-between gap-2">
        <span>{label}{required ? <span className="text-danger"> *</span> : null}</span>
        {uploading ? <span className="text-xs text-primary">{t.uploader.uploading}</span> : null}
      </div>

      <label className={`group relative grid ${height} cursor-pointer place-items-center overflow-hidden rounded-3xl border border-dashed border-border bg-background/50 transition hover:border-primary`}>
        {value ? (
          <img src={assetUrl(value)} alt={label} className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-2xl">📷</div>
            <p className="font-black">{t.uploader.uploadImage}</p>
            <p className="mt-1 text-xs font-bold text-muted">{t.uploader.chooseFromDevice}</p>
          </div>
        )}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-center rounded-2xl bg-black/45 px-3 py-2 text-xs font-black text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
          {value ? t.uploader.changeImage : t.uploader.chooseImage}
        </div>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
      </label>

      <p className="text-xs font-bold leading-6 text-muted">{hint || t.uploader.defaultHint}</p>
      {error ? <p className="text-xs font-black text-danger">{error}</p> : null}
      {value ? (
        <button type="button" onClick={() => onChange('')} className="w-max text-xs font-black text-danger">
          {t.uploader.deleteImage}
        </button>
      ) : null}
    </div>
  );
}
