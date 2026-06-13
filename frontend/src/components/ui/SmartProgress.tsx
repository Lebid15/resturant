export function SmartProgress({ label, value, tone = 'bg-primary' }: { label: string; value: number; tone?: string }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-black">
        <span>{label}</span>
        <span className="text-muted">{width}%</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-background">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
