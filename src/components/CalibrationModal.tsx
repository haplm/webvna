import React, { useState } from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';
import {
  computeSolCalibration,
  formatFreqShort,
  type SolCalibration,
  type SweepPoint,
} from '../rf/math';

interface CalibrationModalProps {
  open: boolean;
  connected: boolean;
  calibration: SolCalibration | null;
  useBrowserCal: boolean;
  onUseBrowserCalChange: (v: boolean) => void;
  onSaveCalibration: (cal: SolCalibration | null) => void;
  onMeasureStandard: () => Promise<SweepPoint[]>;
  onClose: () => void;
}

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  open,
  connected,
  calibration,
  useBrowserCal,
  onUseBrowserCalChange,
  onSaveCalibration,
  onMeasureStandard,
  onClose,
}) => {
  const [openPts, setOpenPts] = useState<SweepPoint[] | null>(null);
  const [shortPts, setShortPts] = useState<SweepPoint[] | null>(null);
  const [loadPts, setLoadPts] = useState<SweepPoint[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const capture = async (kind: 'open' | 'short' | 'load') => {
    setBusy(kind);
    setError(null);
    try {
      const pts = await onMeasureStandard();
      if (kind === 'open') setOpenPts(pts);
      else if (kind === 'short') setShortPts(pts);
      else setLoadPts(pts);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const applySol = () => {
    if (!openPts || !shortPts || !loadPts) return;
    const cal = computeSolCalibration(openPts, shortPts, loadPts);
    if (!cal) {
      setError('Failed to compute SOL calibration.');
      return;
    }
    onSaveCalibration(cal);
    onUseBrowserCalChange(true);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <h2 className="text-sm font-semibold">1-Port SOL Calibration</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-slate-700 dark:text-slate-200">
            <b>Note on LiteVNA-64 DipStick:</b> DipStick automatically applies its internal flash SOL
            calibration during PC sweeps (<code className="font-mono">pccal on</code>). Use browser SOL
            calibration below if you want an extra calibration plane (e.g., at the end of an SMA adapter or pigtail)
            or when <code className="font-mono">pccal off</code>.
          </div>

          {calibration && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
              <div>
                <div className="font-semibold text-emerald-400">Browser SOL Calibration Saved</div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {formatFreqShort(calibration.startHz)} – {formatFreqShort(calibration.stopHz)} ·{' '}
                  {calibration.terms.length} pts
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useBrowserCal}
                    onChange={(e) => onUseBrowserCalChange(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Apply
                </label>
                <button
                  onClick={() => {
                    onSaveCalibration(null);
                    onUseBrowserCalChange(false);
                  }}
                  className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  title="Delete saved calibration"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {(
              [
                ['open', '1. OPEN standard', openPts],
                ['short', '2. SHORT standard', shortPts],
                ['load', '3. LOAD (50 Ω) standard', loadPts],
              ] as const
            ).map(([key, label, data]) => (
              <div
                key={key}
                className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50"
              >
                <div className="flex items-center gap-2">
                  {data ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-500 inline-block" />
                  )}
                  <span className="font-medium">{label}</span>
                </div>
                <button
                  disabled={!connected || busy !== null}
                  onClick={() => capture(key)}
                  className="px-3 py-1 rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-sky-600 hover:text-white disabled:opacity-40 cursor-pointer font-medium"
                >
                  {busy === key ? 'Measuring...' : data ? 'Re-measure' : 'Measure'}
                </button>
              </div>
            ))}
          </div>

          {!connected && (
            <p className="text-amber-400">Connect your LiteVNA-64 first to capture SOL standards.</p>
          )}
          {error && <p className="text-rose-400">{error}</p>}
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            Close
          </button>
          <button
            disabled={!openPts || !shortPts || !loadPts}
            onClick={applySol}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
          >
            Compute &amp; Apply SOL Cal
          </button>
        </div>
      </div>
    </div>
  );
};
