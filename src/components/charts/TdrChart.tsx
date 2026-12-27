import React, { useEffect, useRef, useState } from 'react';
import type { TdrResult } from '../../rf/tasks';

interface TdrChartProps {
  tdr: TdrResult | null;
  unit: 'm' | 'ft';
  dark: boolean;
  showSigned?: boolean;
}

const M_TO_FT = 3.28084;

function formatDist(meters: number, unit: 'm' | 'ft'): string {
  if (unit === 'ft') {
    const ft = meters * M_TO_FT;
    return ft < 10 ? `${ft.toFixed(2)} ft` : `${ft.toFixed(1)} ft`;
  }
  if (meters < 1.0) return `${(meters * 100).toFixed(1)} cm`;
  return `${meters.toFixed(2)} m`;
}

export const TdrChart: React.FC<TdrChartProps> = ({
  tdr,
  unit,
  dark,
  showSigned = true,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 600, h: 300 });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const w = Math.max(260, Math.floor(e.contentRect.width));
        const h = Math.max(220, Math.floor(e.contentRect.height));
        setSize({ w, h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const padL = 52;
  const padR = 16;
  const padT = 36;
  const padB = 28;

  // Auto-zoom X axis around cable peak so short pigtails aren't squished at the left edge
  const viewMaxM = (() => {
    if (!tdr) return 5;
    if (tdr.peakDistanceM > 0.02 && tdr.peakDistanceM < tdr.maxDistanceM * 0.35) {
      return Math.min(tdr.maxDistanceM, Math.max(tdr.peakDistanceM * 2.5, tdr.resolutionM * 12));
    }
    return tdr.maxDistanceM;
  })();

  const visibleSamples = tdr ? tdr.samples.filter((s) => s.distanceM <= viewMaxM) : [];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const bg = dark ? '#0b1120' : '#ffffff';
    const gridCol = dark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)';
    const axisCol = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.28)';
    const textCol = dark ? '#94a3b8' : '#475569';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.w, size.h);

    const plotW = Math.max(20, size.w - padL - padR);
    const plotH = Math.max(20, size.h - padT - padB);

    const yMin = showSigned ? -1.05 : 0;
    const yMax = 1.05;

    const xOf = (distM: number) => padL + (distM / Math.max(viewMaxM, 1e-6)) * plotW;
    const yOf = (val: number) => padT + (1 - (val - yMin) / (yMax - yMin)) * plotH;

    // Grid Y
    const yTicks = showSigned ? [-1, -0.5, 0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const v of yTicks) {
      const y = yOf(v);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.strokeStyle = v === 0 ? axisCol : gridCol;
      ctx.lineWidth = v === 0 ? 1.2 : 1;
      ctx.stroke();

      ctx.fillStyle = textCol;
      ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(2), padL - 6, y + 3.5);
    }

    // Grid X
    const xTicks = Math.max(4, Math.min(8, Math.floor(plotW / 95)));
    for (let i = 0; i <= xTicks; i++) {
      const d = (i / xTicks) * viewMaxM;
      const x = xOf(d);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.strokeStyle = i === 0 ? axisCol : gridCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = textCol;
      ctx.textAlign = i === 0 ? 'left' : i === xTicks ? 'right' : 'center';
      ctx.fillText(formatDist(d, unit), x, padT + plotH + 16);
    }

    if (tdr && visibleSamples.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      // Signed real reflection (subtle amber/purple line)
      if (showSigned) {
        ctx.beginPath();
        visibleSamples.forEach((s, idx) => {
          const x = xOf(s.distanceM);
          const y = yOf(Math.max(yMin, Math.min(yMax, s.signed)));
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = dark ? 'rgba(245,158,11,0.55)' : 'rgba(217,119,6,0.55)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // Magnitude envelope (filled + crisp sky line)
      ctx.beginPath();
      ctx.moveTo(xOf(visibleSamples[0].distanceM), yOf(0));
      visibleSamples.forEach((s) => {
        ctx.lineTo(xOf(s.distanceM), yOf(Math.min(yMax, s.mag)));
      });
      ctx.lineTo(xOf(visibleSamples[visibleSamples.length - 1].distanceM), yOf(0));
      ctx.closePath();
      ctx.fillStyle = dark ? 'rgba(56,189,248,0.16)' : 'rgba(2,132,199,0.14)';
      ctx.fill();

      ctx.beginPath();
      visibleSamples.forEach((s, idx) => {
        const x = xOf(s.distanceM);
        const y = yOf(Math.min(yMax, s.mag));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = dark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Peak marker
      if (tdr.peakMag >= 0.08 && tdr.peakDistanceM <= viewMaxM) {
        const px = xOf(tdr.peakDistanceM);
        const py = yOf(Math.min(yMax, tdr.peakMag));
        const peakCol =
          tdr.termination === 'OPEN'
            ? '#22c55e'
            : tdr.termination === 'SHORT'
              ? '#f43f5e'
              : '#f59e0b';

        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(px, padT);
        ctx.lineTo(px, padT + plotH);
        ctx.strokeStyle = peakCol;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = peakCol;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = peakCol;
        ctx.textAlign = px > padL + plotW * 0.65 ? 'right' : 'left';
        const tx = px > padL + plotW * 0.65 ? px - 8 : px + 8;
        ctx.fillText(
          `${tdr.termination} @ ${formatDist(tdr.peakDistanceM, unit)}`,
          tx,
          padT + 14
        );
      }

      // Hover line
      if (hoverIdx !== null && visibleSamples[hoverIdx]) {
        const hs = visibleSamples[hoverIdx];
        const hx = xOf(hs.distanceM);
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.strokeStyle = 'rgba(248,250,252,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    }

    ctx.restore();
  }, [tdr, visibleSamples, viewMaxM, unit, dark, showSigned, size, hoverIdx]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!visibleSamples.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const plotW = Math.max(20, size.w - padL - padR);
    if (mx < padL || mx > padL + plotW) {
      setHoverIdx(null);
      return;
    }
    const targetM = ((mx - padL) / plotW) * viewMaxM;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < visibleSamples.length; i++) {
      const d = Math.abs(visibleSamples[i].distanceM - targetM);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    setHoverIdx(best);
  };

  const hovered = hoverIdx !== null ? visibleSamples[hoverIdx] : null;

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full min-h-[260px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden select-none"
    >
      <div className="absolute top-2 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            TDR Impulse Reflection (|ρ| envelope {showSigned ? '& signed' : ''})
          </span>
          {tdr && (
            <span className="text-[10px] font-mono text-slate-500">
              res ≈ {formatDist(tdr.resolutionM, unit)} · max {formatDist(tdr.maxDistanceM, unit)}
            </span>
          )}
        </div>

        {hovered && (
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900/90 text-slate-100 border border-slate-700/80">
            <span className="text-sky-400 font-semibold">{formatDist(hovered.distanceM, unit)}</span>
            {' · '}
            {hovered.timeNs.toFixed(2)} ns
            {' · '}
            |ρ| {hovered.mag.toFixed(3)}
            {showSigned ? ` · Re ${hovered.signed >= 0 ? '+' : ''}${hovered.signed.toFixed(3)}` : ''}
          </span>
        )}
      </div>

      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h }}
        className="block cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      />
    </div>
  );
};
