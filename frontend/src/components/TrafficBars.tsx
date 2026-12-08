import { useState } from "react";

type BarPoint = {
  label: string;
  fullLabel?: string;
  download: number;
  upload: number;
};

function formatBytes(n: number): string {
  if (!n) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function TrafficBars({
  title,
  points,
  emptyHint,
  labelStep = 1,
}: {
  title: string;
  points: BarPoint[];
  emptyHint?: string;
  labelStep?: number;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const max = Math.max(
    1,
    ...points.map((p) => p.download + p.upload),
  );
  const hasData = points.some((p) => p.download + p.upload > 0);
  const selected = selectedIdx != null ? points[selectedIdx] : null;

  return (
    <div className="chart-block">
      <div className="chart-head">
        <div className="chart-title">{title}</div>
        {hasData && (
          <div className="chart-peak">
            {selected ? (
              <>
                <strong>{selected.fullLabel ?? selected.label}:</strong> ↓ {formatBytes(selected.download)} · ↑{" "}
                {formatBytes(selected.upload)}
              </>
            ) : (
              <>Max {formatBytes(max)}</>
            )}
          </div>
        )}
      </div>
      {!hasData ? (
        <div className="device-meta">{emptyHint ?? "Zatiaľ žiadne dáta – počkaj pár minút používania."}</div>
      ) : (
        <div className="chart-bars" role="img" aria-label={title}>
          {points.map((p, idx) => {
            const total = p.download + p.upload;
            const h = Math.max(total > 0 ? 8 : 2, Math.round((total / max) * 100));
            const downPct = total ? (p.download / total) * 100 : 0;
            const showLabel =
              labelStep <= 1 || idx % labelStep === 0 || idx === points.length - 1;
            const active = selectedIdx === idx;
            return (
              <button
                key={p.label}
                type="button"
                className={`chart-col${active ? " active" : ""}`}
                onClick={() => setSelectedIdx((cur) => (cur === idx ? null : idx))}
                title={`${p.fullLabel ?? p.label}: ↓ ${formatBytes(p.download)} · ↑ ${formatBytes(p.upload)}`}
              >
                <div className="chart-bar-wrap">
                  <div className="chart-bar" style={{ height: `${h}%` }}>
                    <span className="chart-bar-down" style={{ height: `${downPct}%` }} />
                    <span className="chart-bar-up" />
                  </div>
                </div>
                <div className="chart-label">{showLabel ? p.label : ""}</div>
              </button>
            );
          })}
        </div>
      )}
      <div className="chart-legend">
        <span className="lg-down">↓ download</span>
        <span className="lg-up">↑ upload</span>
        {hasData && <span className="chart-tap-hint">Ťukni na stĺpec pre detail</span>}
      </div>
    </div>
  );
}
