"use client";

import { useMemo, useRef, useState } from "react";

const W = 760;
const H = 300;
const PAD = { l: 52, r: 56, t: 30, b: 34 };

function niceStep(max: number) {
  const raw = max / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}

export default function CdfChart({
  cdf,
  budget,
  p50,
  p90,
}: {
  cdf: number[];
  budget: number | null;
  p50: number;
  p90: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const maxX = Math.max(1, cdf.length - 1);

  const x = (n: number) => PAD.l + (Math.min(n, maxX) / maxX) * (W - PAD.l - PAD.r);
  const y = (p: number) => PAD.t + (1 - p) * (H - PAD.t - PAD.b);
  const at = (n: number) => (n >= cdf.length ? 1 : cdf[Math.max(0, n)]);

  const path = useMemo(() => {
    let d = "";
    for (let i = 0; i < cdf.length; i++) {
      d += `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(cdf[i]).toFixed(1)}`;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cdf]);

  const budgetArea = useMemo(() => {
    if (budget === null || budget <= 0) return "";
    const end = Math.min(budget, maxX);
    let d = `M${x(0)},${y(0)}`;
    for (let i = 0; i <= end; i++) d += `L${x(i).toFixed(1)},${y(cdf[i]).toFixed(1)}`;
    d += `L${x(end)},${y(0)}Z`;
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cdf, budget]);

  const step = niceStep(maxX);
  const ticks: number[] = [];
  for (let t = 0; t <= maxX - step * 0.4; t += step) ticks.push(t);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const n = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * maxX);
    setHover(n < 0 || n > maxX ? null : n);
  }

  const marker = (n: number, label: string, color: string) => (
    <g key={label}>
      <line x1={x(n)} x2={x(n)} y1={y(at(n))} y2={y(0)} stroke={color} strokeDasharray="3 3" />
      <circle cx={x(n)} cy={y(at(n))} r={4} fill="var(--paper)" stroke={color} strokeWidth={1.5} />
      <text x={x(n) + 7} y={y(at(n)) + 14} className="fill-[var(--ink)] font-mono text-[11px] font-bold">
        {label}
      </text>
      <text x={x(n) + 7} y={y(at(n)) + 27} className="fill-[var(--ink)] font-mono text-[11px] font-bold">
        {n} 抽
      </text>
    </g>
  );

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="w-full touch-none select-none"
      onPointerMove={onMove}
      onPointerDown={onMove}
      onPointerLeave={() => setHover(null)}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(p)} y2={y(p)} stroke="var(--line)" />
          <text x={PAD.l - 8} y={y(p) + 4} textAnchor="end" className="fill-[var(--muted)] font-mono text-[11px]">
            {p * 100}%
          </text>
        </g>
      ))}
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={H - 12} textAnchor="middle" className="fill-[var(--muted)] font-mono text-[11px]">
          {t}
        </text>
      ))}
      <text x={x(maxX)} y={H - 12} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[11px] font-bold">
        {maxX}
      </text>
      <text x={W - 6} y={H - 12} textAnchor="end" className="fill-[var(--muted)] text-[11px]">
        抽數
      </text>

      {budgetArea && <path d={budgetArea} fill="var(--accent)" opacity={0.14} />}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.2} strokeLinejoin="round" />

      {marker(p50, "50%", "var(--accent)")}
      {marker(p90, "90%", "var(--accent)")}

      {budget !== null && budget > 0 && (
        <g>
          <line x1={x(budget)} x2={x(budget)} y1={PAD.t - 6} y2={y(0)} stroke="var(--budget)" strokeWidth={1.5} />
          <text x={x(budget)} y={PAD.t - 12} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[11px] font-bold">
            預算 {budget} 抽{budget > maxX ? " (超過最壞情況)" : ""}
          </text>
          <circle cx={x(budget)} cy={y(at(budget))} r={4.5} fill="var(--budget)" />
        </g>
      )}

      {hover !== null && (
        <g pointerEvents="none">
          <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={y(0)} stroke="var(--ink)" opacity={0.35} />
          <circle cx={x(hover)} cy={y(at(hover))} r={5} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2} />
          <g transform={`translate(${Math.min(x(hover) + 10, W - PAD.r - 120)}, ${Math.max(y(at(hover)) - 40, PAD.t)})`}>
            <rect width={118} height={32} rx={6} fill="var(--slate)" opacity={0.92} />
            <text x={10} y={21} className="fill-[var(--on-slate)] font-mono text-[12px] font-bold">
              {hover} 抽 · {(at(hover) * 100).toFixed(1)}%
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
