import { formatDay } from "../format";
import type { HistoryPoint } from "../types";

const W = 700;
const H = 280;
const PAD = { top: 12, right: 12, bottom: 34, left: 34 };

export default function OccupancyChart({ history, total }: { history: HistoryPoint[]; total: number }) {
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / history.length;
  const barW = Math.min(56, slot * 0.62);
  const y = (value: number) => PAD.top + innerH - (value / total) * innerH;
  const ticks = [0, Math.round(total / 2), total];

  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Occupied and free storage locations at the end of each of the last ${history.length} days`}
        data-testid="occupancy-chart"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="chart-tick">{t}</text>
          </g>
        ))}
        {history.map((point, i) => {
          const x = PAD.left + slot * i + (slot - barW) / 2;
          const occH = (point.occupied / total) * innerH;
          const freeH = (point.free / total) * innerH;
          return (
            <g key={point.date} data-testid="chart-bar" data-occupied={point.occupied} data-free={point.free}>
              <rect x={x} y={y(point.occupied)} width={barW} height={occH} className="bar-occupied" />
              <rect x={x} y={y(total)} width={barW} height={freeH} className="bar-free" />
              {occH >= 16 && (
                <text x={x + barW / 2} y={y(point.occupied) + occH / 2 + 4} textAnchor="middle" className="bar-label bar-label-light">
                  {point.occupied}
                </text>
              )}
              {freeH >= 16 && (
                <text x={x + barW / 2} y={y(total) + freeH / 2 + 4} textAnchor="middle" className="bar-label">
                  {point.free}
                </text>
              )}
              <text x={x + barW / 2} y={H - 12} textAnchor="middle" className="chart-tick">
                {formatDay(point.date)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="legend legend-inline">
        <span><span className="swatch swatch-occupied" aria-hidden="true" /> Occupied</span>
        <span><span className="swatch swatch-free" aria-hidden="true" /> Free</span>
      </figcaption>
    </figure>
  );
}
