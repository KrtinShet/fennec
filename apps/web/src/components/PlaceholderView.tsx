export function PlaceholderView({ name }: { name: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <p className="text-sm text-zinc-500">{name} view coming soon</p>
    </div>
  );
}
