"use client";

import { useId } from "react";
import { TrendingUp } from "lucide-react";
import type { ThreatTimelinePoint } from "@/types/analysis";

interface ThreatTimelineSparklineProps {
  timeline: ThreatTimelinePoint[];
}

export function ThreatTimelineSparkline({
  timeline,
}: ThreatTimelineSparklineProps) {
  const uid = useId().replace(/:/g, "");
  const strokeGradId = `spark-stroke-${uid}`;
  const areaGradId = `spark-area-${uid}`;

  const width = 236;
  const height = 88;
  const padLeft = 30;
  const padRight = 10;
  const padY = 10;
  const innerW = width - padLeft - padRight;
  const innerH = height - padY * 2;

  // Anchor visually at 00:00 -> 0% so even the very first reading shows a rising trend line.
  const plottedPoints: ThreatTimelinePoint[] =
    timeline.length > 0
      ? [
          {
            elapsedLabel: "00:00",
            elapsedSeconds: 0,
            score: 0,
            riskLevel: "SAFE",
          },
          ...timeline,
        ]
      : [];

  const coords = plottedPoints.map((pt, index) => {
    const x =
      plottedPoints.length <= 1
        ? padLeft
        : padLeft + (index / (plottedPoints.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(100, pt.score));
    const y = padY + innerH - (clamped / 100) * innerH;
    return { x, y, point: pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padY + innerH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + innerH).toFixed(
          1
        )} Z`
      : "";

  const threshold70Y = padY + innerH - 0.7 * innerH;
  const latest = timeline[timeline.length - 1] ?? null;
  const peakScore =
    timeline.length > 0
      ? Math.max(...timeline.map((item) => item.score))
      : null;

  const latestColor =
    !latest || latest.score < 25
      ? "#10b981"
      : latest.score < 50
        ? "#f59e0b"
        : latest.score < 75
          ? "#f97316"
          : "#ef4444";

  const recentSnapshots = timeline.slice(-3);

  return (
    <div
      aria-label="Real-Time Threat Timeline Graph"
      className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#070b14] p-3"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
          <TrendingUp className="h-3 w-3 text-cyan-400" />
          Threat Timeline
        </span>
        <span className="font-mono text-[10px] font-semibold text-slate-300">
          {peakScore !== null ? `Peak ${peakScore}%` : "00:00"}
        </span>
      </div>

      {timeline.length === 0 ? (
        <div className="flex h-[88px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800/80 bg-slate-950/40 px-2 text-center">
          <span className="font-mono text-[10px] text-slate-400">
            Waiting for live readings...
          </span>
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[88px] w-full overflow-visible"
        >
          <defs>
            <linearGradient
              id={strokeGradId}
              x1="0"
              y1={height}
              x2="0"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
            <linearGradient
              id={areaGradId}
              x1="0"
              y1="0"
              x2="0"
              y2={height}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor={latestColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={latestColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Y-axis scale labels */}
          <text
            x="24"
            y={padY + 3}
            textAnchor="end"
            fill="#94a3b8"
            fontSize="8"
            fontFamily="monospace"
          >
            100
          </text>
          <text
            x="24"
            y={threshold70Y + 3}
            textAnchor="end"
            fill="#f87171"
            fontSize="8"
            fontFamily="monospace"
          >
            70
          </text>
          <text
            x="24"
            y={padY + innerH + 2}
            textAnchor="end"
            fill="#64748b"
            fontSize="8"
            fontFamily="monospace"
          >
            0
          </text>

          {/* Reference baseline & 70% alert threshold line */}
          <line
            x1={padLeft}
            y1={padY}
            x2={padLeft + innerW}
            y2={padY}
            stroke="rgba(51, 65, 85, 0.35)"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padY + innerH}
            x2={padLeft + innerW}
            y2={padY + innerH}
            stroke="rgba(51, 65, 85, 0.65)"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={threshold70Y}
            x2={padLeft + innerW}
            y2={threshold70Y}
            stroke="rgba(248, 113, 113, 0.5)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />

          {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={`url(#${strokeGradId})`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.slice(1).map((c, idx) => {
            const isLast = idx === coords.length - 2;
            const dotColor =
              c.point.score >= 75
                ? "#ef4444"
                : c.point.score >= 50
                  ? "#f97316"
                  : c.point.score >= 25
                    ? "#f59e0b"
                    : "#10b981";
            return (
              <g key={`${c.point.elapsedLabel}-${idx}`}>
                {isLast && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="6"
                    fill={dotColor}
                    opacity="0.3"
                    className="animate-ping"
                  />
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isLast ? "3.5" : "2.5"}
                  fill={dotColor}
                  stroke="#070b14"
                  strokeWidth="1.2"
                >
                  <title>{`${c.point.elapsedLabel} → ${c.point.score}%`}</title>
                </circle>
              </g>
            );
          })}
        </svg>
      )}

      <div className="mt-2 flex min-h-[22px] flex-wrap items-center gap-1.5">
        {recentSnapshots.length === 0 ? (
          <span className="font-mono text-[10px] text-slate-500">
            00:05 → --%
          </span>
        ) : (
          recentSnapshots.map((snap, idx) => {
            const tone =
              snap.score >= 75
                ? "text-red-200 border-red-500/45 bg-red-500/15"
                : snap.score >= 50
                  ? "text-orange-200 border-orange-500/45 bg-orange-500/15"
                  : snap.score >= 25
                    ? "text-amber-200 border-amber-500/45 bg-amber-500/15"
                    : "text-emerald-200 border-emerald-500/45 bg-emerald-500/15";
            return (
              <span
                key={`${snap.elapsedLabel}-${idx}`}
                className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${tone}`}
              >
                {snap.elapsedLabel} → {snap.score}%
              </span>
            );
          })
        )}
      </div>
    </div>
  );
}
