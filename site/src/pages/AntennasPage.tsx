import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  GitCompareArrows,
  Layers,
  Maximize2,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Code } from '@astryxdesign/core/Code';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { getApplicableBands, type SiteRfBand } from '../data/rfBands';
import { SiteAiHelpButton } from '../components/SiteAiHelpButton';

const API_BASE = 'https://api.webvna.app';
const APP_URL = 'https://app.webvna.app';

const VARIANT_PALETTE = ['#38bdf8', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#fb7185', '#2dd4bf', '#facc15'];

interface AntennaSpecSummary {
  radiationType?: string;
  gain?: { value?: number | null; nominalDb?: number | null; unit?: string; atFreqMhz?: number | null; basis?: string };
  bandwidth?: { minMhz?: number | null; maxMhz?: number | null; specMaxSwr?: number | null };
  circularity?: { axialRatioDb?: number | null; axialRatioRaw?: string | null };
  pattern?: { beamwidthH_deg?: number | null; beamwidthV_deg?: number | null };
  efficiency?: { pct?: number | null; basis?: string };
  provenance?: { sourceTier?: string; notes?: string };
}

interface QcSummary {
  healthyCount: number;
  defectCount: number;
  totalEvaluated: number;
  defectRatePct: number;
  warningLevel: 'none' | 'info' | 'low' | 'watch' | 'high';
  label: string | null;
}

interface AntennaItem {
  id: string;
  slug: string;
  brand_name: string;
  model: string;
  category: string;
  domain?: string | null;
  application?: string | null;
  form_factor?: string | null;
  target_bands: string[];
  antenna_type: string;
  polarization: string;
  connector: string;
  length_mm: number | null;
  nominal_freq_mhz: number | null;
  spec?: AntennaSpecSummary | null;
  sample_count: number;
  grade_a_count: number;
  defect_count?: number;
  qc?: QcSummary;
  median_min_swr: number | null;
  median_min_swr_hz: number | null;
  median_bw15_mhz: number | null;
  median_bw20_mhz: number | null;
  updated_at: number;
}

interface MedianCurveBin {
  f: number;
  swrMed: number;
  swrP25: number;
  swrP75: number;
  rlMed: number;
  rlP25: number;
  rlP75: number;
  reMed: number;
  imMed: number;
  n: number;
}

interface MedianCurve {
  sampleCount: number;
  gradeACount: number;
  usedHighGradeOnly: boolean;
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrHz: number;
  bw15Mhz: number;
  bw20Mhz: number;
  bins: MedianCurveBin[];
  variants?: VariantCurve[];
}

interface VariantCurve extends MedianCurve {
  key: string;
  label: string;
  polarization: string | null;
  connector: string | null;
  lengthMm: number | null;
}

interface SiblingVariant {
  id: string;
  slug: string;
  polarization: string;
  connector: string;
  length_mm: number | null;
  sample_count: number;
  grade_a_count: number;
  median_min_swr: number | null;
  median_min_swr_hz: number | null;
  medianCurve: MedianCurve | null;
}

interface DefectCurve {
  id: string;
  label: string;
  notes: string | null;
  moderationNote: string | null;
  qualityGrade: 'A' | 'B' | 'C';
  contributor: string | null;
  minSwr: number;
  minSwrHz: number;
  bw15Mhz: number;
  bw20Mhz: number;
  createdAt: number;
  bins: MedianCurveBin[];
}

interface MeasurementRow {
  id: string;
  vna_model: string;
  vna_firmware?: string | null;
  cal_quality: string;
  mount_env: string;
  adapter_type: string;
  quality_grade: 'A' | 'B' | 'C';
  contributor: string | null;
  notes: string | null;
  moderation_note?: string | null;
  spec_check_status?: string;
  spec_check_notes?: string[];
  variant_polarization?: string | null;
  variant_connector?: string | null;
  variant_length_mm?: number | null;
  start_hz: number;
  stop_hz: number;
  point_count: number;
  min_swr: number;
  min_swr_hz: number;
  best_rl_db: number;
  bw15_mhz: number;
  bw20_mhz: number;
  created_at: number;
}

interface GroupedModel {
  key: string;
  primary: AntennaItem;
  members: AntennaItem[];
  totalSamples: number;
  totalGradeA: number;
  totalDefects: number;
  qcWarningLevel: QcSummary['warningLevel'];
  qcDefectRatePct: number;
  bestMinSwr: number | null;
  bestMinSwrHz: number | null;
  bestBw15Mhz: number | null;
  variantSummary: string;
  spec: AntennaSpecSummary | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  fpv_video: 'FPV Video',
  fpv_control: 'RC Control',
  ham: 'HAM Radio',
  cb_pmr: 'PMR / CB',
  lora_iot: 'LoRa / IoT',
  wifi_cell: 'Wi-Fi / Cell',
  aviation_sat: 'ADS-B / RF',
  other: 'DIY / Other',
};

const SOURCE_TIER_LABELS: Record<string, string> = {
  anechoic_lab: 'Anechoic Lab',
  open_source_design: 'Open-Source Design',
  manufacturer_detailed: 'Manufacturer Spec',
  retail_spec: 'Retail Spec',
  estimated: 'Estimated',
};

function getSpecGain(spec?: AntennaSpecSummary | null): { value: number; unit: string } | null {
  if (!spec?.gain) return null;
  const val = spec.gain.value ?? spec.gain.nominalDb;
  if (val == null || !Number.isFinite(val)) return null;
  return { value: val, unit: spec.gain.unit || 'dBi' };
}

function fmtFreq(hz: number | null | undefined): string {
  if (!hz) return '—';
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(3)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
  return `${(hz / 1e3).toFixed(1)} kHz`;
}

function fmtCal(c: string): string {
  if (c === 'sol_connector') return 'SOL @ Connector';
  if (c === 'sol_vna') return 'SOL @ VNA Port';
  return 'Uncalibrated';
}

function fmtEnv(e: string): string {
  if (e === 'free_space') return 'Free Space';
  if (e === 'mounted') return 'Mounted';
  return 'Handheld';
}

function swrBadgeVariant(swr: number | null): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (swr === null) return 'neutral';
  if (swr <= 1.35) return 'success';
  if (swr <= 1.6) return 'info';
  if (swr <= 2.0) return 'warning';
  return 'error';
}

function measurementVariantLabel(m: MeasurementRow, ant: AntennaItem): string {
  const pol = m.variant_polarization || ant.polarization;
  const conn = m.variant_connector || ant.connector;
  const len = m.variant_length_mm ?? ant.length_mm;
  return [pol, conn, len ? `${len}mm` : null].filter(Boolean).join(' · ') || 'Standard';
}

function groupAntennasByModel(items: AntennaItem[]): GroupedModel[] {
  const map = new Map<string, AntennaItem[]>();
  for (const a of items) {
    const key = `${a.brand_name.toLowerCase().trim()}::${a.model.toLowerCase().trim()}`;
    const arr = map.get(key);
    if (arr) arr.push(a);
    else map.set(key, [a]);
  }

  const groups: GroupedModel[] = [];
  for (const [key, members] of map.entries()) {
    const sorted = [...members].sort((a, b) => {
      if (b.sample_count !== a.sample_count) return b.sample_count - a.sample_count;
      if ((b.spec ? 1 : 0) !== (a.spec ? 1 : 0)) return (b.spec ? 1 : 0) - (a.spec ? 1 : 0);
      return a.slug.localeCompare(b.slug);
    });
    const primary = sorted[0];
    const totalSamples = sorted.reduce((acc, x) => acc + x.sample_count, 0);
    const totalGradeA = sorted.reduce((acc, x) => acc + x.grade_a_count, 0);
    const totalDefects = sorted.reduce((acc, x) => acc + (x.defect_count ?? 0), 0);
    const totalEval = totalSamples + totalDefects;
    const qcDefectRatePct = totalEval > 0 ? Math.round((totalDefects / totalEval) * 1000) / 10 : 0;
    const qcWarningLevel: QcSummary['warningLevel'] =
      totalDefects === 0
        ? 'none'
        : totalEval < 3
          ? 'info'
          : qcDefectRatePct > 30 || totalDefects >= 3
            ? 'high'
            : qcDefectRatePct >= 15
              ? 'watch'
              : 'low';
    const measured = sorted.filter((x) => x.sample_count > 0 && x.median_min_swr != null);
    let bestMinSwr: number | null = null;
    let bestMinSwrHz: number | null = null;
    let bestBw15Mhz: number | null = null;
    if (measured.length) {
      const best = [...measured].sort((a, b) => (a.median_min_swr ?? 99) - (b.median_min_swr ?? 99))[0];
      bestMinSwr = best.median_min_swr;
      bestMinSwrHz = best.median_min_swr_hz;
      bestBw15Mhz = best.median_bw15_mhz;
    }

    const pols = Array.from(new Set(sorted.map((x) => x.polarization).filter(Boolean)));
    const conns = Array.from(new Set(sorted.map((x) => x.connector).filter(Boolean)));
    const lens = Array.from(new Set(sorted.map((x) => x.length_mm).filter((x): x is number => Boolean(x)))).sort(
      (a, b) => a - b
    );
    const variantSummary = [
      pols.join('/'),
      conns.join('/'),
      lens.length ? lens.map((l) => `${l}mm`).join('/') : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const spec = sorted.find((x) => Boolean(x.spec))?.spec ?? null;
    groups.push({
      key,
      primary,
      members: sorted,
      totalSamples,
      totalGradeA,
      totalDefects,
      qcWarningLevel,
      qcDefectRatePct,
      bestMinSwr,
      bestMinSwrHz,
      bestBw15Mhz,
      variantSummary,
      spec,
    });
  }
  return groups;
}

interface OverlaySeries {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  curve: MedianCurve;
}

function interpolateBin(bins: MedianCurveBin[], freqHz: number): MedianCurveBin | null {
  if (!bins.length) return null;
  if (freqHz <= bins[0].f) return bins[0];
  if (freqHz >= bins[bins.length - 1].f) return bins[bins.length - 1];
  let lo = 0;
  let hi = bins.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (bins[mid].f <= freqHz) lo = mid;
    else hi = mid;
  }
  const a = bins[lo];
  const b = bins[hi];
  const t = b.f === a.f ? 0 : (freqHz - a.f) / (b.f - a.f);
  return {
    f: freqHz,
    swrMed: a.swrMed + (b.swrMed - a.swrMed) * t,
    swrP25: a.swrP25 + (b.swrP25 - a.swrP25) * t,
    swrP75: a.swrP75 + (b.swrP75 - a.swrP75) * t,
    rlMed: a.rlMed + (b.rlMed - a.rlMed) * t,
    rlP25: a.rlP25 + (b.rlP25 - a.rlP25) * t,
    rlP75: a.rlP75 + (b.rlP75 - a.rlP75) * t,
    reMed: a.reMed + (b.reMed - a.reMed) * t,
    imMed: a.imMed + (b.imMed - a.imMed) * t,
    n: a.n,
  };
}

const MedianCurveChart: React.FC<{
  curve?: MedianCurve | null;
  overlaySeries?: OverlaySeries[];
  mode: 'swr' | 'rl';
  activeBands?: SiteRfBand[];
  showChannelLabels?: boolean;
  zoomRange?: [number, number] | null;
  onZoomChange?: (range: [number, number] | null) => void;
  expanded?: boolean;
}> = ({
  curve,
  overlaySeries,
  mode,
  activeBands = [],
  showChannelLabels = true,
  zoomRange = null,
  onZoomChange,
  expanded = false,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [dragCurrX, setDragCurrX] = useState<number | null>(null);
  const [hoverFreq, setHoverFreq] = useState<number | null>(null);

  const W = expanded ? 1160 : 760;
  const H = expanded ? 460 : 290;
  const padL = 52;
  const padR = 26;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const clipId = `plot-clip-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isOverlay = Boolean(overlaySeries && overlaySeries.length > 0);
  const allBins = isOverlay
    ? overlaySeries!.flatMap((s) => s.curve.bins)
    : curve?.bins ?? [];

  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (const b of allBins) {
    if (b.f < dataMin) dataMin = b.f;
    if (b.f > dataMax) dataMax = b.f;
  }
  if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) {
    dataMin = 0;
    dataMax = 1;
  }

  const fMin = zoomRange ? Math.max(dataMin, zoomRange[0]) : dataMin;
  const fMax = zoomRange ? Math.min(dataMax, zoomRange[1]) : dataMax;
  const fSpan = Math.max(1, fMax - fMin);

  const yMin = mode === 'swr' ? 1.0 : -35;
  const yMax = mode === 'swr' ? 3.5 : 0;

  const mapX = (f: number) => padL + ((f - fMin) / fSpan) * plotW;
  const unmapX = (x: number) => fMin + ((x - padL) / plotW) * fSpan;
  const mapY = (v: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, v));
    return padT + (1 - (clamped - yMin) / (yMax - yMin)) * plotH;
  };

  const yTicks = mode === 'swr' ? [1.0, 1.5, 2.0, 2.5, 3.0, 3.5] : [0, -5, -10, -15, -20, -25, -30, -35];
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => fMin + t * fSpan);

  const accent = mode === 'swr' ? '#38bdf8' : '#34d399';
  const fillBand = mode === 'swr' ? 'rgba(56,189,248,0.18)' : 'rgba(52,211,153,0.18)';

  const clientXToSvgX = (clientX: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return null;
    return ((clientX - rect.left) / rect.width) * W;
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onZoomChange) return;
    const sx = clientXToSvgX(e.clientX);
    if (sx === null || sx < padL || sx > W - padR) return;
    setDragStartX(sx);
    setDragCurrX(sx);
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const sx = clientXToSvgX(e.clientX);
    if (sx === null) return;
    const clampedX = Math.max(padL, Math.min(W - padR, sx));
    if (dragStartX !== null) {
      setDragCurrX(clampedX);
    }
    if (sx >= padL && sx <= W - padR) {
      setHoverFreq(unmapX(sx));
    } else {
      setHoverFreq(null);
    }
  };

  const handleMouseUp = () => {
    if (dragStartX !== null && dragCurrX !== null && onZoomChange) {
      const x0 = Math.min(dragStartX, dragCurrX);
      const x1 = Math.max(dragStartX, dragCurrX);
      if (x1 - x0 >= 14) {
        onZoomChange([unmapX(x0), unmapX(x1)]);
      }
    }
    setDragStartX(null);
    setDragCurrX(null);
  };

  const visibleBands = activeBands.filter((b) => b.stopHz >= fMin && b.startHz <= fMax);

  const hoverReadouts = useMemo(() => {
    if (hoverFreq === null) return [];
    if (isOverlay) {
      return overlaySeries!.map((s) => {
        const b = interpolateBin(s.curve.bins, hoverFreq);
        return {
          label: s.label,
          color: s.color,
          val: b ? (mode === 'swr' ? b.swrMed.toFixed(2) : `${b.rlMed.toFixed(1)} dB`) : '—',
          y: b ? mapY(mode === 'swr' ? b.swrMed : b.rlMed) : null,
        };
      });
    }
    if (curve) {
      const b = interpolateBin(curve.bins, hoverFreq);
      return [
        {
          label: curve.sampleCount > 1 ? 'Median' : 'Sweep',
          color: accent,
          val: b
            ? mode === 'swr'
              ? `${b.swrMed.toFixed(2)}${curve.sampleCount > 1 ? ` (${b.swrP25.toFixed(2)}–${b.swrP75.toFixed(2)})` : ''}`
              : `${b.rlMed.toFixed(1)} dB`
            : '—',
          y: b ? mapY(mode === 'swr' ? b.swrMed : b.rlMed) : null,
        },
      ];
    }
    return [];
  }, [hoverFreq, isOverlay, overlaySeries, curve, mode]);

  if (!allBins.length) return null;

  return (
    <div style={{ position: 'relative', userSelect: 'none' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setHoverFreq(null);
          if (dragStartX !== null) handleMouseUp();
        }}
        onDoubleClick={() => onZoomChange?.(null)}
        style={{
          width: '100%',
          height: 'auto',
          borderRadius: 12,
          background: '#090e1a',
          border: '1px solid rgba(148,163,184,0.2)',
          display: 'block',
          cursor: onZoomChange ? 'crosshair' : 'default',
        }}
        role="img"
        aria-label={mode === 'swr' ? 'Community Median VSWR Chart' : 'Community Median Return Loss Chart'}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={padL} y={padT} width={plotW} height={plotH} />
          </clipPath>
        </defs>

        {/* Horizontal grid */}
        {yTicks.map((yt) => {
          const y = mapY(yt);
          const isGuide = (mode === 'swr' && (yt === 1.5 || yt === 2.0)) || (mode === 'rl' && yt === -10);
          return (
            <g key={yt}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={
                  isGuide
                    ? yt === 1.5
                      ? 'rgba(52,211,153,0.45)'
                      : 'rgba(251,191,36,0.45)'
                    : 'rgba(148,163,184,0.14)'
                }
                strokeDasharray={isGuide ? '4 4' : undefined}
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize={expanded ? 11 : 10} fill="#94a3b8" fontFamily="monospace">
                {mode === 'swr' ? yt.toFixed(1) : `${yt}`}
              </text>
            </g>
          );
        })}

        {/* Vertical X ticks */}
        {xTicks.map((xt, idx) => {
          const x = mapX(xt);
          const anchor = idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle';
          return (
            <g key={idx}>
              <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="rgba(148,163,184,0.1)" />
              <text x={x} y={H - 12} textAnchor={anchor} fontSize={expanded ? 11 : 10} fill="#94a3b8" fontFamily="monospace">
                {fmtFreq(xt)}
              </text>
            </g>
          );
        })}

        {/* Clipped Plot Area: Band Overlays + Curves */}
        <g clipPath={`url(#${clipId})`}>
          {/* Applicable RF Band Shaded Regions & Row-Aligned Channel Markers */}
          {visibleBands.map((band, bandIdx) => {
            const bx0 = Math.max(padL, mapX(band.startHz));
            const bx1 = Math.min(W - padR, mapX(band.stopHz));
            const bw = Math.max(1, bx1 - bx0);
            const rowY = padT + 14 + bandIdx * (expanded ? 16 : 13);

            return (
              <g key={band.id}>
                <rect
                  x={bx0}
                  y={padT}
                  width={bw}
                  height={plotH}
                  fill={band.color}
                  fillOpacity={0.08}
                />
                <line
                  x1={bx0}
                  y1={padT}
                  x2={bx0}
                  y2={padT + plotH}
                  stroke={band.color}
                  strokeOpacity={0.4}
                  strokeDasharray="3 3"
                />
                <line
                  x1={bx1}
                  y1={padT}
                  x2={bx1}
                  y2={padT + plotH}
                  stroke={band.color}
                  strokeOpacity={0.4}
                  strokeDasharray="3 3"
                />
                {showChannelLabels &&
                  band.channels.map((ch) => {
                    if (ch.freqHz < fMin || ch.freqHz > fMax) return null;
                    const cx = mapX(ch.freqHz);
                    return (
                      <g key={`${band.id}-${ch.label}`}>
                        <line
                          x1={cx}
                          y1={padT}
                          x2={cx}
                          y2={padT + plotH}
                          stroke={band.color}
                          strokeOpacity={0.22}
                          strokeDasharray="2 3"
                        />
                        <text
                          x={cx}
                          y={rowY}
                          textAnchor="middle"
                          fontSize={expanded ? 10.5 : 9}
                          fontWeight="700"
                          fill={band.color}
                          fontFamily="monospace"
                        >
                          {ch.label}
                        </text>
                      </g>
                    );
                  })}
              </g>
            );
          })}

          {/* Curves */}
          {isOverlay ? (
            overlaySeries!.map((s) => {
              const d = s.curve.bins
                .map(
                  (b, i) =>
                    `${i === 0 ? 'M' : 'L'}${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrMed : b.rlMed).toFixed(1)}`
                )
                .join(' ');
              return (
                <g key={s.key}>
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.dashed ? (expanded ? 2.2 : 1.9) : expanded ? 2.6 : 2.2}
                    strokeDasharray={s.dashed ? '6 4' : undefined}
                    strokeOpacity={s.dashed ? 0.88 : 1}
                    strokeLinejoin="round"
                  />
                  {mode === 'swr' && s.curve.minSwrHz >= fMin && s.curve.minSwrHz <= fMax && (
                    <circle
                      cx={mapX(s.curve.minSwrHz)}
                      cy={mapY(s.curve.minSwr)}
                      r={expanded ? 4.5 : 3.8}
                      fill="#090e1a"
                      stroke={s.color}
                      strokeWidth={2}
                    />
                  )}
                </g>
              );
            })
          ) : (
            curve && (
              <>
                {curve.sampleCount > 1 && (
                  <polygon
                    points={`${curve.bins
                      .map(
                        (b) =>
                          `${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrP75 : b.rlP75).toFixed(1)}`
                      )
                      .join(' ')} ${[...curve.bins]
                      .reverse()
                      .map(
                        (b) =>
                          `${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrP25 : b.rlP25).toFixed(1)}`
                      )
                      .join(' ')}`}
                    fill={fillBand}
                  />
                )}
                <path
                  d={curve.bins
                    .map(
                      (b, i) =>
                        `${i === 0 ? 'M' : 'L'}${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrMed : b.rlMed).toFixed(1)}`
                    )
                    .join(' ')}
                  fill="none"
                  stroke={accent}
                  strokeWidth={expanded ? 2.6 : 2.2}
                  strokeLinejoin="round"
                />
                {mode === 'swr' && curve.minSwrHz >= fMin && curve.minSwrHz <= fMax && (
                  <g>
                    <circle
                      cx={mapX(curve.minSwrHz)}
                      cy={mapY(curve.minSwr)}
                      r={4.5}
                      fill="#090e1a"
                      stroke="#34d399"
                      strokeWidth={2}
                    />
                    <text
                      x={Math.min(W - padR - 110, Math.max(padL + 8, mapX(curve.minSwrHz) + 8))}
                      y={Math.max(padT + 14, mapY(curve.minSwr) - 8)}
                      fontSize={11}
                      fontWeight="700"
                      fill="#34d399"
                      fontFamily="monospace"
                    >
                      min {curve.minSwr.toFixed(2)} @ {fmtFreq(curve.minSwrHz)}
                    </text>
                  </g>
                )}
              </>
            )
          )}

          {/* Drag-to-zoom selection highlight */}
          {dragStartX !== null && dragCurrX !== null && Math.abs(dragCurrX - dragStartX) > 4 && (
            <rect
              x={Math.min(dragStartX, dragCurrX)}
              y={padT}
              width={Math.abs(dragCurrX - dragStartX)}
              height={plotH}
              fill="rgba(56,189,248,0.22)"
              stroke="#38bdf8"
              strokeWidth={1}
            />
          )}

          {/* Hover crosshair & dots */}
          {hoverFreq !== null && hoverFreq >= fMin && hoverFreq <= fMax && (
            <g>
              <line
                x1={mapX(hoverFreq)}
                y1={padT}
                x2={mapX(hoverFreq)}
                y2={padT + plotH}
                stroke="rgba(248,250,252,0.45)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {hoverReadouts.map(
                (r) =>
                  r.y !== null && (
                    <circle
                      key={r.label}
                      cx={mapX(hoverFreq)}
                      cy={r.y}
                      r={4}
                      fill={r.color}
                      stroke="#090e1a"
                      strokeWidth={1.6}
                    />
                  )
              )}
            </g>
          )}
        </g>
      </svg>

      {/* Hover readout pill strip */}
      {hoverFreq !== null && hoverReadouts.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 58,
            bottom: 40,
            background: 'rgba(9, 14, 26, 0.92)',
            border: '1px solid rgba(148,163,184,0.32)',
            borderRadius: 8,
            padding: '5px 9px',
            fontSize: 11,
            fontFamily: 'ui-monospace, monospace',
            color: '#e2e8f0',
            pointerEvents: 'none',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px 12px',
            maxWidth: 'calc(100% - 80px)',
          }}
        >
          <strong style={{ color: '#f8fafc' }}>{fmtFreq(hoverFreq)}</strong>
          {hoverReadouts.map((r) => (
            <span key={r.label} style={{ color: r.color }}>
              {r.label}: <strong>{r.val}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface AntennasPageProps {
  selectedSlug: string | null;
  onSelectAntenna: (slug: string | null) => void;
}

export const AntennasPage: React.FC<AntennasPageProps> = ({ selectedSlug, onSelectAntenna }) => {
  const [antennas, setAntennas] = useState<AntennaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'measured' | 'catalog'>('measured');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [onlyWithSpecs, setOnlyWithSpecs] = useState(false);

  // Detail state
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    antenna: AntennaItem;
    qc?: QcSummary;
    medianCurve: MedianCurve | null;
    defectCurves?: DefectCurve[];
    variantCurves?: VariantCurve[];
    siblingVariants?: SiblingVariant[];
    measurements: MeasurementRow[];
    defectMeasurements?: MeasurementRow[];
  } | null>(null);
  const [selectedVariantMode, setSelectedVariantMode] = useState<string>('overlay');
  const [qcViewMode, setQcViewMode] = useState<'healthy' | 'compare' | 'defects'>('healthy');
  const [activeBandIds, setActiveBandIds] = useState<string[]>([]);
  const [showChannelLabels, setShowChannelLabels] = useState(true);
  const [zoomRange, setZoomRange] = useState<[number, number] | null>(null);
  const [maximizedChart, setMaximizedChart] = useState<'swr' | 'rl' | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!maximizedChart) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximizedChart(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximizedChart]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}/v1/catalog`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        const list: AntennaItem[] = d.antennas || [];
        setAntennas(list);
        const hasMeasured = list.some((a) => a.sample_count > 0);
        setActiveTab(hasMeasured ? 'measured' : 'catalog');
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedSlug) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    setDetailErr(null);
    fetch(`${API_BASE}/v1/antennas/${encodeURIComponent(selectedSlug)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        setDetail(d);
        const vcCount =
          (Array.isArray(d.variantCurves) ? d.variantCurves.length : 0) +
          (Array.isArray(d.siblingVariants)
            ? d.siblingVariants.filter((s: SiblingVariant) => Boolean(s.medianCurve)).length
            : 0);
        setSelectedVariantMode(vcCount >= 2 ? 'overlay' : 'all');
        setQcViewMode('healthy');
        setZoomRange(null);
        setMaximizedChart(null);
        const spanStart =
          d.medianCurve?.startHz ??
          (Array.isArray(d.defectCurves) && d.defectCurves[0]?.bins?.length
            ? d.defectCurves[0].bins[0].f
            : null);
        const spanStop =
          d.medianCurve?.stopHz ??
          (Array.isArray(d.defectCurves) && d.defectCurves[0]?.bins?.length
            ? d.defectCurves[0].bins[d.defectCurves[0].bins.length - 1].f
            : null);
        if (spanStart != null && spanStop != null) {
          const applicable = getApplicableBands(spanStart, spanStop);
          const defaults = applicable.filter((b) => b.defaultActive).map((b) => b.id);
          setActiveBandIds(defaults.length ? defaults : applicable.slice(0, 1).map((b) => b.id));
        } else {
          setActiveBandIds([]);
        }
      })
      .catch((e) => setDetailErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setDetailLoading(false));
  }, [selectedSlug]);

  // Group into primary models so multi-variant models appear once cleanly
  const allGroupedModels = useMemo(() => groupAntennasByModel(antennas), [antennas]);
  const measuredGroups = useMemo(
    () => allGroupedModels.filter((g) => g.totalSamples > 0 || g.totalDefects > 0),
    [allGroupedModels]
  );

  const baseGroups = useMemo(() => {
    if (activeTab === 'measured') return measuredGroups;
    return onlyWithSpecs ? allGroupedModels.filter((g) => Boolean(g.spec)) : allGroupedModels;
  }, [allGroupedModels, measuredGroups, activeTab, onlyWithSpecs]);

  // Only show categories that actually have >= 1 model in the active tab
  const nonEmptyCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of baseGroups) {
      counts.set(g.primary.category, (counts.get(g.primary.category) ?? 0) + 1);
    }
    return Object.entries(CATEGORY_LABELS)
      .filter(([id]) => (counts.get(id) ?? 0) > 0)
      .map(([id, label]) => ({ id, label, count: counts.get(id) ?? 0 }));
  }, [baseGroups]);

  useEffect(() => {
    if (category !== 'all' && !nonEmptyCategories.some((c) => c.id === category)) {
      setCategory('all');
    }
  }, [category, nonEmptyCategories]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseGroups
      .filter((g) => {
        if (category !== 'all' && g.primary.category !== category) return false;
        if (!q) return true;
        return `${g.primary.brand_name} ${g.primary.model} ${g.variantSummary} ${g.primary.target_bands.join(' ')}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (b.totalSamples !== a.totalSamples) return b.totalSamples - a.totalSamples;
        const aSpec = a.spec ? 1 : 0;
        const bSpec = b.spec ? 1 : 0;
        if (bSpec !== aSpec) return bSpec - aSpec;
        return `${a.primary.brand_name} ${a.primary.model}`.localeCompare(
          `${b.primary.brand_name} ${b.primary.model}`
        );
      });
  }, [baseGroups, category, query]);

  const curatedSpecCount = useMemo(
    () => allGroupedModels.filter((g) => Boolean(g.spec)).length,
    [allGroupedModels]
  );
  const totalMeasurements = useMemo(
    () => antennas.reduce((acc, a) => acc + a.sample_count, 0),
    [antennas]
  );

  // Build unified list of all measured subvariant series for the detail page
  const detailSubvariants = useMemo<OverlaySeries[]>(() => {
    if (!detail) return [];
    const out: OverlaySeries[] = [];
    const vc = detail.variantCurves?.length
      ? detail.variantCurves
      : detail.medianCurve?.variants ?? [];

    for (const v of vc) {
      if (!v.bins?.length) continue;
      out.push({
        key: `v:${v.key}`,
        label: v.label,
        color: VARIANT_PALETTE[out.length % VARIANT_PALETTE.length],
        curve: v,
      });
    }

    // If no measurement-level variants array yet, fall back to primary median curve
    if (out.length === 0 && detail.medianCurve?.bins?.length) {
      const label = [
        detail.antenna.polarization,
        detail.antenna.connector,
        detail.antenna.length_mm ? `${detail.antenna.length_mm}mm` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      out.push({
        key: 'primary',
        label: label || 'Standard',
        color: VARIANT_PALETTE[0],
        curve: detail.medianCurve,
      });
    }

    // Add measured sibling catalog variants (e.g. LHCP / uFL siblings of the same model)
    for (const sib of detail.siblingVariants ?? []) {
      if (!sib.medianCurve?.bins?.length) continue;
      const sibLabel = [sib.polarization, sib.connector, sib.length_mm ? `${sib.length_mm}mm` : null]
        .filter(Boolean)
        .join(' · ');
      out.push({
        key: `sib:${sib.slug}`,
        label: sibLabel || sib.slug,
        color: VARIANT_PALETTE[out.length % VARIANT_PALETTE.length],
        curve: sib.medianCurve,
      });
    }
    return out;
  }, [detail]);

  const defectOverlaySeries = useMemo<OverlaySeries[]>(() => {
    const dCurves = detail?.defectCurves ?? [];
    const DEFECT_COLORS = ['#fb7185', '#f97316', '#f43f5e', '#fb923c', '#e11d48'];
    return dCurves
      .filter((dc) => dc.bins?.length >= 2)
      .map((dc, idx) => ({
        key: `def:${dc.id}`,
        label: `Defect #${idx + 1} (${dc.label})`,
        color: DEFECT_COLORS[idx % DEFECT_COLORS.length],
        dashed: true,
        curve: {
          sampleCount: 1,
          gradeACount: dc.qualityGrade === 'A' ? 1 : 0,
          usedHighGradeOnly: false,
          startHz: dc.bins[0].f,
          stopHz: dc.bins[dc.bins.length - 1].f,
          minSwr: dc.minSwr,
          minSwrHz: dc.minSwrHz,
          bw15Mhz: dc.bw15Mhz,
          bw20Mhz: dc.bw20Mhz,
          bins: dc.bins,
        },
      }));
  }, [detail]);

  const applicableBands = useMemo(() => {
    const startHz =
      detail?.medianCurve?.startHz ??
      (defectOverlaySeries[0]?.curve.startHz ?? null);
    const stopHz =
      detail?.medianCurve?.stopHz ??
      (defectOverlaySeries[0]?.curve.stopHz ?? null);
    if (startHz == null || stopHz == null) return [];
    return getApplicableBands(startHz, stopHz);
  }, [detail, defectOverlaySeries]);

  const activeBands = useMemo(
    () => applicableBands.filter((b) => activeBandIds.includes(b.id)),
    [applicableBands, activeBandIds]
  );

  const toggleBandId = (id: string) => {
    setActiveBandIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadS1P = async (m: MeasurementRow, antenna: AntennaItem) => {
    setDownloadingId(m.id);
    try {
      const res = await fetch(`${API_BASE}/v1/measurements/${encodeURIComponent(m.id)}/sweep`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Download failed');
      const lines = [
        `! WebVNA Curated Community Antenna Database (CC0 Public Domain)`,
        `! Antenna: ${antenna.brand_name} ${antenna.model} (${measurementVariantLabel(m, antenna)})`,
        `! VNA: ${m.vna_model} | Grade ${m.quality_grade} | ${fmtCal(m.cal_quality)} | ${fmtEnv(m.mount_env)}`,
        `# Hz S RI R 50`,
        ...(data.points as [number, number, number][]).map(
          ([f, re, im]) => `${Math.round(f)} ${re.toFixed(6)} ${im.toFixed(6)}`
        ),
      ];
      const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${antenna.slug}_${m.id.slice(-6)}.s1p`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  // ==================== DETAIL VIEW ====================
  if (selectedSlug) {
    const specGain = detail ? getSpecGain(detail.antenna.spec) : null;
    const specTier = detail?.antenna.spec?.provenance?.sourceTier
      ? SOURCE_TIER_LABELS[detail.antenna.spec.provenance.sourceTier] ??
        detail.antenna.spec.provenance.sourceTier
      : null;

    const activeSingleSeries =
      selectedVariantMode !== 'all' && selectedVariantMode !== 'overlay'
        ? detailSubvariants.find((s) => s.key === selectedVariantMode) ?? null
        : null;
    const displayedCurve = activeSingleSeries ? activeSingleSeries.curve : detail?.medianCurve ?? null;
    const isOverlayMode = selectedVariantMode === 'overlay' && detailSubvariants.length >= 2;
    const defectCount = detail?.defectCurves?.length ?? detail?.antenna.defect_count ?? 0;
    const qcInfo = detail?.qc ?? detail?.antenna.qc;

    const effectiveOverlaySeries: OverlaySeries[] | undefined = (() => {
      if (qcViewMode === 'defects') {
        return defectOverlaySeries.length ? defectOverlaySeries : undefined;
      }
      if (qcViewMode === 'compare' && defectOverlaySeries.length > 0) {
        const healthyBase: OverlaySeries[] = isOverlayMode
          ? detailSubvariants
          : displayedCurve
            ? [
                {
                  key: 'healthy-base',
                  label: activeSingleSeries ? activeSingleSeries.label : 'Healthy Median',
                  color: '#38bdf8',
                  curve: displayedCurve,
                },
              ]
            : [];
        return [...healthyBase, ...defectOverlaySeries];
      }
      return isOverlayMode ? detailSubvariants : undefined;
    })();

    const hasChartToRender = Boolean(effectiveOverlaySeries?.length || (qcViewMode !== 'defects' && displayedCurve));

    const displayedMeasurements = detail
      ? qcViewMode === 'defects'
        ? detail.defectMeasurements ?? []
        : activeSingleSeries && activeSingleSeries.key.startsWith('v:')
          ? detail.measurements.filter(
              (m) => measurementVariantLabel(m, detail.antenna) === activeSingleSeries.label
            )
          : detail.measurements
      : [];

    return (
      <main style={{ paddingBlock: '36px 56px' }}>
        <div className="webvna-container">
          <VStack gap={5}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Button
                variant="ghost"
                size="sm"
                label="Back to Antenna DB"
                icon={<ArrowLeft size={14} />}
                onClick={() => onSelectAntenna(null)}
              />
              {detail && (
                <HStack gap={2} wrap="wrap">
                  <SiteAiHelpButton
                    size="sm"
                    variant="secondary"
                    buttonLabel="Ask AI"
                    title={`Ask AI about ${detail.antenna.brand_name} ${detail.antenna.model}`}
                    summary="Copy a 1-paste prompt — your AI connects to WebVNA automatically and analyzes this model's curves, subvariants, and QC defect rate."
                    prompts={[
                      {
                        id: 'analyze-model',
                        label: 'Analyze Model & QC Rate',
                        prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and look up "${detail.antenna.brand_name} ${detail.antenna.model}" (slug: ${detail.antenna.slug}).

Tell me in plain English:
1. How well does it perform across the band (median SWR, bandwidth, and any differences between lengths/connectors)?
2. What is its real expected gain & axial ratio?
3. Are there any QC / factory defect warnings (${qcInfo?.label || `${detail.antenna.sample_count} healthy, ${defectCount} out-of-spec`}), and should I screen a new unit on a VNA before flying?`,
                      },
                      {
                        id: 'compare-alternatives',
                        label: 'Compare vs Better Alternatives',
                        prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and compare "${detail.antenna.brand_name} ${detail.antenna.model}" (${detail.antenna.slug}) against the top 3 community-verified ${detail.antenna.polarization} alternatives in the same band. Highlight realized gain, bandwidth, and factory QC defect rates.`,
                      },
                    ]}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    label="Contribute Your Unit"
                    icon={<CloudUpload size={14} />}
                    href={APP_URL}
                  />
                  {detail.antenna.sample_count > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      label="Compare Against My VNA"
                      icon={<GitCompareArrows size={14} />}
                      href={`${APP_URL}/compare?community=${encodeURIComponent(detail.antenna.slug)}`}
                      endContent={<ArrowRight size={14} />}
                    />
                  )}
                </HStack>
              )}
            </HStack>

            {detailLoading ? (
              <Card padding={6}>
                <Text type="body" color="secondary">
                  Loading curated antenna benchmark…
                </Text>
              </Card>
            ) : detailErr || !detail ? (
              <Banner
                status="error"
                title="Could not load antenna"
                description={detailErr || 'Antenna not found in catalog.'}
              />
            ) : (
              <>
                <VStack gap={2}>
                  <HStack gap={2} wrap="wrap" align="center">
                    <Badge variant="info" label={detail.antenna.brand_name} />
                    <Badge variant="neutral" label={detail.antenna.polarization} />
                    <Badge variant="neutral" label={detail.antenna.connector} />
                    {detail.antenna.length_mm && (
                      <Badge variant="neutral" label={`${detail.antenna.length_mm} mm`} />
                    )}
                    <Badge variant="neutral" label={detail.antenna.antenna_type} />
                    {specGain && (
                      <Badge variant="cyan" label={`${specGain.value} ${specGain.unit}`} />
                    )}
                    {detail.antenna.spec?.circularity?.axialRatioDb != null && (
                      <Badge
                        variant="purple"
                        label={`AR ${detail.antenna.spec.circularity.axialRatioDb} dB`}
                      />
                    )}
                    {detail.antenna.sample_count > 0 && (
                      <Badge
                        variant={swrBadgeVariant(detail.antenna.median_min_swr)}
                        label={`n = ${detail.antenna.sample_count} verified sweeps`}
                      />
                    )}
                  </HStack>
                  <Heading level={1}>
                    {detail.antenna.brand_name} {detail.antenna.model}
                  </Heading>
                  <Text type="supporting" display="block">
                    Target bands: {detail.antenna.target_bands.join(' · ')}
                  </Text>
                </VStack>

                {/* Curated RF Specification Card */}
                {detail.antenna.spec && (
                  <Card padding={4}>
                    <VStack gap={2}>
                      <HStack justify="between" align="center" wrap="wrap" gap={2}>
                        <HStack gap={2} align="center">
                          <Sparkles size={15} />
                          <Heading level={4}>Curated RF Specification</Heading>
                        </HStack>
                        {specTier && <Badge variant="purple" label={specTier} />}
                      </HStack>
                      <HStack gap={4} wrap="wrap">
                        {specGain && (
                          <Text type="supporting">
                            <strong>Gain:</strong> {specGain.value} {specGain.unit}
                            {detail.antenna.spec.gain?.atFreqMhz
                              ? ` @ ${detail.antenna.spec.gain.atFreqMhz} MHz`
                              : ''}
                          </Text>
                        )}
                        {detail.antenna.spec.circularity?.axialRatioDb != null && (
                          <Text type="supporting">
                            <strong>Axial Ratio:</strong> {detail.antenna.spec.circularity.axialRatioDb} dB
                          </Text>
                        )}
                        {detail.antenna.spec.pattern?.beamwidthH_deg != null && (
                          <Text type="supporting">
                            <strong>Beamwidth (−3 dB):</strong> {detail.antenna.spec.pattern.beamwidthH_deg}°
                          </Text>
                        )}
                        {detail.antenna.spec.bandwidth?.minMhz && detail.antenna.spec.bandwidth?.maxMhz && (
                          <Text type="supporting">
                            <strong>Spec BW:</strong> {detail.antenna.spec.bandwidth.minMhz}–
                            {detail.antenna.spec.bandwidth.maxMhz} MHz
                            {detail.antenna.spec.bandwidth.specMaxSwr
                              ? ` (SWR ≤ ${detail.antenna.spec.bandwidth.specMaxSwr})`
                              : ''}
                          </Text>
                        )}
                      </HStack>
                      {detail.antenna.spec.provenance?.notes && (
                        <Text type="supporting" color="secondary" display="block">
                          {detail.antenna.spec.provenance.notes}
                        </Text>
                      )}
                    </VStack>
                  </Card>
                )}

                {/* QC / Factory Defect Warning & Healthy vs Defects Mode Switcher */}
                {defectCount > 0 && (
                  <Card padding={4}>
                    <VStack gap={3}>
                      <HStack justify="between" align="center" wrap="wrap" gap={2}>
                        <HStack gap={2} align="center" wrap="wrap">
                          <AlertTriangle
                            size={16}
                            style={{
                              color:
                                qcInfo?.warningLevel === 'high'
                                  ? '#fb7185'
                                  : qcInfo?.warningLevel === 'watch'
                                    ? '#fbbf24'
                                    : '#38bdf8',
                            }}
                          />
                          <Heading level={4}>
                            {qcInfo?.warningLevel === 'high'
                              ? 'High Factory Defect Rate Reported'
                              : qcInfo?.warningLevel === 'watch'
                                ? 'QC Watch — Out-of-Spec Variance Reported'
                                : 'QC / Out-of-Spec Sample Logged'}
                          </Heading>
                          <Badge
                            variant={
                              qcInfo?.warningLevel === 'high'
                                ? 'error'
                                : qcInfo?.warningLevel === 'watch'
                                  ? 'warning'
                                  : 'info'
                            }
                            label={
                              qcInfo?.label ||
                              `${defectCount} out-of-spec unit${defectCount > 1 ? 's' : ''}`
                            }
                          />
                        </HStack>

                        <HStack gap={2} wrap="wrap">
                          <Button
                            variant={qcViewMode === 'healthy' ? 'primary' : 'ghost'}
                            size="sm"
                            label={`Healthy Only (${detail.antenna.sample_count})`}
                            onClick={() => setQcViewMode('healthy')}
                          />
                          {detail.antenna.sample_count > 0 && (
                            <Button
                              variant={qcViewMode === 'compare' ? 'primary' : 'ghost'}
                              size="sm"
                              label={`Compare with Defects (+${defectCount})`}
                              onClick={() => setQcViewMode('compare')}
                            />
                          )}
                          <Button
                            variant={qcViewMode === 'defects' ? 'primary' : 'secondary'}
                            size="sm"
                            label={`Defects Only (${defectCount})`}
                            onClick={() => setQcViewMode('defects')}
                          />
                        </HStack>
                      </HStack>

                      <Text type="supporting" color="secondary">
                        {qcInfo?.warningLevel === 'high'
                          ? 'A significant share of verified VNA measurements for this model fell outside manufacturer specifications. Out-of-spec sweeps are excluded from the healthy community median — inspect any new unit on a VNA before flying.'
                          : 'Out-of-spec / factory-defective units are excluded from the healthy community median so they never skew normal benchmarks. Switch to Compare or Defects Only to inspect their curves.'}
                      </Text>

                      {qcViewMode !== 'healthy' && defectOverlaySeries.length > 0 && (
                        <HStack gap={3} wrap="wrap">
                          {defectOverlaySeries.map((s) => (
                            <HStack key={s.key} gap={1} align="center">
                              <span
                                style={{
                                  width: 14,
                                  height: 0,
                                  borderTop: `2px dashed ${s.color}`,
                                  display: 'inline-block',
                                }}
                              />
                              <Text type="supporting">
                                <strong>{s.label}</strong> · min {s.curve.minSwr.toFixed(2)} @{' '}
                                {fmtFreq(s.curve.minSwrHz)}
                              </Text>
                            </HStack>
                          ))}
                        </HStack>
                      )}
                    </VStack>
                  </Card>
                )}

                {/* Subvariant Switcher & Multi-Variant Overlay Bar */}
                {qcViewMode !== 'defects' && detailSubvariants.length >= 2 && (
                  <Card padding={4}>
                    <VStack gap={3}>
                      <HStack justify="between" align="center" wrap="wrap" gap={2}>
                        <HStack gap={2} align="center">
                          <Layers size={15} />
                          <Heading level={4}>
                            Subvariants ({detailSubvariants.length} lengths / connectors / polarizations)
                          </Heading>
                        </HStack>
                        <Text type="supporting" color="secondary">
                          Overlay all subvariants side-by-side or inspect one variant cleanly.
                        </Text>
                      </HStack>

                      <HStack gap={2} wrap="wrap">
                        <Button
                          variant={selectedVariantMode === 'overlay' ? 'primary' : 'secondary'}
                          size="sm"
                          label={`Overlay All (${detailSubvariants.length})`}
                          onClick={() => setSelectedVariantMode('overlay')}
                        />
                        <Button
                          variant={selectedVariantMode === 'all' ? 'primary' : 'ghost'}
                          size="sm"
                          label={`Combined Median (n=${detail.antenna.sample_count})`}
                          onClick={() => setSelectedVariantMode('all')}
                        />
                        {detailSubvariants.map((s) => (
                          <Button
                            key={s.key}
                            variant={selectedVariantMode === s.key ? 'primary' : 'ghost'}
                            size="sm"
                            label={`${s.label} (n=${s.curve.sampleCount})`}
                            onClick={() => setSelectedVariantMode(s.key)}
                          />
                        ))}
                      </HStack>

                      {isOverlayMode && (
                        <HStack gap={3} wrap="wrap">
                          {detailSubvariants.map((s) => (
                            <HStack key={s.key} gap={1} align="center">
                              <span
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 99,
                                  background: s.color,
                                  display: 'inline-block',
                                }}
                              />
                              <Text type="supporting">
                                <strong>{s.label}</strong> · min {s.curve.minSwr.toFixed(2)} @{' '}
                                {fmtFreq(s.curve.minSwrHz)} (n={s.curve.sampleCount})
                              </Text>
                            </HStack>
                          ))}
                        </HStack>
                      )}
                    </VStack>
                  </Card>
                )}

                {hasChartToRender ? (
                  <>
                    {qcViewMode !== 'defects' && displayedCurve && (
                      <Grid columns={{ minWidth: 180, max: 4 }} gap={3}>
                        <Card padding={4}>
                          <VStack gap={1}>
                            <Text type="label" color="secondary">
                              {activeSingleSeries ? 'VARIANT MIN SWR' : 'MEDIAN MIN SWR'}
                            </Text>
                            <Heading level={2}>{displayedCurve.minSwr.toFixed(2)}</Heading>
                            <Text type="supporting">@ {fmtFreq(displayedCurve.minSwrHz)}</Text>
                          </VStack>
                        </Card>
                        <Card padding={4}>
                          <VStack gap={1}>
                            <Text type="label" color="secondary">
                              BW (SWR ≤ 1.5)
                            </Text>
                            <Heading level={2}>{displayedCurve.bw15Mhz.toFixed(0)} MHz</Heading>
                            <Text type="supporting">Contiguous around dip</Text>
                          </VStack>
                        </Card>
                        <Card padding={4}>
                          <VStack gap={1}>
                            <Text type="label" color="secondary">
                              BW (SWR ≤ 2.0)
                            </Text>
                            <Heading level={2}>{displayedCurve.bw20Mhz.toFixed(0)} MHz</Heading>
                            <Text type="supporting">Usable 2:1 bandwidth</Text>
                          </VStack>
                        </Card>
                        <Card padding={4}>
                          <VStack gap={1}>
                            <Text type="label" color="secondary">
                              HEALTHY SWEEPS
                            </Text>
                            <Heading level={2}>{displayedCurve.sampleCount}</Heading>
                            <Text type="supporting">
                              {displayedCurve.usedHighGradeOnly
                                ? 'Aggregated from Grade A+B'
                                : `${displayedCurve.gradeACount} Grade A`}
                            </Text>
                          </VStack>
                        </Card>
                      </Grid>
                    )}

                    {/* Applicable RF Band Overlays & Zoom Toolbar */}
                    {applicableBands.length > 0 && (
                      <Card padding={3}>
                        <HStack justify="between" align="center" wrap="wrap" gap={2}>
                          <HStack gap={2} wrap="wrap" align="center">
                            <HStack gap={1} align="center">
                              <Tag size={14} />
                              <Text type="supporting" weight="semibold">
                                Band Overlays:
                              </Text>
                            </HStack>
                            {applicableBands.map((b) => {
                              const on = activeBandIds.includes(b.id);
                              return (
                                <Button
                                  key={b.id}
                                  variant={on ? 'primary' : 'ghost'}
                                  size="sm"
                                  label={b.shortName}
                                  icon={
                                    <span
                                      style={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: 99,
                                        background: b.color,
                                        display: 'inline-block',
                                      }}
                                    />
                                  }
                                  onClick={() => toggleBandId(b.id)}
                                />
                              );
                            })}
                          </HStack>

                          <HStack gap={2} wrap="wrap" align="center">
                            <Button
                              variant={showChannelLabels ? 'secondary' : 'ghost'}
                              size="sm"
                              label={showChannelLabels ? 'Channels: On' : 'Channels: Off'}
                              onClick={() => setShowChannelLabels((v) => !v)}
                            />
                            {zoomRange && (
                              <Button
                                variant="secondary"
                                size="sm"
                                label="Reset Zoom"
                                icon={<RotateCcw size={13} />}
                                onClick={() => setZoomRange(null)}
                              />
                            )}
                          </HStack>
                        </HStack>
                      </Card>
                    )}

                    <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
                      <Card padding={4}>
                        <VStack gap={2}>
                          <HStack justify="between" align="center" gap={2}>
                            <VStack gap={0}>
                              <Heading level={3}>
                                {qcViewMode === 'defects'
                                  ? 'Out-of-Spec / Defect VSWR'
                                  : qcViewMode === 'compare'
                                    ? 'Healthy vs. Out-of-Spec VSWR'
                                    : isOverlayMode
                                      ? 'Subvariant VSWR Overlay'
                                      : 'Community Median VSWR'}
                              </Heading>
                              <Text type="supporting" color="secondary">
                                {zoomRange
                                  ? `Zoomed ${fmtFreq(zoomRange[0])} – ${fmtFreq(zoomRange[1])} · double-click to reset`
                                  : qcViewMode === 'defects'
                                    ? `${defectOverlaySeries.length} out-of-spec unit${defectOverlaySeries.length > 1 ? 's' : ''} (dashed) · drag to zoom`
                                    : qcViewMode === 'compare'
                                      ? 'Solid = healthy · dashed = out-of-spec defects · drag to zoom'
                                      : isOverlayMode
                                        ? `${detailSubvariants.length} subvariants · drag to zoom`
                                        : displayedCurve && displayedCurve.sampleCount > 1
                                          ? 'Shaded = P25–P75 spread · drag to zoom'
                                          : 'Single verified sweep · drag to zoom'}
                              </Text>
                            </VStack>
                            <Button
                              variant="ghost"
                              size="sm"
                              isIconOnly
                              label="Enlarge VSWR chart"
                              icon={<Maximize2 size={15} />}
                              onClick={() => setMaximizedChart('swr')}
                            />
                          </HStack>
                          <MedianCurveChart
                            curve={effectiveOverlaySeries ? null : displayedCurve}
                            overlaySeries={effectiveOverlaySeries}
                            mode="swr"
                            activeBands={activeBands}
                            showChannelLabels={showChannelLabels}
                            zoomRange={zoomRange}
                            onZoomChange={setZoomRange}
                          />
                        </VStack>
                      </Card>

                      <Card padding={4}>
                        <VStack gap={2}>
                          <HStack justify="between" align="center" gap={2}>
                            <VStack gap={0}>
                              <Heading level={3}>
                                {qcViewMode === 'defects'
                                  ? 'Out-of-Spec / Defect Return Loss (dB)'
                                  : qcViewMode === 'compare'
                                    ? 'Healthy vs. Out-of-Spec Return Loss (dB)'
                                    : isOverlayMode
                                      ? 'Subvariant Return Loss Overlay (dB)'
                                      : 'Community Median Return Loss (dB)'}
                              </Heading>
                              <Text type="supporting" color="secondary">
                                {zoomRange
                                  ? `Zoomed ${fmtFreq(zoomRange[0])} – ${fmtFreq(zoomRange[1])} · double-click to reset`
                                  : '−10 dB ≈ SWR 1.92 · drag to zoom'}
                              </Text>
                            </VStack>
                            <Button
                              variant="ghost"
                              size="sm"
                              isIconOnly
                              label="Enlarge Return Loss chart"
                              icon={<Maximize2 size={15} />}
                              onClick={() => setMaximizedChart('rl')}
                            />
                          </HStack>
                          <MedianCurveChart
                            curve={effectiveOverlaySeries ? null : displayedCurve}
                            overlaySeries={effectiveOverlaySeries}
                            mode="rl"
                            activeBands={activeBands}
                            showChannelLabels={showChannelLabels}
                            zoomRange={zoomRange}
                            onZoomChange={setZoomRange}
                          />
                        </VStack>
                      </Card>
                    </Grid>

                    {/* Fullscreen / Enlarged Interactive Chart Modal */}
                    {maximizedChart && (
                      <div
                        onClick={() => setMaximizedChart(null)}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Enlarged RF Chart"
                        style={{
                          position: 'fixed',
                          inset: 0,
                          zIndex: 1000,
                          background: 'rgba(2, 6, 23, 0.88)',
                          backdropFilter: 'blur(6px)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 20,
                        }}
                      >
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            width: '100%',
                            maxWidth: 1260,
                            maxHeight: '92vh',
                            overflowY: 'auto',
                            borderRadius: 16,
                            border: '1px solid rgba(148,163,184,0.28)',
                            background: '#0b1120',
                            padding: 20,
                            boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
                          }}
                        >
                          <VStack gap={3}>
                            <HStack justify="between" align="center" wrap="wrap" gap={2}>
                              <VStack gap={0}>
                                <Heading level={3}>
                                  {detail.antenna.brand_name} {detail.antenna.model} —{' '}
                                  {maximizedChart === 'swr' ? 'VSWR' : 'Return Loss (dB)'}
                                </Heading>
                                <Text type="supporting" color="secondary">
                                  Drag horizontally to zoom · hover for exact frequency &amp; values · double-click or press Esc
                                </Text>
                              </VStack>
                              <HStack gap={2} align="center">
                                <Button
                                  variant={maximizedChart === 'swr' ? 'primary' : 'secondary'}
                                  size="sm"
                                  label="VSWR"
                                  onClick={() => setMaximizedChart('swr')}
                                />
                                <Button
                                  variant={maximizedChart === 'rl' ? 'primary' : 'secondary'}
                                  size="sm"
                                  label="Return Loss"
                                  onClick={() => setMaximizedChart('rl')}
                                />
                                {zoomRange && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    label="Reset Zoom"
                                    icon={<RotateCcw size={13} />}
                                    onClick={() => setZoomRange(null)}
                                  />
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  isIconOnly
                                  label="Close enlarged chart"
                                  icon={<X size={16} />}
                                  onClick={() => setMaximizedChart(null)}
                                />
                              </HStack>
                            </HStack>

                            {/* Band & Subvariant controls right inside enlarged modal */}
                            <HStack justify="between" align="center" wrap="wrap" gap={2}>
                              <HStack gap={2} wrap="wrap" align="center">
                                {applicableBands.map((b) => {
                                  const on = activeBandIds.includes(b.id);
                                  return (
                                    <Button
                                      key={b.id}
                                      variant={on ? 'primary' : 'ghost'}
                                      size="sm"
                                      label={b.shortName}
                                      icon={
                                        <span
                                          style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: 99,
                                            background: b.color,
                                            display: 'inline-block',
                                          }}
                                        />
                                      }
                                      onClick={() => toggleBandId(b.id)}
                                    />
                                  );
                                })}
                              </HStack>
                              <Button
                                variant={showChannelLabels ? 'secondary' : 'ghost'}
                                size="sm"
                                label={showChannelLabels ? 'Channels: On' : 'Channels: Off'}
                                onClick={() => setShowChannelLabels((v) => !v)}
                              />
                            </HStack>

                            {isOverlayMode && (
                              <HStack gap={3} wrap="wrap">
                                {detailSubvariants.map((s) => (
                                  <HStack key={s.key} gap={1} align="center">
                                    <span
                                      style={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: 99,
                                        background: s.color,
                                        display: 'inline-block',
                                      }}
                                    />
                                    <Text type="supporting">
                                      <strong>{s.label}</strong> · min {s.curve.minSwr.toFixed(2)} @{' '}
                                      {fmtFreq(s.curve.minSwrHz)} (n={s.curve.sampleCount})
                                    </Text>
                                  </HStack>
                                ))}
                              </HStack>
                            )}

                            <MedianCurveChart
                              curve={effectiveOverlaySeries ? null : displayedCurve}
                              overlaySeries={effectiveOverlaySeries}
                              mode={maximizedChart}
                              activeBands={activeBands}
                              showChannelLabels={showChannelLabels}
                              zoomRange={zoomRange}
                              onZoomChange={setZoomRange}
                              expanded
                            />
                          </VStack>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <Banner
                    status={defectCount > 0 ? 'warning' : 'info'}
                    title={
                      defectCount > 0
                        ? 'No healthy baseline sweep yet'
                        : 'Awaiting first verified VNA sweep'
                    }
                    description={
                      defectCount > 0
                        ? `${defectCount} submitted unit${defectCount > 1 ? 's were' : ' was'} flagged as out-of-spec / defective and excluded from the healthy median. Switch to "Defects Only" above to inspect the defective curve, or contribute a healthy unit from WebVNA.`
                        : 'This model is pre-registered in our curated catalog. Own one? Measure it in WebVNA and click Share DB to publish the first real-world benchmark — zero account needed.'
                    }
                    endContent={
                      <HStack gap={2} wrap="wrap">
                        {defectCount > 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            label={`Inspect Defects (${defectCount})`}
                            onClick={() => setQcViewMode('defects')}
                          />
                        )}
                        <Button
                          variant="primary"
                          size="sm"
                          label="Measure in WebVNA"
                          href={APP_URL}
                          endContent={<ArrowRight size={14} />}
                        />
                      </HStack>
                    }
                  />
                )}

                {displayedMeasurements.length > 0 && (
                  <VStack gap={3}>
                    <Heading level={2}>
                      {qcViewMode === 'defects'
                        ? `Out-of-Spec / Defect Sweeps (${displayedMeasurements.length})`
                        : `Individual Verified Healthy Sweeps (${displayedMeasurements.length})`}
                    </Heading>
                    <Table
                      idKey="id"
                      density="compact"
                      data={displayedMeasurements.map((m) => ({
                        id: m.id,
                        subvariant: measurementVariantLabel(m, detail.antenna),
                        grade: `Grade ${m.quality_grade}`,
                        swr: `${m.min_swr.toFixed(2)} @ ${fmtFreq(m.min_swr_hz)}`,
                        span: `${fmtFreq(m.start_hz)} – ${fmtFreq(m.stop_hz)} (${m.point_count} pts)`,
                        setup: `${fmtCal(m.cal_quality)} · ${fmtEnv(m.mount_env)}`,
                        vna: `${m.vna_model}${m.contributor ? ` · ${m.contributor}` : ''}`,
                        notes: [m.notes, m.moderation_note ? `QC: ${m.moderation_note}` : null]
                          .filter(Boolean)
                          .join(' · ') || '—',
                        raw: m,
                      }))}
                      columns={[
                        { key: 'subvariant', header: 'Subvariant' },
                        { key: 'grade', header: 'Quality' },
                        { key: 'swr', header: 'Min SWR' },
                        { key: 'span', header: 'Sweep Span' },
                        { key: 'setup', header: 'Test Setup' },
                        { key: 'vna', header: 'VNA / Contributor' },
                        { key: 'notes', header: 'Notes' },
                        {
                          key: 'id',
                          header: 'Touchstone',
                          renderCell: (row) => (
                            <Button
                              variant="ghost"
                              size="sm"
                              label={downloadingId === row.id ? 'Saving…' : '.s1p'}
                              icon={<Download size={13} />}
                              onClick={() => void handleDownloadS1P(row.raw, detail.antenna)}
                            />
                          ),
                        },
                      ]}
                    />
                  </VStack>
                )}
              </>
            )}
          </VStack>
        </div>
      </main>
    );
  }

  // ==================== MAIN BROWSER VIEW ====================
  return (
    <main style={{ paddingBlock: '36px 64px' }}>
      <div className="webvna-container">
        <VStack gap={5}>
          {/* Compact Hero Header */}
          <HStack justify="between" align="end" wrap="wrap" gap={4}>
            <VStack gap={2} maxWidth={760}>
              <HStack gap={2} wrap="wrap" align="center">
                <Badge variant="purple" label="Curated · CC0 Open Data" />
                <Badge variant="success" label={`${measuredGroups.length} Measured Models`} />
                <Badge variant="info" label={`${totalMeasurements} Verified Sweeps`} />
                {curatedSpecCount > 0 && (
                  <Badge variant="cyan" label={`${curatedSpecCount} Lab/Mfr Specs`} />
                )}
              </HStack>
              <Heading level={1}>Curated Community Antenna Database</Heading>
              <Text type="body" color="secondary" display="block">
                Moderated, quality-graded VNA sweeps from LiteVNA and NanoVNA owners. Grouped
                by primary model with subvariant comparison across stalk lengths, connectors, and
                polarizations — ready to overlay in WebVNA or query via MCP at{' '}
                <Code>api.webvna.app/mcp</Code>.
              </Text>
            </VStack>

            <HStack gap={2} wrap="wrap">
              <SiteAiHelpButton
                size="md"
                variant="secondary"
                buttonLabel="Ask AI"
                title="Explore the Antenna DB with Your AI"
                summary="Just paste one prompt — your AI connects to WebVNA automatically and helps you pick, compare, or screen antennas."
                prompts={[
                  {
                    id: 'explore',
                    label: 'Connect & Show What You Can Do',
                    prompt: `Connect to WebVNA at https://api.webvna.app/mcp (no API key needed — add it if not connected yet), then show me what you can help me with using the curated VNA antenna database and ask what band I'm flying or operating on.`,
                  },
                  {
                    id: 'recommend-band',
                    label: 'Recommend Best Setup',
                    prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and recommend the best measured 5.8 GHz RHCP FPV antennas for VTX and VRX. Compare the top 4 models by realized gain, bandwidth, subvariant lengths, and any QC / factory defect warnings.`,
                  },
                  {
                    id: 'qc-audit',
                    label: 'Check QC Defect Warnings',
                    prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and list all measured antenna models along with their healthy sample counts, median min SWR, and any reported out-of-spec / factory defect warnings.`,
                  },
                ]}
              />
              <Button
                variant="primary"
                size="md"
                label="Measure & Contribute"
                icon={<CloudUpload size={15} />}
                href={APP_URL}
              />
            </HStack>
          </HStack>

          {/* Curation Pillars Strip */}
          <Grid columns={{ minWidth: 220, max: 4 }} gap={3}>
            <Card padding={3}>
              <HStack gap={2} align="start">
                <CheckCircle2 size={16} />
                <VStack gap={0}>
                  <Text weight="semibold" type="supporting">
                    Admin-Curated Catalog
                  </Text>
                  <Text type="supporting" color="secondary">
                    Canonical models, merged duplicates &amp; reviewed RF specs.
                  </Text>
                </VStack>
              </HStack>
            </Card>
            <Card padding={3}>
              <HStack gap={2} align="start">
                <ShieldCheck size={16} />
                <VStack gap={0}>
                  <Text weight="semibold" type="supporting">
                    Automated RF Sanity Gate
                  </Text>
                  <Text type="supporting" color="secondary">
                    Rejects 50 Ω loads, open ports &amp; duplicate sweeps.
                  </Text>
                </VStack>
              </HStack>
            </Card>
            <Card padding={3}>
              <HStack gap={2} align="start">
                <Layers size={16} />
                <VStack gap={0}>
                  <Text weight="semibold" type="supporting">
                    Subvariant Overlays
                  </Text>
                  <Text type="supporting" color="secondary">
                    Compare lengths, connectors &amp; RHCP/LHCP on one chart.
                  </Text>
                </VStack>
              </HStack>
            </Card>
            <Card padding={3}>
              <HStack gap={2} align="start">
                <Bot size={16} />
                <VStack gap={0}>
                  <Text weight="semibold" type="supporting">
                    Zero Accounts · MCP Ready
                  </Text>
                  <Text type="supporting" color="secondary">
                    Update via local token or query from Claude / Cursor.
                  </Text>
                </VStack>
              </HStack>
            </Card>
          </Grid>

          {/* Streamlined Toolbar */}
          <VStack gap={3}>
            <HStack justify="between" align="center" wrap="wrap" gap={3}>
              <HStack gap={2} wrap="wrap">
                <Button
                  variant={activeTab === 'measured' ? 'primary' : 'secondary'}
                  size="sm"
                  label={`Measured Benchmarks (${measuredGroups.length})`}
                  icon={<ShieldCheck size={14} />}
                  onClick={() => setActiveTab('measured')}
                />
                <Button
                  variant={activeTab === 'catalog' ? 'primary' : 'secondary'}
                  size="sm"
                  label={`Supported Catalog (${allGroupedModels.length})`}
                  icon={<Database size={14} />}
                  onClick={() => setActiveTab('catalog')}
                />
                {activeTab === 'catalog' && curatedSpecCount > 0 && (
                  <Button
                    variant={onlyWithSpecs ? 'primary' : 'ghost'}
                    size="sm"
                    label={`With RF Specs (${curatedSpecCount})`}
                    icon={<Sparkles size={14} />}
                    onClick={() => setOnlyWithSpecs((v) => !v)}
                  />
                )}
              </HStack>

              <div style={{ flex: '1 1 260px', maxWidth: 400 }}>
                <TextInput
                  label="Search antennas"
                  isLabelHidden
                  type="search"
                  size="sm"
                  placeholder="Filter brand, model, band, connector…"
                  startIcon={<Search size={14} />}
                  hasClear
                  value={query}
                  onChange={(val) => setQuery(val)}
                />
              </div>
            </HStack>

            {nonEmptyCategories.length > 1 && (
              <HStack gap={2} wrap="wrap">
                <Button
                  variant={category === 'all' ? 'primary' : 'ghost'}
                  size="sm"
                  label={`All (${baseGroups.length})`}
                  onClick={() => setCategory('all')}
                />
                {nonEmptyCategories.map((c) => (
                  <Button
                    key={c.id}
                    variant={category === c.id ? 'primary' : 'ghost'}
                    size="sm"
                    label={`${c.label} (${c.count})`}
                    onClick={() => setCategory(c.id)}
                  />
                ))}
              </HStack>
            )}
          </VStack>

          <Divider />

          {/* CONTENT */}
          {error ? (
            <Banner status="error" title="Failed to load catalog" description={error} />
          ) : loading ? (
            <Card padding={6}>
              <Text type="body" color="secondary">
                Loading curated antenna database…
              </Text>
            </Card>
          ) : activeTab === 'measured' ? (
            filteredGroups.length === 0 ? (
              <Card padding={6}>
                <VStack gap={3} align="center">
                  <Database size={24} />
                  <Heading level={3}>
                    {measuredGroups.length === 0
                      ? 'No published VNA benchmarks yet'
                      : 'No measured models match your filter'}
                  </Heading>
                  <Text type="supporting" color="secondary" justify="center">
                    Try clearing your search, or browse the Supported Catalog to see pre-registered
                    models awaiting their first sweep.
                  </Text>
                  <HStack gap={2} wrap="wrap">
                    {query && (
                      <Button variant="secondary" size="sm" label="Clear Search" onClick={() => setQuery('')} />
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      label={`Browse Supported Catalog (${allGroupedModels.length})`}
                      onClick={() => setActiveTab('catalog')}
                    />
                  </HStack>
                </VStack>
              </Card>
            ) : (
              <VStack gap={4}>
                <Table
                  idKey="key"
                  density="balanced"
                  data={filteredGroups.map((g) => {
                    const gain = getSpecGain(g.spec);
                    return {
                      key: g.key,
                      antenna: `${g.primary.brand_name} ${g.primary.model}`,
                      category: CATEGORY_LABELS[g.primary.category] ?? g.primary.category,
                      variant: g.variantSummary,
                      spec: gain
                        ? `${gain.value} ${gain.unit}${
                            g.spec?.circularity?.axialRatioDb != null
                              ? ` · AR ${g.spec.circularity.axialRatioDb} dB`
                              : ''
                          }`
                        : '—',
                      swr: g.bestMinSwr
                        ? `${g.bestMinSwr.toFixed(2)} @ ${fmtFreq(g.bestMinSwrHz)}`
                        : '—',
                      bw: g.bestBw15Mhz ? `${g.bestBw15Mhz.toFixed(0)} MHz` : '—',
                      samples: `${g.totalSamples} (${g.totalGradeA} A)`,
                      raw: g,
                    };
                  })}
                  columns={[
                    {
                      key: 'antenna',
                      header: 'Primary Model',
                      renderCell: (row) => (
                        <VStack gap={0}>
                          <button
                            type="button"
                            onClick={() => onSelectAntenna(row.raw.primary.slug)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              margin: 0,
                              textAlign: 'left',
                              color: '#f8fafc',
                              fontWeight: 600,
                              fontSize: 13.5,
                              cursor: 'pointer',
                            }}
                          >
                            {row.raw.primary.model}
                          </button>
                          <Text type="supporting" color="secondary">
                            {row.raw.primary.brand_name} · {row.category}
                          </Text>
                        </VStack>
                      ),
                    },
                    { key: 'variant', header: 'Variants' },
                    { key: 'spec', header: 'Curated Spec' },
                    {
                      key: 'swr',
                      header: 'Median Min SWR',
                      renderCell: (row) =>
                        row.raw.bestMinSwr != null ? (
                          <Badge
                            variant={swrBadgeVariant(row.raw.bestMinSwr)}
                            label={row.swr}
                          />
                        ) : (
                          <Badge variant="warning" label="No healthy baseline" />
                        ),
                    },
                    { key: 'bw', header: 'BW ≤ 1.5' },
                    {
                      key: 'samples',
                      header: 'Sweeps / QC',
                      renderCell: (row) => (
                        <VStack gap={1}>
                          <Text type="supporting">
                            {row.raw.totalSamples > 0
                              ? `${row.raw.totalSamples} healthy (${row.raw.totalGradeA} A)`
                              : '0 healthy'}
                          </Text>
                          {row.raw.totalDefects > 0 && (
                            <Badge
                              variant={
                                row.raw.qcWarningLevel === 'high'
                                  ? 'error'
                                  : row.raw.qcWarningLevel === 'watch'
                                    ? 'warning'
                                    : 'info'
                              }
                              label={
                                row.raw.qcWarningLevel === 'high' || row.raw.qcWarningLevel === 'watch'
                                  ? `QC ${row.raw.qcDefectRatePct}% defect (${row.raw.totalDefects})`
                                  : `${row.raw.totalDefects} out-of-spec`
                              }
                            />
                          )}
                        </VStack>
                      ),
                    },
                    {
                      key: 'key',
                      header: 'Open',
                      renderCell: (row) => (
                        <HStack gap={1} align="center">
                          <Button
                            variant="primary"
                            size="sm"
                            label="View"
                            onClick={() => onSelectAntenna(row.raw.primary.slug)}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            label="Compare against my VNA"
                            icon={<GitCompareArrows size={14} />}
                            href={`${APP_URL}/compare?community=${encodeURIComponent(row.raw.primary.slug)}`}
                          />
                        </HStack>
                      ),
                    },
                  ]}
                />

                <Banner
                  status="info"
                  title={`Help grow the benchmark set (${allGroupedModels.length - measuredGroups.length} more curated models ready)`}
                  description="Own a LiteVNA or NanoVNA? Open Library in WebVNA, click Share DB on any measured unit, and contribute in 10 seconds with zero account required."
                  endContent={
                    <HStack gap={2} wrap="wrap">
                      <Button
                        variant="secondary"
                        size="sm"
                        label="Browse Supported Catalog"
                        onClick={() => setActiveTab('catalog')}
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        label="Launch WebVNA"
                        href={APP_URL}
                        endContent={<ArrowRight size={14} />}
                      />
                    </HStack>
                  }
                />
              </VStack>
            )
          ) : filteredGroups.length === 0 ? (
            <Card padding={6}>
              <VStack gap={2} align="center">
                <Database size={24} />
                <Text type="body">No catalog models match your current filter.</Text>
                <Button
                  variant="secondary"
                  size="sm"
                  label="Reset Filters"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                    setOnlyWithSpecs(false);
                  }}
                />
              </VStack>
            </Card>
          ) : (
            <Table
              idKey="key"
              density="compact"
              data={filteredGroups.map((g) => {
                const gain = getSpecGain(g.spec);
                return {
                  key: g.key,
                  model: `${g.primary.brand_name} ${g.primary.model}`,
                  category: CATEGORY_LABELS[g.primary.category] ?? g.primary.category,
                  variant: g.variantSummary,
                  spec: gain
                    ? `${gain.value} ${gain.unit}${
                        g.spec?.circularity?.axialRatioDb != null
                          ? ` · AR ${g.spec.circularity.axialRatioDb} dB`
                          : ''
                      }`
                    : '—',
                  status: g.totalSamples > 0 ? `Measured (${g.totalSamples})` : 'Awaiting sweep',
                  raw: g,
                };
              })}
              columns={[
                {
                  key: 'model',
                  header: 'Primary Model',
                  renderCell: (row) => <Text weight="semibold">{row.model}</Text>,
                },
                { key: 'category', header: 'Category' },
                { key: 'variant', header: 'Subvariants' },
                { key: 'spec', header: 'RF Spec' },
                {
                  key: 'status',
                  header: 'Benchmark',
                  renderCell: (row) =>
                    row.raw.totalSamples > 0 ? (
                      <Badge
                        variant={swrBadgeVariant(row.raw.bestMinSwr)}
                        label={`SWR ${row.raw.bestMinSwr?.toFixed(2)} (n=${row.raw.totalSamples})`}
                      />
                    ) : (
                      <Text type="supporting" color="secondary">
                        Awaiting sweep
                      </Text>
                    ),
                },
                {
                  key: 'key',
                  header: '',
                  renderCell: (row) => (
                    <Button
                      variant={row.raw.totalSamples > 0 ? 'primary' : 'ghost'}
                      size="sm"
                      label={row.raw.totalSamples > 0 ? 'Curves' : 'Details'}
                      endContent={<ArrowRight size={13} />}
                      onClick={() => onSelectAntenna(row.raw.primary.slug)}
                    />
                  ),
                },
              ]}
            />
          )}
        </VStack>
      </div>
    </main>
  );
};
