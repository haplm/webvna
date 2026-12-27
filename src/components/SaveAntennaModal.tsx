import React, { useEffect, useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import { formatFreqShort, type SweepPoint } from '../rf/math';
import {
  ANTENNA_COLORS,
  suggestNextUnitNumber,
  summarizeSweep,
  type SavedAntenna,
} from '../storage/antennaDb';

interface SaveAntennaModalProps {
  open: boolean;
  points: SweepPoint[];
  existing: SavedAntenna[];
  defaultName?: string;
  onSave: (antenna: SavedAntenna) => void;
  onClose: () => void;
}

export const SaveAntennaModal: React.FC<SaveAntennaModalProps> = ({
  open,
  points,
  existing,
  defaultName = '',
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(defaultName || 'DJI O4 Antenna');
  const [unitNumber, setUnitNumber] = useState('1');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(ANTENNA_COLORS[0]);
  const [unitTouched, setUnitTouched] = useState(false);

  const uniqueModelNames = useMemo(
    () => Array.from(new Set(existing.map((a) => a.name.trim()).filter(Boolean))),
    [existing]
  );

  useEffect(() => {
    if (!open) return;
    const initialName = defaultName && !defaultName.startsWith('Demo') && !defaultName.startsWith('LiteVNA')
      ? defaultName
      : existing[0]?.name || 'DJI O4 Antenna';
    setName(initialName);
    setUnitNumber(suggestNextUnitNumber(existing, initialName));
    setUnitTouched(false);
    setNotes('');
    setColor(ANTENNA_COLORS[existing.length % ANTENNA_COLORS.length]);
  }, [open, existing, defaultName]);

  if (!open) return null;

  const summary = summarizeSweep(points);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!unitTouched) {
      setUnitNumber(suggestNextUnitNumber(existing, val));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || !points.length) return;
    const item: SavedAntenna = {
      id: `ant_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      unitNumber: unitNumber.trim().replace(/^#/, ''),
      notes: notes.trim(),
      color,
      createdAt: new Date().toISOString(),
      ...summary,
      points: points.map((p) => ({
        freq: p.freq,
        s11: { re: p.s11.re, im: p.s11.im },
        s21: { re: p.s21.re, im: p.s21.im },
      })),
    };
    onSave(item);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <h2 className="text-sm font-semibold">Save Antenna Measurement</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 font-mono text-[11px] flex flex-wrap justify-between gap-2 text-slate-600 dark:text-slate-300">
            <span>
              {formatFreqShort(summary.startHz)} – {formatFreqShort(summary.stopHz)}
            </span>
            <span>{points.length} pts</span>
            <span>
              Min SWR <b className="text-emerald-400">{summary.minSwr.toFixed(2)}</b> @{' '}
              {formatFreqShort(summary.minSwrFreq)}
            </span>
          </div>

          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-8">
              <label className="block text-[11px] text-slate-500 mb-1">Antenna / Model Name</label>
              <input
                list="saved-antenna-models"
                required
                autoFocus
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. TrueRC Singularity 5.8"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              <datalist id="saved-antenna-models">
                {uniqueModelNames.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div className="col-span-4">
              <label className="block text-[11px] text-slate-500 mb-1">Unit # (Kus)</label>
              <div className="flex items-center">
                <span className="px-2 py-1.5 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  #
                </span>
                <input
                  value={unitNumber}
                  onChange={(e) => {
                    setUnitNumber(e.target.value);
                    setUnitTouched(true);
                  }}
                  placeholder="1"
                  className="w-full px-2 py-1.5 rounded-r-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Notes (connector, polarization, setup)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. uFL LHCP, free space, 120mm"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1.5">Trace Color</label>
            <div className="flex items-center gap-2">
              {ANTENNA_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || !points.length}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save to Library
          </button>
        </div>
      </form>
    </div>
  );
};
