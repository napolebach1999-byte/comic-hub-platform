type LoadingSpinnerProps = {
  label?: string;
};

export function LoadingSpinner({ label = "Đang tải…" }: LoadingSpinnerProps) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 rounded-lg border p-6 text-sm text-muted-foreground">
      <span className="size-4 motion-safe:animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary" />
      <span>{label}</span>
    </div>
  );
}
