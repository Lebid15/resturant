export function SmartEmpty({ title, description, icon = '✨' }: { title: string; description: string; icon?: string }) {
  return (
    <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-background/45 p-8 text-center">
      <div className="mb-3 grid h-16 w-16 place-items-center rounded-3xl bg-primary/15 text-3xl">{icon}</div>
      <p className="text-lg font-black">{title}</p>
      <p className="mt-2 max-w-md text-sm font-bold leading-7 text-muted">{description}</p>
    </div>
  );
}
