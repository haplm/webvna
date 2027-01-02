import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import type { AntennaSpec, PolarPatternPoint } from '../rf/antennaSpec';

interface RadiationPatternCardProps {
  spec: AntennaSpec | null;
  polarization?: string;
  onUpdateImage?: (dataUrl: string | null) => void;
  editable?: boolean;
}

const MIN_DB = -30;

function generateIdealizedPolar(
  radiationType: 'omni' | 'directional',
  plane: 'H' | 'V',
  beamwidthDeg: number | null,
  frontToBackDb: number | null
): PolarPatternPoint[] {
  const pts: PolarPatternPoint[] = [];
  if (radiationType === 'omni') {
    if (plane === 'H') {
      // Idealized azimuth circle (0 dB all around)
      for (let d = 0; d < 360; d += 10) {
        pts.push({ deg: d, db: 0 });
      }
      return pts;
    }
    // Idealized dipole/cloverleaf elevation doughnut (nulls at 0° zenith and 180° nadir)
    for (let d = 0; d < 360; d += 5) {
      const rad = (d * Math.PI) / 180;
      const amp = Math.abs(Math.sin(rad));
      const db = amp < 0.03 ? MIN_DB : Math.max(MIN_DB, 20 * Math.log10(amp));
      pts.push({ deg: d, db });
    }
    return pts;
  }

  // Directional main lobe centered at 0° (top)
  const bw = Math.max(15, Math.min(160, beamwidthDeg ?? 60));
  const halfBw = bw / 2;
  const f2b = Math.max(10, Math.min(30, frontToBackDb ?? 18));
  for (let d = 0; d < 360; d += 5) {
    const offAxis = d <= 180 ? d : 360 - d;
    let db: number;
    if (offAxis <= 95) {
      // Smooth Gaussian-like main lobe hitting -3 dB at halfBw
      db = -3 * Math.pow(offAxis / halfBw, 2);
      db = Math.max(-f2b, db);
    } else {
      // Modest back lobe
      const backAngle = (180 - offAxis) / 85;
      db = -f2b - 4 * Math.sin(backAngle * Math.PI);
    }
    pts.push({ deg: d, db: Math.max(MIN_DB, Math.min(0, db)) });
  }
  return pts;
}

function PolarSvg({
  title,
  subtitle,
  points,
  color,
  isMeasured,
}: {
  title: string;
  subtitle: string;
  points: PolarPatternPoint[];
  color: string;
  isMeasured: boolean;
}) {
  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 78;

  const dbToR = (db: number) => {
    const clamped = Math.max(MIN_DB, Math.min(0, db));
    return ((clamped - MIN_DB) / (0 - MIN_DB)) * maxR;
  };

  const pathD = points
    .map((pt, i) => {
      const r = dbToR(pt.db);
      // 0 deg = top (12 o'clock)
      const rad = ((pt.deg - 90) * Math.PI) / 180;
      const x = cx + r * Math.cos(rad);
      const y = cy + r * Math.sin(rad);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';

  const rings = [0, -3, -10, -20];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between gap-1 mb-1">
        <div>
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{title}</div>
          <div className="text-[10px] text-slate-500">{subtitle}</div>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
            isMeasured
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
              : 'border-slate-600/40 bg-slate-500/10 text-slate-400'
          }`}
        >
          {isMeasured ? 'Measured / Digitized' : 'Idealized Model'}
        </span>
      </div>

      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[210px] h-auto select-none">
        {/* Concentric dB rings */}
        {rings.map((db) => {
          const r = dbToR(db);
          return (
            <g key={db}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="currentColor"
                className={db === -3 ? 'text-amber-500/40' : 'text-slate-300 dark:text-slate-700/70'}
                strokeWidth={db === 0 ? 1.2 : 0.8}
                strokeDasharray={db === -3 ? '3 2' : undefined}
              />
              {db !== 0 && (
                <text
                  x={cx + 3}
                  y={cy - r + 9}
                  fontSize="8"
                  className="fill-slate-400 dark:fill-slate-500 font-mono"
                >
                  {db}dB
                </text>
              )}
            </g>
          );
        })}

        {/* Radial spokes every 30 deg */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x2 = cx + maxR * Math.cos(rad);
          const y2 = cy + maxR * Math.sin(rad);
          const lx = cx + (maxR + 13) * Math.cos(rad);
          const ly = cy + (maxR + 13) * Math.sin(rad);
          return (
            <g key={deg}>
              <line
                x1={cx}
                y1={cy}
                x2={x2}
                y2={y2}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth={deg % 90 === 0 ? 1 : 0.6}
              />
              {deg % 90 === 0 && (
                <text
                  x={lx}
                  y={ly + 3}
                  textAnchor="middle"
                  fontSize="9"
                  className="fill-slate-500 font-mono"
                >
                  {deg}°
                </text>
              )}
            </g>
          );
        })}

        {/* Pattern polygon */}
        <path
          d={pathD}
          fill={color}
          fillOpacity={0.22}
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export const RadiationPatternCard: React.FC<RadiationPatternCardProps> = ({
  spec,
  polarization,
  onUpdateImage,
  editable = false,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteHint, setPasteHint] = useState<string | null>(null);

  const radType = spec?.radiationType ?? 'omni';
  const hasMeasuredH = Boolean(spec?.pattern.polarH && spec.pattern.polarH.length >= 4);
  const hasMeasuredV = Boolean(spec?.pattern.polarV && spec.pattern.polarV.length >= 4);

  const ptsH = hasMeasuredH
    ? spec!.pattern.polarH!
    : generateIdealizedPolar(
        radType,
        'H',
        spec?.pattern.beamwidthH_deg ?? null,
        spec?.pattern.frontToBackDb ?? null
      );

  const ptsV = hasMeasuredV
    ? spec!.pattern.polarV!
    : generateIdealizedPolar(
        radType,
        'V',
        spec?.pattern.beamwidthV_deg ?? spec?.pattern.beamwidthH_deg ?? null,
        spec?.pattern.frontToBackDb ?? null
      );

  const loadImageFile = (file: File) => {
    if (!onUpdateImage) return;
    if (file.size > 1_500_000) {
      setPasteHint('Image too large (>1.5 MB). Please resize or screenshot a smaller crop.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateImage(reader.result);
        setPasteHint(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (!editable || !onUpdateImage) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          e.preventDefault();
          loadImageFile(f);
          return;
        }
      }
    }
  };

  return (
    <div
      className="space-y-3"
      onPaste={handlePaste}
      tabIndex={editable ? 0 : undefined}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <PolarSvg
          title="Azimuth (H-Plane)"
          subtitle={
            radType === 'omni'
              ? 'Top-down 360° horizon coverage'
              : `Horizontal lobe (${spec?.pattern.beamwidthH_deg ?? '~60'}° -3 dB)`
          }
          points={ptsH}
          color="#38bdf8"
          isMeasured={hasMeasuredH}
        />
        <PolarSvg
          title="Elevation (V-Plane)"
          subtitle={
            radType === 'omni'
              ? 'Side profile (zenith/nadir nulls at 0° / 180°)'
              : `Vertical lobe (${spec?.pattern.beamwidthV_deg ?? spec?.pattern.beamwidthH_deg ?? '~60'}° -3 dB)`
          }
          points={ptsV}
          color="#22c55e"
          isMeasured={hasMeasuredV}
        />
      </div>

      {/* Attached Datasheet / Anechoic Chamber Image */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <ImagePlus className="w-3.5 h-3.5 text-violet-400" />
            Datasheet / Chamber Radiation Pattern Image
            {polarization && (
              <span className="text-[10px] font-mono text-slate-500">({polarization})</span>
            )}
          </div>
          {editable && onUpdateImage && (
            <div className="flex items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadImageFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:border-sky-500 text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" /> Upload / Ctrl+V
              </button>
              {spec?.pattern.imageDataUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateImage(null)}
                  className="px-2 py-1 rounded-md border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
          )}
        </div>

        {pasteHint && <div className="text-[11px] text-amber-400">{pasteHint}</div>}

        {spec?.pattern.imageDataUrl ? (
          <div className="flex justify-center bg-white dark:bg-slate-900 rounded-lg p-2 border border-slate-200 dark:border-slate-800">
            <img
              src={spec.pattern.imageDataUrl}
              alt="Radiation pattern datasheet chart"
              className="max-h-72 object-contain rounded"
            />
          </div>
        ) : (
          <div className="text-[11px] text-slate-500 py-2">
            No datasheet chart image attached yet. Click <b>Upload</b> or click here and press{' '}
            <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">
              Ctrl+V
            </kbd>{' '}
            to paste a chamber chart screenshot — or let an AI agent populate{' '}
            <code className="text-[10px]">pattern.polarH / polarV</code> in JSON.
          </div>
        )}
      </div>
    </div>
  );
};
