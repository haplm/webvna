import React, { useEffect, useRef, useState } from 'react';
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

interface FrequencyChartProps {
  kind: FreqChartKind;
  points: SweepPoint[];
  referencePoints: SweepPoint[] | null;
  bands: MarkerBand[];
  markers: StandaloneMarker[];
  showBands: boolean;
  showChannels: boolean;
  dark: boolean;
  onSelectFreq?: (freqHz: number) => void;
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

function autoYRange(points: SweepPoint[], kind: FreqChartKind): [number, number] {
  if (kind === 'vswr') {
    if (!points.length) return [1.0, 3.0];
    const maxV = Math.max(...points.map((p) => pointValue(p, kind)));
    if (maxV <= 2.4) return [1.0, 2.5];
    if (maxV <= 3.0) return [1.0, 3.0];
    if (maxV <= 4.0) return [1.0, 4.0];
    if (maxV <= 6.0) return [1.0, 6.0];
    return [1.0, 10.0];
  }
  if (kind === 'rl') {
    if (!points.length) return [-30, 0];
    const minV = Math.min(...points.map((p) => pointValue(p, kind)));
    const lo = Math.max(-60, Math.floor(minV / 5) * 5 - 5);
    return [Math.min(-15, lo), 0];
  }
  if (kind === 's21') {
    if (!points.length) return [-80, 0];
    const vals = points.map((p) => pointValue(p, kind));
    const lo = Math.max(-90, Math.floor(Math.min(...vals) / 10) * 10 - 10);
    const hi = Math.min(10, Math.ceil(Math.max(...vals) / 10) * 10);
    return [lo, Math.max(lo + 20, hi)];
  }
  if (!points.length) return [0, 150];
  const maxZ = Math.max(...points.map((p) => pointValue(p, kind)));
  return [0, Math.min(500, Math.max(100, Math.ceil(maxZ / 25) * 25))];
}

export const FrequencyChart: React.FC<FrequencyChartProps> = ({
  kind,
  points,
  referencePoints,
  bands,
  markers,
  showBands,
  showChannels,
  dark,
  onSelectFreq,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 500, h: 280 });
  const [hoverPt, setHoverPt] = useState<SweepPoint | null>(null);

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
    const traceCol = dark ? meta.colorDark : meta.colorLight;
    const refCol = dark ? 'rgba(244,114,182,0.6)' : 'rgba(219,39,119,0.6)';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.w, size.h);

    const plotW = Math.max(20, size.w - padL - padR);
    const plotH = Math.max(20, size.h - padT - padB);

    const fStart = points.length ? points[0].freq : 4_500_000_000;
    const fStop = points.length > 1 ? points[points.length - 1].freq : fStart + 1_500_000_000;
    const [yMin, yMax] = autoYRange(points, kind);

    const xOf = (f: number) => padL + ((f - fStart) / Math.max(1, fStop - fStart)) * plotW;
    const yOf = (v: number) => padT + (1 - (v - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

    // 1. Shaded Marker Bands
    if (showBands) {
      for (const b of bands) {
        if (!b.enabled) continue;
        if (b.stopHz < fStart || b.startHz > fStop) continue;
        const x0 = Math.max(padL, xOf(b.startHz));
        const x1 = Math.min(padL + plotW, xOf(b.stopHz));
        if (x1 <= x0) continue;

        ctx.fillStyle = b.color + (dark ? '22' : '26');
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

        // Band label at top
        ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
        const lw = ctx.measureText(b.name).width;
        if (x1 - x0 >= Math.min(lw + 6, 36)) {
          ctx.fillStyle = b.color;
          ctx.textAlign = 'center';
          const lx = Math.max(x0 + lw / 2 + 3, Math.min((x0 + x1) / 2, x1 - lw / 2 - 3));
          ctx.fillText(b.name, lx, padT + 12);
        }
      }
    }

    // 2. Grid lines (Y ticks + X ticks)
    const yTicks = 6;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (let i = 0; i <= yTicks; i++) {
      const frac = i / yTicks;
      const val = yMin + frac * (yMax - yMin);
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.strokeStyle = i === 0 ? axisCol : gridCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = textCol;
      ctx.textAlign = 'right';
      const lbl = kind === 'vswr' ? val.toFixed(2) : val.toFixed(0);
      ctx.fillText(lbl, padL - 6, y + 3.5);
    }

    // Reference SWR=1.5 / 2.0 thresholds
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

    // 3. Staggered Band Channel Markers
    if (showBands && showChannels) {
      const chList: { band: MarkerBand; label: string; freqHz: number; color: string }[] = [];
      for (const b of bands) {
        if (!b.enabled) continue;
        for (const ch of b.channels) {
          if (ch.enabled && ch.freqHz >= fStart && ch.freqHz <= fStop) {
            chList.push({ band: b, label: ch.label, freqHz: ch.freqHz, color: ch.color || b.color });
          }
        }
      }
      chList.sort((a, b) => a.freqHz - b.freqHz);
      const rowRight: number[] = [];

      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const ch of chList) {
        const x = xOf(ch.freqHz);
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.strokeStyle = ch.color + '80';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        const lw = ctx.measureText(ch.label).width;
        const lx = Math.max(padL + 2, Math.min(x - lw / 2, padL + plotW - lw - 2));
        let row = 0;
        while (row < rowRight.length && lx < rowRight[row] + 4) row++;
        if (row < 4) {
          rowRight[row] = lx + lw;
          ctx.fillStyle = ch.color;
          ctx.textAlign = 'left';
          ctx.fillText(ch.label, lx, padT + 24 + row * 12);
        }
      }
    }

    // 4. Reference trace
    if (referencePoints && referencePoints.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      referencePoints.forEach((p, idx) => {
        const x = xOf(p.freq);
        const y = yOf(pointValue(p, kind));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = refCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Main live trace + subtle gradient fill
    if (points.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      ctx.beginPath();
      points.forEach((p, idx) => {
        const x = xOf(p.freq);
        const y = yOf(pointValue(p, kind));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = traceCol;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle fill beneath curve
      const lastX = xOf(points[points.length - 1].freq);
      const firstX = xOf(points[0].freq);
      ctx.lineTo(lastX, padT + plotH);
      ctx.lineTo(firstX, padT + plotH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, traceCol + (dark ? '26' : '20'));
      grad.addColorStop(1, traceCol + '00');
      ctx.fillStyle = grad;
      ctx.fill();

      // Channel dots on trace
      if (showBands && showChannels) {
        for (const b of bands) {
          if (!b.enabled) continue;
          for (const ch of b.channels) {
            if (!ch.enabled || ch.freqHz < fStart || ch.freqHz > fStop) continue;
            const nearest = findNearestPoint(points, ch.freqHz);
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

      // Standalone markers
      markers.forEach((m, idx) => {
        if (m.freqHz < fStart || m.freqHz > fStop) return;
        const nearest = findNearestPoint(points, m.freqHz);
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

      ctx.restore();
    }

    // 6. Hover crosshair
    if (hoverPt && hoverPt.freq >= fStart && hoverPt.freq <= fStop) {
      const x = xOf(hoverPt.freq);
      const y = yOf(pointValue(hoverPt, kind));
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.strokeStyle = dark ? 'rgba(248,250,252,0.45)' : 'rgba(15,23,42,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = traceCol;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.restore();
  }, [points, referencePoints, bands, markers, showBands, showChannels, dark, size, kind, hoverPt, meta]);

  const handlePointer = (e: React.MouseEvent<HTMLCanvasElement>, click = false) => {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const plotW = Math.max(20, size.w - padL - padR);
    if (mx < padL || mx > padL + plotW) {
      setHoverPt(null);
      return;
    }
    const fStart = points[0].freq;
    const fStop = points[points.length - 1].freq;
    const freq = fStart + ((mx - padL) / plotW) * (fStop - fStart);
    const nearest = findNearestPoint(points, freq);
    setHoverPt(nearest);
    if (click && nearest && onSelectFreq) {
      onSelectFreq(nearest.freq);
    }
  };

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full min-h-[220px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden select-none"
    >
      <div className="absolute top-2 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <span className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
          {meta.title} {meta.unit ? `(${meta.unit})` : ''}
        </span>
        {hoverPt && (
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900/90 text-slate-100 border border-slate-700/80">
            <span className="text-sky-400 font-semibold">{formatFreqShort(hoverPt.freq)}</span>
            {' · '}
            SWR {s11ToSwr(hoverPt.s11).toFixed(2)}
            {' · '}
            {sToLogMagDb(hoverPt.s11).toFixed(1)} dB
            {' · '}
            {formatImpedance(s11ToImpedance(hoverPt.s11))}
          </span>
        )}
      </div>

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
