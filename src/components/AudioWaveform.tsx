"use client";

interface AudioWaveformProps {
  active: boolean;
  variant?: "mic" | "simulator";
}

const BAR_DELAYS = [
  "0ms",
  "120ms",
  "240ms",
  "80ms",
  "300ms",
  "160ms",
  "40ms",
  "220ms",
  "100ms",
  "280ms",
  "140ms",
  "60ms",
];

const BAR_HEIGHTS = [14, 22, 28, 18, 30, 24, 16, 28, 20, 26, 18, 14];

export function AudioWaveform({
  active,
  variant = "mic",
}: AudioWaveformProps) {
  const barColor =
    variant === "simulator" ? "bg-cyan-400" : "bg-emerald-400";

  return (
    <div
      className="flex h-8 items-center gap-1"
      aria-label={active ? "Audio monitoring active" : "Audio idle"}
    >
      {BAR_DELAYS.map((delay, idx) => (
        <span
          key={idx}
          style={{
            height: `${BAR_HEIGHTS[idx]}px`,
            animationDelay: active ? delay : "0ms",
          }}
          className={`w-1 rounded-full transition-all duration-300 ${
            active
              ? `${barColor} animate-waveform opacity-95`
              : "h-1.5 bg-slate-700 opacity-60"
          }`}
        />
      ))}
    </div>
  );
}
