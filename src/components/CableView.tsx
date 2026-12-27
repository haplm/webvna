import React, { useMemo, useState } from 'react';
import {
  Cable,
  CheckCircle2,
  Gauge,
  Play,
  RotateCcw,
  Ruler,
  Zap,
} from 'lucide-react';
import { formatFreqShort, type SweepPoint } from '../rf/math';
import { COAX_PRESETS, computeCoaxTest, computeTdr } from '../rf/tasks';
import { FrequencyChart } from './charts/FrequencyChart';
import { TdrChart } from './charts/TdrChart';

interface CableViewProps {
  points: SweepPoint[];
  dark: boolean;
  connected: boolean;
  sweeping: boolean;
  onRunSweep: (startHz?: number, stopHz?: number, points?: number) => Promise<SweepPoint[]>;
}

const LOSS_QUICK_FREQS_MHZ = [145, 433, 915, 2450, 5200, 5800];

const TDR_SPAN_PRESETS = [
  {
    label: 'Short Pigtail (50M–6G)',
    startHz: 50_000_000,
    stopHz: 6_000_000_000,
    points: 401,
    hint: '~1.8 cm res, up to ~7 m',
  },
  {
    label: 'Medium Coax (1M–1G)',
    startHz: 1_000_000,
    stopHz: 1_000_000_000,
    points: 401,
    hint: '~10 cm res, up to ~40 m',
  },
  {
    label: 'Long Feedline (50k–200M)',
    startHz: 50_000,
    stopHz: 200_000_000,
    points: 401,
    hint: '~50 cm res, up to ~200 m',
  },
];

const M_TO_FT = 3.28084;

export const CableView: React.FC<CableViewProps> = ({
  points,
  dark,
  connected,
  sweeping,
  onRunSweep,
}) => {
  const [subTab, setSubTab] = useState<'tdr' | 'coax_z0'>('tdr');
  const [presetId, setPresetId] = useState<string>('ufl113');
  const [vf, setVf] = useState<number>(0.7);
  const [unit, setUnit] = useState<'m' | 'ft'>('m');
  const [showSigned, setShowSigned] = useState<boolean>(true);
  const [lossFreqMhz, setLossFreqMhz] = useState<string>('5800');

  // Coax Z0 two-step test state
  const [openSweep, setOpenSweep] = useState<SweepPoint[] | null>(null);
  const [shortSweep, setShortSweep] = useState<SweepPoint[] | null>(null);
  const [knownLengthStr, setKnownLengthStr] = useState<string>('');
  const [capturingStep, setCapturingStep] = useState<'open' | 'short' | null>(null);

  const lossFreqHz = useMemo(() => {
    const mhz = Number(lossFreqMhz);
    if (Number.isFinite(mhz) && mhz >= 0.05) return Math.round(mhz * 1e6);
    return undefined;
  }, [lossFreqMhz]);

  const tdr = useMemo(() => computeTdr(points, vf, lossFreqHz), [points, vf, lossFreqHz]);

  const knownLengthM = useMemo(() => {
    const val = Number(knownLengthStr);
    if (!Number.isFinite(val) || val <= 0) return null;
    return unit === 'ft' ? val / M_TO_FT : val;
  }, [knownLengthStr, unit]);

  const coaxResult = useMemo(() => {
    if (!openSweep || !shortSweep) return null;
    return computeCoaxTest(openSweep, shortSweep, knownLengthM);
  }, [openSweep, shortSweep, knownLengthM]);

  const selectPreset = (id: string) => {
    setPresetId(id);
    const p = COAX_PRESETS.find((x) => x.id === id);
    if (p) setVf(p.vf);
  };

  const formatLen = (m: number) => {
    if (unit === 'ft') return `${(m * M_TO_FT).toFixed(2)} ft`;
    if (m < 1) return `${(m * 100).toFixed(1)} cm`;
    return `${m.toFixed(2)} m`;
  };

  const captureCoaxStep = async (step: 'open' | 'short') => {
    setCapturingStep(step);
    try {
      const measured = connected ? await onRunSweep() : [...points];
      if (measured.length) {
        if (step === 'open') setOpenSweep(measured);
        else setShortSweep(measured);
      }
    } finally {
      setCapturingStep(null);
    }
  };

  const termBadgeClass =
    tdr?.termination === 'OPEN'
      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
      : tdr?.termination === 'SHORT'
        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
        : tdr?.termination === 'DISCONTINUITY'
          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
          : 'bg-slate-500/20 text-slate-300 border-slate-500/40';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
      {/* Sub-mode switcher & quick sweep presets */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-xs">
            <button
              onClick={() => setSubTab('tdr')}
              className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'tdr' ? 'bg-sky-600 text-white' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              Cable Check (TDR &amp; Loss)
            </button>
            <button
              onClick={() => setSubTab('coax_z0')}
              className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'coax_z0' ? 'bg-sky-600 text-white' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              Coax Test (Z₀ &amp; VF)
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 text-[11px] font-mono">
            <button
              onClick={() => setUnit('m')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                unit === 'm' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-500'
              }`}
            >
              m / cm
            </button>
            <button
              onClick={() => setUnit('ft')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                unit === 'ft' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-500'
              }`}
            >
              ft
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 font-medium mr-1">Sweep Span:</span>
          {TDR_SPAN_PRESETS.map((sp) => (
            <button
              key={sp.label}
              disabled={sweeping}
              onClick={() => void onRunSweep(sp.startHz, sp.stopHz, sp.points)}
              title={sp.hint}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 disabled:opacity-40 cursor-pointer"
            >
              {sp.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'tdr' ? (
        <>
          {/* Coax VF & Loss Frequency controls */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Cable className="w-4 h-4 text-sky-400" />
              <span className="font-semibold text-slate-400">Coax Preset:</span>
              <select
                value={presetId}
                onChange={(e) => selectPreset(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-medium"
              >
                {COAX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (VF {p.vf}) — {p.note}
                  </option>
                ))}
                <option value="custom">Custom Velocity Factor</option>
              </select>

              <label className="flex items-center gap-1.5 ml-1">
                <span className="text-slate-500">VF:</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.2"
                  max="1.0"
                  value={vf}
                  onChange={(e) => {
                    setPresetId('custom');
                    setVf(Math.max(0.2, Math.min(1.0, Number(e.target.value) || 0.7)));
                  }}
                  className="w-16 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-right"
                />
              </label>

              <label className="flex items-center gap-1.5 ml-2 cursor-pointer text-slate-400">
                <input
                  type="checkbox"
                  checked={showSigned}
                  onChange={(e) => setShowSigned(e.target.checked)}
                  className="accent-sky-500"
                />
                Show signed polarity (+Open / −Short)
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500">Loss @</span>
              <input
                type="number"
                step="any"
                value={lossFreqMhz}
                onChange={(e) => setLossFreqMhz(e.target.value)}
                className="w-20 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-right"
              />
              <span className="text-slate-500 font-mono">MHz</span>
              {LOSS_QUICK_FREQS_MHZ.map((f) => (
                <button
                  key={f}
                  onClick={() => setLossFreqMhz(String(f))}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] border cursor-pointer ${
                    Math.abs(Number(lossFreqMhz) - f) < 1
                      ? 'bg-sky-600 text-white border-transparent'
                      : 'border-slate-300 dark:border-slate-700 hover:border-sky-500'
                  }`}
                >
                  {f >= 1000 ? `${(f / 1000).toFixed(1)}G` : `${f}M`}
                </button>
              ))}
            </div>
          </div>

          {/* Key Cable Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Length / Distance to Fault
              </div>
              <div className="text-2xl font-mono font-bold text-sky-400 mt-1">
                {tdr ? formatLen(tdr.peakDistanceM) : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {tdr ? `${tdr.peakTimeNs.toFixed(2)} ns round-trip · VF ${vf.toFixed(2)}` : 'Connect cable on Port 1'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Far-End Termination
              </div>
              <div className="mt-1.5">
                <span
                  className={`inline-block text-xs font-bold px-2.5 py-1 rounded-full border ${termBadgeClass}`}
                >
                  {tdr?.termination ?? 'NO DATA'}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-1">
                {tdr ? `Peak |ρ| = ${tdr.peakMag.toFixed(2)} (${tdr.peakSigned >= 0 ? '+' : ''}${tdr.peakSigned.toFixed(2)})` : 'Leave far end open or shorted'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                One-Way Loss @ {tdr ? formatFreqShort(tdr.lossFreqHz) : '—'}
              </div>
              <div className="text-2xl font-mono font-bold text-amber-400 mt-1">
                {tdr ? `${tdr.oneWayLossDb.toFixed(2)} dB` : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {tdr && tdr.lossDbPerM !== null
                  ? `${tdr.lossDbPerM.toFixed(2)} dB/m (${(tdr.lossDbPer100m ?? 0).toFixed(1)} dB/100m)`
                  : 'Calculated as −RL / 2 (far end open/short)'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                TDR Resolution &amp; Max Range
              </div>
              <div className="text-2xl font-mono font-bold text-slate-200 mt-1">
                {tdr ? formatLen(tdr.resolutionM) : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {tdr ? `Max unambiguous: ${formatLen(tdr.maxDistanceM)}` : 'Wider span = finer resolution'}
              </div>
            </div>
          </div>

          {/* TDR Chart + S11 Return Loss Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
            <div className="xl:col-span-7 h-[340px]">
              <TdrChart tdr={tdr} unit={unit} dark={dark} showSigned={showSigned} />
            </div>
            <div className="xl:col-span-5 h-[340px]">
              <FrequencyChart
                kind="rl"
                points={points}
                bands={[]}
                markers={[]}
                showBands={false}
                showChannels={false}
                dark={dark}
                focusFreqHz={tdr?.lossFreqHz ?? null}
              />
            </div>
          </div>
        </>
      ) : (
        /* COAX TEST (Z0 & Velocity Factor) */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                Coax Impedance (Z₀) &amp; Velocity Factor
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Connect the unknown cable to <b>Port 1</b>. Measure it with the far end <b>Open</b>,
                then <b>Shorted</b>. Computes Z₀ = √(Z<sub>open</sub> · Z<sub>short</sub>) without
                needing length or VF.
              </p>
            </div>

            <div className="space-y-2.5">
              {/* Step 1: Open */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <span>1. Far End OPEN</span>
                    {openSweep && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {openSweep
                      ? `Captured ${openSweep.length} pts (${formatFreqShort(openSweep[0].freq)}–${formatFreqShort(openSweep[openSweep.length - 1].freq)})`
                      : 'Leave far connector disconnected'}
                  </div>
                </div>
                <button
                  disabled={sweeping || capturingStep !== null}
                  onClick={() => void captureCoaxStep('open')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {capturingStep === 'open' ? 'Measuring...' : openSweep ? 'Re-capture' : 'Capture Open'}
                </button>
              </div>

              {/* Step 2: Short */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <span>2. Far End SHORTED</span>
                    {shortSweep && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {shortSweep
                      ? `Captured ${shortSweep.length} pts (${formatFreqShort(shortSweep[0].freq)}–${formatFreqShort(shortSweep[shortSweep.length - 1].freq)})`
                      : 'Attach calibration SHORT or short center pin to shield'}
                  </div>
                </div>
                <button
                  disabled={sweeping || capturingStep !== null}
                  onClick={() => void captureCoaxStep('short')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {capturingStep === 'short' ? 'Measuring...' : shortSweep ? 'Re-capture' : 'Capture Short'}
                </button>
              </div>

              {/* Step 3: Optional physical length */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <label className="text-xs font-semibold block">
                  3. Known Physical Length (optional — calculates exact VF)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    value={knownLengthStr}
                    onChange={(e) => setKnownLengthStr(e.target.value)}
                    placeholder={unit === 'm' ? 'e.g. 1.50' : 'e.g. 5.0'}
                    className="w-32 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <span className="text-xs font-mono text-slate-500">{unit}</span>
                  {(openSweep || shortSweep) && (
                    <button
                      onClick={() => {
                        setOpenSweep(null);
                        setShortSweep(null);
                      }}
                      className="ml-auto text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Coax Test Result Card */}
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between gap-4">
            {coaxResult ? (
              <>
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Measured Characteristic Impedance
                      </div>
                      <div className="text-4xl font-mono font-bold text-emerald-400 mt-1">
                        {coaxResult.z0Ohm.toFixed(1)} Ω
                      </div>
                      <div className="text-xs font-mono text-slate-500 mt-0.5">
                        Spread IQR ±{(coaxResult.z0SpreadOhm / 2).toFixed(1)} Ω ({coaxResult.validSamples} valid points)
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-full text-xs font-bold border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                      {coaxResult.cableClass}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-[11px] text-slate-500">Electrical Length (VF=1)</div>
                      <div className="text-lg font-mono font-bold text-slate-200 mt-0.5">
                        {coaxResult.electricalLengthM ? formatLen(coaxResult.electricalLengthM) : '—'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-[11px] text-slate-500">Computed Velocity Factor</div>
                      <div className="text-lg font-mono font-bold text-sky-400 mt-0.5">
                        {coaxResult.computedVf ? coaxResult.computedVf.toFixed(3) : 'Enter length'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-[11px] text-slate-500">
                        Avg Loss @ {formatFreqShort(coaxResult.midFreqHz)}
                      </div>
                      <div className="text-lg font-mono font-bold text-amber-400 mt-0.5">
                        {coaxResult.oneWayLossDbMid.toFixed(2)} dB
                      </div>
                    </div>
                  </div>
                </div>

                {coaxResult.computedVf && (
                  <button
                    onClick={() => {
                      setPresetId('custom');
                      setVf(Number(coaxResult.computedVf!.toFixed(3)));
                      setSubTab('tdr');
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Use VF {coaxResult.computedVf.toFixed(3)} in Cable Check →
                  </button>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 space-y-2">
                <Gauge className="w-10 h-10 text-slate-600" />
                <div className="text-sm font-semibold text-slate-300">
                  Capture both Open and Short sweeps to calculate Z₀
                </div>
                <p className="text-xs text-slate-500 max-w-md">
                  Works best when the sweep covers at least one quarter-wavelength of the cable
                  (e.g. 50 MHz – 1 GHz for short coax/pigtails, or 1 – 100 MHz for longer cables).
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
