// Custom MarketPulse logomark — a stylised pulse line tracing a P,
// drawn so it works at any size against either dark or light surfaces.
export function BrandMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border border-[var(--color-border-strong)] bg-[var(--color-canvas)] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none">
        <defs>
          <linearGradient id="mp-stroke" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e8e4d8" />
            <stop offset="50%" stopColor="#c9a86a" />
            <stop offset="100%" stopColor="#4ea46a" />
          </linearGradient>
        </defs>
        {/* Pulse trace */}
        <path
          d="M2 14 L7 14 L9 8 L11 18 L13 11 L15 14 L18 14"
          stroke="url(#mp-stroke)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Closing dot — the P bowl */}
        <circle cx="20" cy="14" r="1.6" fill="url(#mp-stroke)" />
      </svg>
    </span>
  );
}

export function BrandWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display tracking-tight text-[var(--color-text-primary)] ${className}`}>
      MarketPulse
    </span>
  );
}
