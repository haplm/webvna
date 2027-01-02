import React, { useMemo, useState } from 'react';
import { Play, Search, X } from 'lucide-react';
import { filterCatalog, rangeLabel, type RFRegion } from '../rf/catalog';
import { formatFreqShort } from '../rf/math';
import type { SweepConfig } from '../vna/protocol';

interface SweepSettingsModalProps {
  open: boolean;
  config: SweepConfig;
  maxFreqHz: number;
  region: RFRegion;
  connected: boolean;
  onApply: (cfg: SweepConfig, startSweep: boolean) => void;
  onClose: () => void;
}

const UNITS = [
  { label: 'Hz', mult: 1 },
  { label: 'kHz', mult: 1e3 },
  { label: 'MHz', mult: 1e6 },
  { label: 'GHz', mult: 1e9 },
] as const;

function bestUnit(hz: number): number {
  if (hz >= 1e9) return 1e9;
  if (hz >= 1e6) return 1e6;
  if (hz >= 1e3) return 1e3;
  return 1;
}

export const SweepSettingsModal: React.FC<SweepSettingsModalProps> = ({
  open,
  config,
  maxFreqHz,
  region,
  connected,
  onApply,
  onClose,
}) => {
  const [mode, setMode] = useState<'startstop' | 'centerspan'>('startstop');
  const [startHz, setStartHz] = useState(config.startHz);
  const [stopHz, setStopHz] = useState(config.stopHz);
  const [points, setPoints] = useState(config.points);
  const [average, setAverage] = useState(config.average);
  const [txPower, setTxPower] = useState(config.txPower);
  const [padPct, setPadPct] = useState(15);
  const [search, setSearch] = useState('');

  React.useEffect(() => {
    if (open) {
      setStartHz(config.startHz);
      setStopHz(config.stopHz);
      setPoints(config.points);
      setAverage(config.average);
      setTxPower(config.txPower);
    }
  }, [open, config]);

  const presets = useMemo(() => {
    const quick = [
      { name: 'FPV 5.8G + Lowband (5.35 – 5.95G)', startHz: 5_350e6, stopHz: 5_950e6 },
      { name: 'DJI O4 Full (5.1 + 5.8G)', startHz: 5_170e6, stopHz: 5_850e6 },
      { name: 'FPV Wideband (4.5 – 6.0G)', startHz: 4_500e6, stopHz: 6_000e6 },
      { name: 'Full HF (1 – 30 MHz)', startHz: 1e6, stopHz: 30e6 },
      { name: 'VHF + UHF (130 – 470 MHz)', startHz: 130e6, stopHz: 470e6 },
      { name: 'Full 50 kHz – 6.3 GHz', startHz: 50e3, stopHz: 6_300e6 },
    ];
    const fromCatalog = filterCatalog(null, region, search).map((s) => ({
      name: s.name,
      startHz: s.startHz,
      stopHz: s.stopHz,
    }));
    const q = search.trim().toLowerCase();
    const filteredQuick = q ? quick.filter((p) => p.name.toLowerCase().includes(q)) : quick;
    return [...filteredQuick, ...fromCatalog].slice(0, 24);
  }, [region, search]);

  if (!open) return null;

  const valid = startHz >= 50_000 && stopHz > startHz && stopHz <= maxFreqHz;
  const centerHz = Math.round((startHz + stopHz) / 2);
  const spanHz = Math.max(1, stopHz - startHz);
  const stepHz = spanHz / Math.max(1, points - 1);

  const applyPreset = (lo: number, hi: number) => {
    const sp = hi - lo;
    const pad = Math.round((sp * padPct) / 100);
    setStartHz(Math.max(50_000, lo - pad));
    setStopHz(Math.min(maxFreqHz, hi + pad));
  };

  const renderFreqField = (label: string, valueHz: number, onSet: (hz: number) => void) => {
    const mult = bestUnit(valueHz);
    const val = Number((valueHz / mult).toFixed(4));
    return (
      <div>
        <label className="block text-[11px] text-slate-500 mb-1">{label}</label>
        <div className="flex gap-1.5">
          <input
            type="number"
            step="any"
            value={val}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n > 0) onSet(Math.round(n * mult));
            }}
            className="flex-1 px-2.5 py-1.5 text-sm font-mono text-right rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <select
            value={mult}
            onChange={(e) => onSet(Math.round(val * Number(e.target.value)))}
            className="px-2 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {UNITS.map((u) => (
              <option key={u.label} value={u.mult}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <h2 className="text-sm font-semibold">Sweep Settings</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Quick Presets */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Quick Band Presets
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Padding:</span>
                {[0, 10, 15, 25, 50].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPadPct(p)}
                    className={`px-2 py-0.5 text-xs rounded cursor-pointer ${
                      padPct === p
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter..."
                    className="text-xs pl-7 pr-2 py-1 w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
              {presets.map((p) => (
                <button
                  key={p.name}
                  onClick={() => applyPreset(p.startHz, p.stopHz)}
                  className="text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-500/70 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-medium truncate">{p.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {rangeLabel(p.startHz, p.stopHz)}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Range */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 text-xs">
                <button
                  onClick={() => setMode('startstop')}
                  className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                    mode === 'startstop' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-500'
                  }`}
                >
                  Start / Stop
                </button>
                <button
                  onClick={() => setMode('centerspan')}
                  className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                    mode === 'centerspan' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-500'
                  }`}
                >
                  Center / Span
                </button>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {formatFreqShort(startHz)} – {formatFreqShort(stopHz)} · {formatFreqShort(stepHz)}/step
              </span>
            </div>

            {mode === 'startstop' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {renderFreqField('Start Frequency', startHz, setStartHz)}
                {renderFreqField('Stop Frequency', stopHz, setStopHz)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {renderFreqField('Center Frequency', centerHz, (c) => {
                  const half = Math.round(spanHz / 2);
                  setStartHz(Math.max(50_000, c - half));
                  setStopHz(Math.min(maxFreqHz, c + half));
                })}
                {renderFreqField('Span', spanHz, (sp) => {
                  const half = Math.round(sp / 2);
                  setStartHz(Math.max(50_000, centerHz - half));
                  setStopHz(Math.min(maxFreqHz, centerHz + half));
                })}
              </div>
            )}

            {!valid && (
              <p className="text-xs text-rose-400 font-medium">
                Start must be ≥ 50 kHz, Stop &gt; Start, and Stop ≤ {formatFreqShort(maxFreqHz)}.
              </p>
            )}
          </div>

          {/* Points, Averaging, TX Power */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Sweep Points</label>
              <select
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              >
                {[51, 101, 201, 301, 401, 501, 1001].map((n) => (
                  <option key={n} value={n}>
                    {n} pts
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Hardware Averaging</label>
              <select
                value={average}
                onChange={(e) => setAverage(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              >
                {[1, 2, 3, 4, 5, 8, 10].map((a) => (
                  <option key={a} value={a}>
                    {a}×
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">TX Power</label>
              <select
                value={txPower}
                onChange={(e) => setTxPower(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value={0}>Low (0)</option>
                <option value={1}>Medium (1)</option>
                <option value={2}>High (2)</option>
                <option value={3}>Maximum (3)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            disabled={!valid}
            onClick={() => {
              onApply({ startHz, stopHz, points, average, txPower }, false);
              onClose();
            }}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
          >
            Apply
          </button>
          <button
            disabled={!valid}
            onClick={() => {
              onApply({ startHz, stopHz, points, average, txPower }, true);
              onClose();
            }}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {connected ? 'Apply & Sweep' : 'Apply (Demo)'}
          </button>
        </div>
      </div>
    </div>
  );
};
