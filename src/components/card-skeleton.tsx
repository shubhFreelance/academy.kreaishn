/** Glass card placeholder with a shimmer, shown while streamed content loads. */
export function CardSkeleton({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`glass sheen rounded-3xl p-6 sm:p-8 ${className}`}>
      <div className="h-5 w-1/3 animate-pulse rounded-full bg-accent-2/15" />
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className="mt-4 h-3 animate-pulse rounded-full bg-white/[0.06]"
          style={{ width: `${85 - i * 15}%`, animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  );
}
