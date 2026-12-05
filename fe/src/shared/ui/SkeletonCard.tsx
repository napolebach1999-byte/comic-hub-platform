type SkeletonCardProps = {
  compact?: boolean;
};

export function SkeletonCard({ compact = false }: SkeletonCardProps) {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-lg border bg-card">
      <div className="aspect-[2/3] motion-safe:animate-pulse bg-muted" />
      <div className={compact ? "space-y-2 p-2" : "space-y-3 p-3"}>
        <div className="h-4 w-full motion-safe:animate-pulse rounded bg-muted" />
        <div className="h-3 w-2/3 motion-safe:animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 motion-safe:animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
