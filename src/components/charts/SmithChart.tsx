import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  findNearestPoint,
  formatFreqShort,
  formatImpedance,
  formatReactanceEquiv,
  s11ToImpedance,
  s11ToSwr,
  sToLogMagDb,
  type MarkerBand,
  type StandaloneMarker,
  type SweepPoint,
} from '../../rf/math';
import type { ChartTrace } from './FrequencyChart';

interface SmithChartProps {
  points?: SweepPoint[];
  referencePoints?: SweepPoint[] | null;
  traces?: ChartTrace[];
  bands: MarkerBand[];
  markers: StandaloneMarker[];
  showBands: boolean;
  showChannels: boolean;
  dark: boolean;
  xRange?: [number, number] | null;
  focusFreqHz?: number | null;
  onSelectFreq?: (freqHz: number) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
}

export const SmithChart: React.FC<SmithChartProps> = ({
  points = [],
  referencePoints = null,
  traces,
  bands,
  markers,
  showBands,
  showChannels,
  dark,
  xRange = null,
  focusFreqHz = null,
  onSelectFreq,
  isMaximized = false,
  onToggleMaximize,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 400, h: 340 });
  const [hoverPt, setHoverPt] = useState<{ label?: string; color?: string; pt: SweepPoint } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr && cr.width > 20 && cr.height > 20) {
        setSize({ w: Math.floor(cr.width), h: Math.floor(cr.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isMulti = Boolean(traces);
  const sliceRange = (pts: SweepPoint[]) =>
    xRange ? pts.filter((p) => p.freq >= xRange[0] && p.freq <= xRange[1]) : pts;

  const effectiveTraces: ChartTrace[] = isMulti
    ? traces!.map((t) => ({ ...t, points: sliceRange(t.points) }))
    : [
        ...(referencePoints && referencePoints.length > 1
          ? [
              {
                id: '__ref',
                label: 'Reference',
                color: dark ? 'rgba(244,114,182,0.55)' : 'rgba(219,39,119,0.55)',
                points: sliceRange(referencePoints),
                dashed: true,
              },
            ]
          : []),
        ...(points.length
          ? [
              {
                id: '__main',
                label: 'Live',
                color: dark ? '#38bdf8' : '#0284c7',
                points: sliceRange(points),
              },
            ]
          : []),
      ];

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
    const gridMajor = dark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.32)';
    const gridMinor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.16)';
    const labelCol = dark ? '#94a3b8' : '#64748b';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.w, size.h);

    const pad = 22;
    const radius = Math.max(40, Math.min(size.w, size.h) / 2 - pad);
    const cx = size.w / 2;
    const cy = size.h / 2 + 6;
    const toXY = (re: number, im: number) => ({ x: cx + re * radius, y: cy - im * radius });

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    for (const rVal of [0.2, 0.5, 1.0, 2.0, 5.0]) {
      const cr = radius / (rVal + 1);
      const ccx = cx + (rVal / (rVal + 1)) * radius;
      ctx.beginPath();
      ctx.arc(ccx, cy, cr, 0, Math.PI * 2);
      ctx.strokeStyle = rVal === 1.0 ? gridMajor : gridMinor;
      ctx.lineWidth = rVal === 1.0 ? 1.2 : 1;
      ctx.stroke();
    }

    for (const xVal of [0.2, 0.5, 1.0, 2.0, 5.0]) {
      const xr = radius / xVal;
      for (const sgn of [1, -1]) {
        ctx.beginPath();
        ctx.arc(cx + radius, cy - sgn * xr, xr, 0, Math.PI * 2);
        ctx.strokeStyle = xVal === 1.0 ? gridMajor : gridMinor;
        ctx.lineWidth = xVal === 1.0 ? 1.1 : 0.9;
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.strokeStyle = gridMajor;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const [swr, col] of [
      [1.5, 'rgba(34,197,94,0.32)'],
      [2.0, 'rgba(245,158,11,0.30)'],
    ] as const) {
      const gamma = (swr - 1) / (swr + 1);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, gamma * radius, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Traces
    for (const tr of effectiveTraces) {
      if (tr.points.length < 2) continue;
      ctx.save();
      if (tr.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      tr.points.forEach((p, idx) => {
        const pt = toXY(p.s11.re, p.s11.im);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = tr.dashed ? 1.5 : 2;
      ctx.stroke();
      ctx.restore();
    }

    // Band highlights on single main trace
    const primaryPts = !isMulti ? sliceRange(points) : [];
    if (primaryPts.length > 1 && showBands) {
      const f0 = primaryPts[0].freq;
      const f1 = primaryPts[primaryPts.length - 1].freq;
      for (const b of bands) {
        if (!b.enabled) continue;
        const inB = primaryPts.filter((p) => p.freq >= b.startHz && p.freq <= b.stopHz);
        if (inB.length > 1) {
          ctx.beginPath();
          inB.forEach((p, idx) => {
            const pt = toXY(p.s11.re, p.s11.im);
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }
        if (showChannels) {
          for (const ch of b.channels) {
            if (!ch.enabled || ch.freqHz < f0 || ch.freqHz > f1) continue;
            const nearest = findNearestPoint(primaryPts, ch.freqHz);
            if (!nearest) continue;
            const pt = toXY(nearest.s11.re, nearest.s11.im);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.strokeStyle = dark ? '#020617' : '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }
    }

    // Focus comparison frequency dots on every trace
    if (focusFreqHz) {
      for (const tr of effectiveTraces) {
        if (!tr.points.length) continue;
        if (focusFreqHz < tr.points[0].freq || focusFreqHz > tr.points[tr.points.length - 1].freq) continue;
        const nearest = findNearestPoint(tr.points, focusFreqHz);
        if (!nearest) continue;
        const pt = toXY(nearest.s11.re, nearest.s11.im);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = tr.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.restore(); // unclip

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = gridMajor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = labelCol;
    ctx.textAlign = 'center';
    ctx.fillText('50Ω', cx, cy + 13);
    ctx.textAlign = 'left';
    ctx.fillText('0Ω', cx - radius + 4, cy - 4);
    ctx.textAlign = 'right';
    ctx.fillText('∞', cx + radius - 4, cy - 4);

    if (primaryPts.length) {
      const f0 = primaryPts[0].freq;
      const f1 = primaryPts[primaryPts.length - 1].freq;
      markers.forEach((m, idx) => {
        if (m.freqHz < f0 || m.freqHz > f1) return;
        const nearest = findNearestPoint(primaryPts, m.freqHz);
        if (!nearest) return;
        const pt = toXY(nearest.s11.re, nearest.s11.im);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();
        ctx.strokeStyle = dark ? '#ffffff' : '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = m.color;
        ctx.textAlign = 'left';
        ctx.fillText(m.name || `M${idx + 1}`, pt.x + 8, pt.y - 4);
      });
    }

    if (hoverPt) {
      const pt = toXY(hoverPt.pt.s11.re, hoverPt.pt.s11.im);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = hoverPt.color || '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.restore();
  }, [effectiveTraces, bands, markers, showBands, showChannels, dark, size, hoverPt, isMulti, points, focusFreqHz]);

  const handlePointer = (e: React.MouseEvent<HTMLCanvasElement>, click = false) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const pad = 22;
    const radius = Math.max(40, Math.min(size.w, size.h) / 2 - pad);
    const cx = size.w / 2;
    const cy = size.h / 2 + 6;

    let best: { label?: string; color?: string; pt: SweepPoint } | null = null;
    let bestD = Infinity;
    for (const tr of effectiveTraces) {
      if (tr.dashed) continue;
      for (const p of tr.points) {
        const px = cx + p.s11.re * radius;
        const py = cy - p.s11.im * radius;
        const d = Math.hypot(px - mx, py - my);
        if (d < bestD) {
          bestD = d;
          best = { label: isMulti ? tr.label : undefined, color: tr.color, pt: p };
        }
      }
    }
    if (best && bestD < 28) {
      setHoverPt(best);
      if (click && onSelectFreq) onSelectFreq(best.pt.freq);
    } else {
      setHoverPt(null);
    }
  };

  const z = hoverPt ? s11ToImpedance(hoverPt.pt.s11) : null;

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full min-h-[240px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden select-none"
    >
      <div className="absolute top-2 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
            S11 Smith Chart
          </span>
          <span className="text-[11px] font-mono text-emerald-500/80">1.5</span>
          <span className="text-[11px] font-mono text-amber-500/80">2.0</span>
        </div>

        {onToggleMaximize && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMaximize();
            }}
            title={isMaximized ? 'Restore normal size (Esc)' : 'Maximize chart'}
            className="pointer-events-auto p-1 rounded-md border border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 hover:text-sky-500 dark:hover:text-sky-400 hover:border-sky-500/60 cursor-pointer transition-colors"
          >
            {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {hoverPt && z && (
        <div className="absolute bottom-2.5 left-3 right-3 z-10 pointer-events-none flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 text-slate-100 text-[11px] font-mono border border-slate-700/80 backdrop-blur">
          {hoverPt.label && (
            <span className="font-semibold" style={{ color: hoverPt.color }}>
              {hoverPt.label}
            </span>
          )}
          <span className="text-sky-400 font-semibold">{formatFreqShort(hoverPt.pt.freq)}</span>
          <span>SWR {s11ToSwr(hoverPt.pt.s11).toFixed(2)}</span>
          <span>{sToLogMagDb(hoverPt.pt.s11).toFixed(1)} dB</span>
          <span>{formatImpedance(z)}</span>
          <span className="text-slate-400">{formatReactanceEquiv(hoverPt.pt.freq, z.im)}</span>
        </div>
      )}

      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h }}
        className="block cursor-crosshair"
        onMouseMove={(e) => handlePointer(e, false)}
        onClick={(e) => handlePointer(e, true)}
        onMouseLeave={() => setHoverPt(null)}
      />
    </div>
  );
};
