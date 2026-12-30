import type { TrendPoint } from "../../../../trend";

const WIDTH = 44;
const HEIGHT = 16;

/** The last few sessions' estimated maxes as a bare line, evenly spaced; the figures beside it say the rest. */
export const Sparkline = ({ points }: { readonly points: readonly TrendPoint[] }) => {
  if (points.length < 2) {
    return null;
  }
  const values = points.map((point) => point.maxKg);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const line = values
    .map((value, index) => {
      const x = 1 + (index / (values.length - 1)) * (WIDTH - 2);
      const y = 2 + (1 - (value - low) / (high - low || 1)) * (HEIGHT - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg className="sparkline" width={WIDTH} height={HEIGHT} aria-hidden="true">
      <polyline points={line} />
    </svg>
  );
};
