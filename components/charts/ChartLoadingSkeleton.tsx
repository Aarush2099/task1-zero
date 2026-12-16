export type ChartShape = "metrics" | "bar" | "table" | "line";

export default function ChartLoadingSkeleton({
  label,
  shape,
}: {
  label: string;
  shape: ChartShape;
}) {
  return (
    <section className={`chart-skeleton skeleton-${shape}`} role="status" aria-label={label}>
      <strong>{label}</strong>
      {shape === "metrics" ? (
        <div className="skeleton-metrics">
          {[0, 1, 2].map((item) => <span key={item} />)}
        </div>
      ) : shape === "table" ? (
        <div className="skeleton-table">
          <span />
          {[0, 1, 2].map((item) => <i key={item} />)}
        </div>
      ) : (
        <div className={`skeleton-plot skeleton-plot-${shape}`}>
          {shape === "bar"
            ? [46, 74, 58, 88, 66].map((height, item) => (
                <i key={item} style={{ height: `${height}%` }} />
              ))
            : <svg viewBox="0 0 360 160" aria-hidden="true">
                <path d="M12 130 L70 102 L128 112 L186 66 L244 84 L302 34 L348 48" />
              </svg>}
        </div>
      )}
    </section>
  );
}
