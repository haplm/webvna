import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Filter,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  formatFreqShort,
  type MarkerBand,
  type StandaloneMarker,
  type SweepPoint,
} from '../rf/math';
import {
  analyzeChokeBands,
  analyzeFilter,
  applyThruNormalization,
  formatOhmsCompact,
  type ChokeRating,
} from '../rf/tasks';
import { FrequencyChart } from './charts/FrequencyChart';

interface FilterChokeViewProps {
  points: SweepPoint[];
  bands: MarkerBand[];
  showBands: boolean;
  showChannels: boolean;
  dark: boolean;
  connected: boolean;
  sweeping: boolean;
  thruPoints: SweepPoint[] | null;
  onCaptureThru: () => Promise<void>;
  onClearThru: () => void;
  onRunSweep: () => void;
  onOpenBandsModal: () => void;
}

function chokeBadgeClass(rating: ChokeRating): string {
  switch (rating) {
    case 'GOOD':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
    case 'OKAY':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
    case 'WEAK':
      return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
    default:
      return 'bg-slate-500/20 text-slate-400 border-slate-500/40';
  }
}

export const FilterChokeView: React.FC<FilterChokeViewProps> = ({
  points,
  bands,
  showBands,
  showChannels,
  dark,
  connected,
  sweeping,
  thruPoints,
  onCaptureThru,
  onClearThru,
  onRunSweep,
  onOpenBandsModal,
}) => {
  const [subTab, setSubTab] = useState<'filter' | 'choke'>('filter');
  const [capturingThru, setCapturingThru] = useState(false);
  const [maxChart, setMaxChart] = useState<'s21' | 'rl' | null>(null);

  const normalizedPoints = useMemo(
    () => applyThruNormalization(points, thruPoints),
    [points, thruPoints]
  );

  const filterRes = useMemo(() => analyzeFilter(normalizedPoints), [normalizedPoints]);
  const chokeStats = useMemo(
    () => analyzeChokeBands(normalizedPoints, bands),
    [normalizedPoints, bands]
  );

  // Auto-generated markers for -3 dB cutoffs & center/notch frequency
  const filterMarkers: StandaloneMarker[] = useMemo(() => {
    if (!filterRes) return [];
    const list: StandaloneMarker[] = [];
    if (filterRes.fcLowHz) {
      list.push({
        id: '__fc_low',
        sourceId: 'filter',
        name: '-3dB L',
        freqHz: filterRes.fcLowHz,
        color: '#f59e0b',
      });
    }
    if (filterRes.fcHighHz) {
      list.push({
        id: '__fc_high',
        sourceId: 'filter',
        name: '-3dB H',
        freqHz: filterRes.fcHighHz,
        color: '#f59e0b',
      });
    }
    if (filterRes.type === 'NOTCH' && filterRes.centerFreqHz) {
      list.push({
        id: '__notch',
        sourceId: 'filter',
        name: 'Notch',
        freqHz: filterRes.centerFreqHz,
        color: '#f43f5e',
      });
    } else if (filterRes.type === 'BPF' && filterRes.centerFreqHz) {
      list.push({
        id: '__center',
        sourceId: 'filter',
        name: 'f0',
        freqHz: filterRes.centerFreqHz,
        color: '#22c55e',
      });
    }
    return list;
  }, [filterRes]);

  const handleThru = async () => {
    setCapturingThru(true);
    try {
      await onCaptureThru();
    } finally {
      setCapturingThru(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
      {/* Top Sub-mode & THRU Normalization Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-xs">
            <button
              onClick={() => {
                setSubTab('filter');
                setMaxChart(null);
              }}
              className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'filter' ? 'bg-sky-600 text-white' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filter Check (S21)
            </button>
            <button
              onClick={() => {
                setSubTab('choke');
                setMaxChart(null);
              }}
              className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === 'choke' ? 'bg-sky-600 text-white' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Choke / Balun Check
            </button>
          </div>

          <span className="text-[11px] text-slate-500 hidden md:inline">
            {subTab === 'filter'
              ? 'Connect DUT between Port 1 (S11) and Port 2 (S21).'
              : 'Connect choke shield/winding in series between Port 1 and Port 2.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {thruPoints ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="font-semibold">THRU Normalized</span>
              <button
                onClick={onClearThru}
                title="Clear THRU normalization"
                className="ml-1 text-emerald-300 hover:text-rose-400 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          ) : null}

          <button
            disabled={sweeping || capturingThru}
            onClick={() => void handleThru()}
            className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 disabled:opacity-40 font-medium cursor-pointer"
            title="Connect Port 1 directly to Port 2 (through patch cables) and click to zero out cable loss"
          >
            {capturingThru ? 'Capturing THRU...' : thruPoints ? 'Re-capture THRU' : 'Capture THRU (0 dB)'}
          </button>

          {subTab === 'choke' && (
            <button
              onClick={onOpenBandsModal}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              Bands
            </button>
          )}

          <button
            disabled={sweeping}
            onClick={onRunSweep}
            className="px-3 py-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {connected ? 'Measure DUT' : 'Run Sweep'}
          </button>
        </div>
      </div>

      {subTab === 'filter' ? (
        <>
          {/* Filter Auto-Detection Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Detected Topology
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xl font-bold text-violet-400">
                  {filterRes?.type ?? '—'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                {filterRes?.typeLabel ?? 'Run an S21 sweep'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                −3 dB Cutoff(s)
              </div>
              <div className="text-lg font-mono font-bold text-amber-400 mt-1">
                {filterRes
                  ? filterRes.fcLowHz && filterRes.fcHighHz
                    ? `${formatFreqShort(filterRes.fcLowHz)} – ${formatFreqShort(filterRes.fcHighHz)}`
                    : filterRes.fcHighHz
                      ? formatFreqShort(filterRes.fcHighHz)
                      : filterRes.fcLowHz
                        ? formatFreqShort(filterRes.fcLowHz)
                        : 'None in sweep'
                  : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {filterRes?.bandwidthHz
                  ? `BW ${formatFreqShort(filterRes.bandwidthHz)}${filterRes.qFactor ? ` · Q = ${filterRes.qFactor.toFixed(1)}` : ''}`
                  : filterRes?.centerFreqHz
                    ? `Center: ${formatFreqShort(filterRes.centerFreqHz)}`
                    : 'Threshold: peak − 3.0 dB'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Passband Insertion Loss
              </div>
              <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                {filterRes ? `${filterRes.passbandLossDb.toFixed(2)} dB` : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {filterRes ? `Peak S21: ${filterRes.peakDb.toFixed(2)} dB @ ${formatFreqShort(filterRes.peakFreqHz)}` : ''}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                Stopband Rejection
              </div>
              <div className="text-2xl font-mono font-bold text-sky-400 mt-1">
                {filterRes ? `${filterRes.stopbandRejectionDb.toFixed(1)} dB` : '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {filterRes ? `Min S21: ${filterRes.minDb.toFixed(1)} dB @ ${formatFreqShort(filterRes.minFreqHz)}` : ''}
              </div>
            </div>
          </div>

          {/* Filter Charts (S21 + S11 Return Loss) */}
          <div
            className={`grid gap-3 ${
              maxChart ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'
            }`}
          >
            {(!maxChart || maxChart === 's21') && (
              <div
                className={
                  maxChart === 's21' ? 'h-[62vh] min-h-[420px]' : 'xl:col-span-7 h-[360px]'
                }
              >
                <FrequencyChart
                  kind="s21"
                  points={normalizedPoints}
                  bands={bands}
                  markers={filterMarkers}
                  showBands={showBands}
                  showChannels={false}
                  dark={dark}
                  isMaximized={maxChart === 's21'}
                  onToggleMaximize={() => setMaxChart((p) => (p === 's21' ? null : 's21'))}
                />
              </div>
            )}
            {(!maxChart || maxChart === 'rl') && (
              <div
                className={
                  maxChart === 'rl' ? 'h-[62vh] min-h-[420px]' : 'xl:col-span-5 h-[360px]'
                }
              >
                <FrequencyChart
                  kind="rl"
                  points={normalizedPoints}
                  bands={bands}
                  markers={filterMarkers}
                  showBands={showBands}
                  showChannels={false}
                  dark={dark}
                  isMaximized={maxChart === 'rl'}
                  onToggleMaximize={() => setMaxChart((p) => (p === 'rl' ? null : 'rl'))}
                />
              </div>
            )}
          </div>
        </>
      ) : (
        /* CHOKE / BALUN CHECK */
        <div className="space-y-3">
          {/* Per-Band Choke Rating Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Common-Mode Choke Effectiveness by Band
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                GOOD ≥ 20 dB (≥ 900 Ω) · OKAY 12–20 dB · WEAK &lt; 12 dB
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="py-1.5 pr-2">Band</th>
                    <th className="py-1.5 px-2">Range</th>
                    <th className="py-1.5 px-2 text-right">Min Atten</th>
                    <th className="py-1.5 px-2 text-right">Avg Atten</th>
                    <th className="py-1.5 px-2 text-right">Max Atten</th>
                    <th className="py-1.5 px-2 text-right">Min |Z|</th>
                    <th className="py-1.5 px-2 text-right">Avg |Z|</th>
                    <th className="py-1.5 pl-2 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono">
                  {chokeStats.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-2 font-sans font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: row.color }}
                          />
                          {row.name}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-slate-500">
                        {formatFreqShort(row.startHz)} – {formatFreqShort(row.stopHz)}
                      </td>
                      {row.pointsCount > 0 ? (
                        <>
                          <td className="py-2 px-2 text-right font-bold text-slate-200">
                            {row.minAttenDb.toFixed(1)} dB
                          </td>
                          <td className="py-2 px-2 text-right">{row.avgAttenDb.toFixed(1)} dB</td>
                          <td className="py-2 px-2 text-right text-slate-400">
                            {row.maxAttenDb.toFixed(1)} dB
                          </td>
                          <td className="py-2 px-2 text-right font-bold text-sky-400">
                            {formatOhmsCompact(row.minImpedanceOhm)}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-300">
                            {formatOhmsCompact(row.avgImpedanceOhm)}
                          </td>
                        </>
                      ) : (
                        <td colSpan={5} className="py-2 px-2 text-right font-sans text-slate-500">
                          out of sweep
                        </td>
                      )}
                      <td className="py-2 pl-2 text-right font-sans">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${chokeBadgeClass(row.rating)}`}
                        >
                          {row.rating}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Choke S21 Curve across Bands */}
          <div className="h-[360px]">
            <FrequencyChart
              kind="s21"
              points={normalizedPoints}
              bands={bands}
              markers={[]}
              showBands={showBands}
              showChannels={showChannels}
              dark={dark}
            />
          </div>
        </div>
      )}
    </div>
  );
};
