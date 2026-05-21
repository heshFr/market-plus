type Direction = "up" | "down" | "unclear" | null | undefined;
type Confidence = "high" | "medium" | "low" | null | undefined;

export function DirectionBadge({
  direction,
  confidence,
  showConfidenceLabel = true,
  expert = false,
  score,
}: {
  direction: Direction;
  confidence?: Confidence;
  showConfidenceLabel?: boolean;
  expert?: boolean;
  score?: number | null;
}) {
  const dir = direction ?? "unclear";
  const colour = dir === "up" ? "var(--color-up)" : dir === "down" ? "var(--color-down)" : "var(--color-neutral)";
  const arrow = dir === "up" ? "↗" : dir === "down" ? "↘" : "→";
  const label = dir === "up" ? "Up" : dir === "down" ? "Down" : "Unclear";

  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium font-mono-numbers"
        style={{ color: colour, borderColor: colour, border: "1px solid", backgroundColor: `${colour}1A` }}
      >
        <span aria-hidden>{arrow}</span>
        {label}
      </span>
      {showConfidenceLabel && confidence ? (
        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
          {expert && typeof score === "number"
            ? `Confidence ${score.toFixed(2)}`
            : `Confidence ${confidence}`}
        </span>
      ) : null}
    </span>
  );
}
