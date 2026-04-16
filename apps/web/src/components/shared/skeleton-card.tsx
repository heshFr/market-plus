import { cn } from "@/lib/utils";

interface SkeletonCardProps {
  className?: string;
  lines?: number;
}

export function SkeletonCard({ className, lines = 3 }: SkeletonCardProps) {
  return (
    <div className={cn("border-border bg-card space-y-3 rounded-xl border p-4", className)}>
      <div className="skeleton h-4 w-2/3 rounded" />
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={cn("skeleton h-3 rounded", i === lines - 1 ? "w-1/2" : "w-full")}
        />
      ))}
    </div>
  );
}
