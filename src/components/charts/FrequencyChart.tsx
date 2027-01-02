import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  cAbs,
  findNearestPoint,
  formatFreqAxis,
  formatFreqShort,
  formatImpedance,
  s11ToImpedance,
  s11ToSwr,
  sToLogMagDb,
  type MarkerBand,
  type StandaloneMarker,
  type SweepPoint,
} from '../../rf/math';

export type FreqChartKind = 'vswr' | 'rl' | 's21' | 'zmag';

export interface ChartTrace {
  id: string;
  label: string;
  color: string;
  points: SweepPoint[];
  dashed?: boolean;
}

interface FrequencyChartProps {
  kind: FreqChartKind;
  points?: SweepPoint[];
  referencePoints?: SweepPoint[] | null;
  traces?: ChartTrace[]; // Multi-antenna overlay mode (takes precedence over points/referencePoints)
  bands: MarkerBand[];
  markers: StandaloneMarker[];
  showBands: boolean;
  showChannels: boolean;
  dark: boolean;
  xRange?: [number, number] | null;
  focusFreqHz?: number | null;
  onSelectFreq?: (freqHz: number) => void;
  onZoomRange?: (startHz: number, stopHz: number) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
}

const CHART_META: Record<FreqChartKind, { title: string; unit: string; colorDark: string; colorLight: string }> = {
  vswr: { title: 'S11 VSWR', unit: '', colorDark: '#38bdf8', colorLight: '#0284c7' },
  rl: { title: 'S11 Return Loss', unit: 'dB', colorDark: '#22c55e', colorLight: '#16a34a' },
  s21: { title: 'S21 Gain / Insertion', unit: 'dB', colorDark: '#a78bfa', colorLight: '#7c3aed' },
  zmag: { title: 'S11 Impedance |Z|', unit: 'Ω', colorDark: '#f59e0b', colorLight: '#d97706' },
};

function pointValue(p: SweepPoint, kind: FreqChartKind): number {
  if (kind === 'vswr') return Math.min(10, s11ToSwr(p.s11));
  if (kind === 'rl') return Math.max(-60, Math.min(2, sToLogMagDb(p.s11)));
  if (kind === 's21') return Math.max(-90, Math.min(10, sToLogMagDb(p.s21)));
  return Math.min(500, cAbs(s11ToImpedance(p.s11)));
}

function autoYRange(allPoints: SweepPoint[], kind: FreqChartKind): [number, number] {
  if (kind === 'vswr') {
    if (!allPoints.length) return [1.0, 3.0];
    const maxV = Math.max(...allPoints.map((p) => pointValue(p, kind)));
    if (maxV <= 2.4) return [1.0, 2.5];
    if (maxV <= 3.0) return [1.0, 3.0];
    if (maxV <= 4.0) return [1.0, 4.0];
    if (maxV <= 6.0) return [1.0, 6.0];
    return [1.0, 10.0];
  }
  if (kind === 'rl') {
    if (!allPoints.length) return [-30, 0];
    const minV = Math.min(...allPoints.map((p) => pointValue(p, kind)));
    const lo = Math.max(-60, Math.floor(minV / 5) * 5 - 5);
    return [Math.min(-15, lo), 0];
  }
  if (kind === 's21') {
    if (!allPoints.length) return [-80, 0];
    const vals = allPoints.map((p) => pointValue(p, kind));
    const lo = Math.max(-90, Math.floor(Math.min(...vals) / 10) * 10 - 10);
    const hi = Math.min(10, Math.ceil(Math.max(...vals) / 10) * 10);
    return [lo, Math.max(lo + 20, hi)];
  }
  if (!allPoints.length) return [0, 150];
  const maxZ = Math.max(...allPoints.map((p) => pointValue(p, kind)));
  return [0, Math.min(500, Math.max(100, Math.ceil(maxZ / 25) * 25))];
}

export const FrequencyChart: React.FC<FrequencyChartProps> = ({
  kind,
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
  onZoomRange,
  isMaximized = false,
  onToggleMaximize,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 500, h: 280 });
  const [hoverFreq, setHoverFreq] = useState<number | null>(null);
  const [dragSel, setDragSel] = useState<{ x0: number; x1: number } | null>(null);
  const dragStartRef = useRef<number | null>(null);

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

  const meta = CHART_META[kind];
  const padL = 48;
  const padR = 16;
  const padT = 32;
  const padB = 28;

  const isMulti = Boolean(traces);
  const effectiveTraces: ChartTrace[] = isMulti
    ? traces!
    : [
        ...(referencePoints && referencePoints.length > 1
          ? [
              {
                id: '__ref',
                label: 'Reference',
                color: dark ? 'rgba(244,114,182,0.7)' : 'rgba(219,39,119,0.7)',
                points: referencePoints,
                dashed: true,
              },
            ]
          : []),
        ...(points.length
          ? [
              {
                id: '__main',
                label: 'Live',
                color: dark ? meta.colorDark : meta.colorLight,
                points,
              },
            ]
          : []),
      ];

  // Compute frequency span across traces (or explicit xRange)
  let fStart = 4_500_000_000;
  let fStop = 6_000_000_000;
  if (xRange && xRange[1] > xRange[0]) {
    [fStart, fStop] = xRange;
  } else {
    const nonEmpty = effectiveTraces.filter((t) => t.points.length > 1);
    if (nonEmpty.length) {
      fStart = Math.min(...nonEmpty.map((t) => t.points[0].freq));
      fStop = Math.max(...nonEmpty.map((t) => t.points[t.points.length - 1].freq));
    }
  }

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
    const gridCol = dark ? 'rgba(148,163,184,0.14)' : 'rgba(100,116,139,0.18)';
    const axisCol = dark ? 'rgba(148,163,184,0.32)' : 'rgba(100,116,139,0.35)';
    const textCol = dark ? '#94a3b8' : '#64748b';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.w, size.h);

    const plotW = Math.max(20, size.w - padL - padR);
    const plotH = Math.max(20, size.h - padT - padB);

    const visiblePts: SweepPoint[] = [];
    for (const tr of effectiveTraces) {
      for (const p of tr.points) {
        if (p.freq >= fStart && p.freq <= fStop) visiblePts.push(p);
      }
    }
    const [yMin, yMax] = autoYRange(visiblePts, kind);

    const xOf = (f: number) => padL + ((f - fStart) / Math.max(1, fStop - fStart)) * plotW;
    const yOf = (v: number) => padT + (1 - (v - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

    // 1. Shaded Marker Bands
    const visibleBands: { b: MarkerBand; x0: number; x1: number }[] = [];
    if (showBands) {
      for (const b of bands) {
        if (!b.enabled) continue;
        if (b.stopHz < fStart || b.startHz > fStop) continue;
        const x0 = Math.max(padL, xOf(b.startHz));
        const x1 = Math.min(padL + plotW, xOf(b.stopHz));
        if (x1 <= x0) continue;
        visibleBands.push({ b, x0, x1 });

        ctx.fillStyle = b.color + (dark ? '1c' : '22');
        ctx.fillRect(x0, padT, x1 - x0, plotH);

        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = b.color + 'aa';
        ctx.lineWidth = 1;
        if (b.startHz >= fStart) {
          ctx.beginPath();
          ctx.moveTo(x0, padT);
          ctx.lineTo(x0, padT + plotH);
          ctx.stroke();
        }
        if (b.stopHz <= fStop) {
          ctx.beginPath();
          ctx.moveTo(x1, padT);
          ctx.lineTo(x1, padT + plotH);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Grid lines
    const yTicks = 6;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (let i = 0; i <= yTicks; i++) {
      const val = yMin + (i / yTicks) * (yMax - yMin);
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.strokeStyle = i === 0 ? axisCol : gridCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = textCol;
      ctx.textAlign = 'right';
      ctx.fillText(kind === 'vswr' ? val.toFixed(2) : val.toFixed(0), padL - 6, y + 3.5);
    }

    if (kind === 'vswr') {
      for (const [thr, col] of [
        [1.5, 'rgba(34,197,94,0.45)'],
        [2.0, 'rgba(245,158,11,0.45)'],
      ] as const) {
        if (thr > yMin && thr < yMax) {
          const y = yOf(thr);
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    const xTicks = Math.max(3, Math.min(7, Math.floor(plotW / 105)));
    for (let i = 0; i <= xTicks; i++) {
      const f = fStart + (i / xTicks) * (fStop - fStart);
      const x = xOf(f);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.strokeStyle = i === 0 ? axisCol : gridCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = textCol;
      ctx.textAlign = i === 0 ? 'left' : i === xTicks ? 'right' : 'center';
      ctx.fillText(formatFreqAxis(f), x, padT + plotH + 15);
    }

    // 3. Per-Band Row-Aligned Channel Markers (all channels of one band stay on one horizontal row)
    if (showBands && showChannels) {
      const laneIntervals: [number, number][][] = [];
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';

      for (const { b } of visibleBands) {
        const bandChannels = b.channels
          .filter((ch) => ch.enabled && ch.freqHz >= fStart && ch.freqHz <= fStop)
          .sort((a, c) => a.freqHz - c.freqHz);
        if (!bandChannels.length) continue;

        const firstX = xOf(bandChannels[0].freqHz) - 10;
        const lastX = xOf(bandChannels[bandChannels.length - 1].freqHz) + 10;

        // Assign one consistent horizontal lane for this entire band
        let lane = 0;
        while (
          lane < laneIntervals.length &&
          laneIntervals[lane].some(([a, c]) => firstX < c && lastX > a)
        ) {
          lane++;
        }
        if (!laneIntervals[lane]) laneIntervals[lane] = [];
        laneIntervals[lane].push([firstX, lastX]);

        let lastRight = -Infinity;
        for (const ch of bandChannels) {
          const x = xOf(ch.freqHz);
          const color = ch.color || b.color;
          ctx.save();
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(x, padT);
          ctx.lineTo(x, padT + plotH);
          ctx.strokeStyle = color + '66';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();

          if (lane < 6) {
            const lw = ctx.measureText(ch.label).width;
            const lx = Math.max(padL + 2, Math.min(x - lw / 2, padL + plotW - lw - 2));
            if (lx >= lastRight + 3) {
              lastRight = lx + lw;
              ctx.fillStyle = color;
              ctx.textAlign = 'left';
              ctx.fillText(ch.label, lx, padT + 13 + lane * 12);
            }
          }
        }
      }
    }

    // 4. Traces
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    for (const tr of effectiveTraces) {
      if (tr.points.length < 2) continue;
      ctx.save();
      if (tr.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      for (const p of tr.points) {
        const x = xOf(p.freq);
        const y = yOf(pointValue(p, kind));
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = tr.dashed ? 1.5 : 2;
      ctx.stroke();

      // Subtle fill only in single-trace Analyzer mode
      if (!isMulti && !tr.dashed && tr.color.startsWith('#')) {
        const lastX = xOf(tr.points[tr.points.length - 1].freq);
        const firstX = xOf(tr.points[0].freq);
        ctx.lineTo(lastX, padT + plotH);
        ctx.lineTo(firstX, padT + plotH);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
        grad.addColorStop(0, tr.color + (dark ? '24' : '1c'));
        grad.addColorStop(1, tr.color + '00');
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();
    }

    // Channel dots on single main trace
    const primaryPts = !isMulti ? points : [];
    if (primaryPts.length && showBands && showChannels) {
      for (const b of bands) {
        if (!b.enabled) continue;
        for (const ch of b.channels) {
          if (!ch.enabled || ch.freqHz < fStart || ch.freqHz > fStop) continue;
          const nearest = findNearestPoint(primaryPts, ch.freqHz);
          if (!nearest) continue;
          const x = xOf(ch.freqHz);
          const y = yOf(pointValue(nearest, kind));
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.strokeStyle = dark ? '#020617' : '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // Standalone markers on single main trace
    if (primaryPts.length) {
      markers.forEach((m, idx) => {
        if (m.freqHz < fStart || m.freqHz > fStop) return;
        const nearest = findNearestPoint(primaryPts, m.freqHz);
        if (!nearest) return;
        const x = xOf(nearest.freq);
        const y = yOf(pointValue(nearest, kind));
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x - 5, y - 14);
        ctx.lineTo(x + 5, y - 14);
        ctx.closePath();
        ctx.fillStyle = m.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();
        ctx.strokeStyle = dark ? '#ffffff' : '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = m.color;
        ctx.textAlign = 'center';
        ctx.fillText(m.name || `M${idx + 1}`, x, Math.max(padT + 10, y - 17));
      });
    }

    // Focus comparison frequency line + dots on EVERY trace
    if (focusFreqHz && focusFreqHz >= fStart && focusFreqHz <= fStop) {
      const x = xOf(focusFreqHz);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      for (const tr of effectiveTraces) {
        if (!tr.points.length) continue;
        const p0 = tr.points[0].freq;
        const p1 = tr.points[tr.points.length - 1].freq;
        if (focusFreqHz < p0 || focusFreqHz > p1) continue;
        const nearest = findNearestPoint(tr.points, focusFreqHz);
        if (!nearest) continue;
        const y = yOf(pointValue(nearest, kind));
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = tr.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.restore(); // unclip plot

    // 5. Drag-to-zoom selection overlay
    if (dragSel && Math.abs(dragSel.x1 - dragSel.x0) > 6) {
      const xa = Math.max(padL, Math.min(dragSel.x0, dragSel.x1));
      const xb = Math.min(padL + plotW, Math.max(dragSel.x0, dragSel.x1));
      ctx.fillStyle = 'rgba(56,189,248,0.18)';
      ctx.fillRect(xa, padT, xb - xa, plotH);
      ctx.strokeStyle = 'rgba(56,189,248,0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(xa, padT, xb - xa, plotH);
    }

    // 6. Hover crosshair across all traces
    if (hoverFreq !== null && hoverFreq >= fStart && hoverFreq <= fStop && !dragSel) {
      const x = xOf(hoverFreq);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.strokeStyle = dark ? 'rgba(248,250,252,0.45)' : 'rgba(15,23,42,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      for (const tr of effectiveTraces) {
        if (!tr.points.length) continue;
        if (hoverFreq < tr.points[0].freq || hoverFreq > tr.points[tr.points.length - 1].freq) continue;
        const nearest = findNearestPoint(tr.points, hoverFreq);
        if (!nearest) continue;
        const y = yOf(pointValue(nearest, kind));
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }, [
    effectiveTraces,
    bands,
    markers,
    showBands,
    showChannels,
    dark,
    size,
    kind,
    hoverFreq,
    meta,
    fStart,
    fStop,
    isMulti,
    points,
    focusFreqHz,
    dragSel,
  ]);

  const xToFreq = (mx: number): number | null => {
    const plotW = Math.max(20, size.w - padL - padR);
    if (mx < padL || mx > padL + plotW) return null;
    return fStart + ((mx - padL) / plotW) * (fStop - fStart);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    if (xToFreq(mx) === null) return;
    dragStartRef.current = mx;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    if (dragStartRef.current !== null && onZoomRange) {
      if (Math.abs(mx - dragStartRef.current) > 8) {
        setDragSel({ x0: dragStartRef.current, x1: mx });
        return;
      }
    }
    setHoverFreq(xToFreq(mx));
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const startX = dragStartRef.current;
    dragStartRef.current = null;

    if (startX !== null && onZoomRange && Math.abs(mx - startX) > 12) {
      const plotW = Math.max(20, size.w - padL - padR);
      const xa = Math.max(padL, Math.min(startX, mx));
      const xb = Math.min(padL + plotW, Math.max(startX, mx));
      const fa = Math.round(fStart + ((xa - padL) / plotW) * (fStop - fStart));
      const fb = Math.round(fStart + ((xb - padL) / plotW) * (fStop - fStart));
      setDragSel(null);
      if (fb > fa + 1000) onZoomRange(fa, fb);
      return;
    }

    setDragSel(null);
    const freq = xToFreq(mx);
    if (freq !== null && onSelectFreq) {
      const refPts = effectiveTraces.find((t) => !t.dashed && t.points.length)?.points ?? [];
      const nearest = refPts.length ? findNearestPoint(refPts, freq) : null;
      onSelectFreq(nearest ? nearest.freq : Math.round(freq));
    }
  };

  // Hover readout text
  const primaryHover =
    !isMulti && hoverFreq !== null && points.length ? findNearestPoint(points, hoverFreq) : null;

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full min-h-[220px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden select-none"
    >
      <div className="absolute top-2 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
            {meta.title} {meta.unit ? `(${meta.unit})` : ''}
          </span>
          {onZoomRange && !hoverFreq && (
            <span className="text-[10px] text-slate-400 hidden sm:inline">drag to zoom · click for marker</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {primaryHover && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900/90 text-slate-100 border border-slate-700/80">
              <span className="text-sky-400 font-semibold">{formatFreqShort(primaryHover.freq)}</span>
              {' · '}
              SWR {s11ToSwr(primaryHover.s11).toFixed(2)}
              {' · '}
              {sToLogMagDb(primaryHover.s11).toFixed(1)} dB
              {' · '}
              {formatImpedance(s11ToImpedance(primaryHover.s11))}
            </span>
          )}

          {isMulti && hoverFreq !== null && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900/90 text-slate-100 border border-slate-700/80">
              <span className="text-sky-400 font-semibold">{formatFreqShort(hoverFreq)}</span>
              {effectiveTraces.map((tr) => {
                if (!tr.points.length || hoverFreq < tr.points[0].freq || hoverFreq > tr.points[tr.points.length - 1].freq)
                  return null;
                const p = findNearestPoint(tr.points, hoverFreq);
                if (!p) return null;
                const v = pointValue(p, kind);
                return (
                  <span key={tr.id} className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tr.color }} />
                    <span>{kind === 'vswr' ? v.toFixed(2) : `${v.toFixed(1)}${meta.unit}`}</span>
                  </span>
                );
              })}
            </div>
          )}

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
      </div>

      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h }}
        className="block cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          dragStartRef.current = null;
          setDragSel(null);
          setHoverFreq(null);
        }}
      />
    </div>
  );
};
