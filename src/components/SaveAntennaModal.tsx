import React, { useEffect, useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import { formatFreqShort, type SweepPoint } from '../rf/math';
import type { AntennaSpec } from '../rf/antennaSpec';
import { inferAntennaTaxonomy, type AntennaTaxonomy } from '../rf/taxonomy';
import { AntennaSpecEditor } from './AntennaSpecEditor';
import { ContextualConnectorSelect, TaxonomySelector } from './TaxonomySelector';
import {
  ANTENNA_COLORS,
  LENGTH_PRESETS_MM,
  POLARIZATION_OPTIONS,
  formatAntennaLabel,
  parseVariantFromText,
  suggestNextUnitNumber,
  summarizeSweep,
  type ConnectorOption,
  type PolarizationOption,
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
  const [connector, setConnector] = useState<ConnectorOption>('SMA');
  const [polarization, setPolarization] = useState<PolarizationOption>('LHCP');
  const [lengthInput, setLengthInput] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(ANTENNA_COLORS[0]);
  const [taxonomy, setTaxonomy] = useState<AntennaTaxonomy>({
    domain: 'rc',
    application: 'fpv_video',
    bandProfiles: ['fpv_58'],
    formFactor: 'omni_cp',
  });
  const [spec, setSpec] = useState<AntennaSpec | undefined>(undefined);
  const [unitTouched, setUnitTouched] = useState(false);

  const uniqueModelNames = useMemo(
    () => Array.from(new Set(existing.map((a) => a.name.trim()).filter(Boolean))),
    [existing]
  );

  const parsedLengthMm = useMemo(() => {
    const n = parseFloat(lengthInput.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  }, [lengthInput]);

  useEffect(() => {
    if (!open) return;
    const initialName =
      defaultName && !defaultName.startsWith('Demo') && !defaultName.startsWith('LiteVNA')
        ? defaultName
        : existing[0]?.name || 'DJI O4 Antenna';
    const parsed = parseVariantFromText(initialName, '');
    const initConn = parsed.connector || existing[0]?.connector || '';
    const initPol = parsed.polarization || existing[0]?.polarization || '';
    const initLen = parsed.lengthMm ?? existing[0]?.lengthMm ?? null;

    setName(initialName);
    setConnector(initConn);
    setPolarization(initPol);
    setLengthInput(initLen ? String(initLen) : '');
    setUnitNumber(suggestNextUnitNumber(existing, initialName, initConn, initPol, initLen));
    setUnitTouched(false);
    setNotes('');
    setSpec(undefined);
    const sweepSum = summarizeSweep(points);
    setTaxonomy(
      inferAntennaTaxonomy({
        name: initialName,
        polarization: initPol,
        connector: initConn,
        notes: '',
        startHz: sweepSum.startHz,
        stopHz: sweepSum.stopHz,
      })
    );
    setColor(ANTENNA_COLORS[existing.length % ANTENNA_COLORS.length]);
  }, [open, existing, defaultName]);

  // Keep auto unit # synced to the unique (name + connector + polarization + length) variant
  useEffect(() => {
    if (!open || unitTouched) return;
    setUnitNumber(suggestNextUnitNumber(existing, name, connector, polarization, parsedLengthMm));
  }, [open, unitTouched, existing, name, connector, polarization, parsedLengthMm]);

  if (!open) return null;

  const summary = summarizeSweep(points);
  const previewLabel = formatAntennaLabel({
    name: name.trim() || 'Antenna',
    unitNumber: unitNumber.trim().replace(/^#/, ''),
    connector,
    polarization,
    lengthMm: parsedLengthMm,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || !points.length) return;
    const item: SavedAntenna = {
      id: `ant_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      unitNumber: unitNumber.trim().replace(/^#/, ''),
      connector,
      polarization,
      lengthMm: parsedLengthMm,
      notes: notes.trim(),
      color,
      taxonomy,
      spec,
      createdAt: new Date().toISOString(),
      variantMigrated: true,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto"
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
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. GEPRC Momoda 2"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              <datalist id="saved-antenna-models">
                {uniqueModelNames.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div className="col-span-4">
              <label className="block text-[11px] text-slate-500 mb-1">Unit # (for variant)</label>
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

          {/* 4-Axis Antenna Taxonomy */}
          <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <TaxonomySelector taxonomy={taxonomy} onChange={setTaxonomy} compact />
          </div>

          {/* Isolated Variant Parameters: Connector, Polarization, Length */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Connector</label>
              <ContextualConnectorSelect
                value={connector}
                onChange={setConnector}
                application={taxonomy.application}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Polarization</label>
              <select
                value={polarization}
                onChange={(e) => setPolarization(e.target.value as PolarizationOption)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
              >
                <option value="">— Unspecified —</option>
                {POLARIZATION_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Length (mm)</label>
              <div className="flex items-center">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  step={1}
                  value={lengthInput}
                  onChange={(e) => setLengthInput(e.target.value)}
                  placeholder="e.g. 150"
                  className="w-full px-2 py-1.5 rounded-l-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
                <span className="px-2 py-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  mm
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] text-slate-500 mr-1">Quick length:</span>
            {LENGTH_PRESETS_MM.map((mm) => (
              <button
                key={mm}
                type="button"
                onClick={() => setLengthInput(String(mm))}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                  parsedLengthMm === mm
                    ? 'border-sky-500 bg-sky-500/20 text-sky-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500/60'
                }`}
              >
                {mm}mm
              </button>
            ))}
            {lengthInput && (
              <button
                type="button"
                onClick={() => setLengthInput('')}
                className="px-1.5 py-0.5 rounded text-[10px] text-slate-400 hover:text-rose-400 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Notes (optional bench notes)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. free space, brand new batch 2026"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          <AntennaSpecEditor
            antennaName={name}
            polarization={polarization}
            connector={connector}
            lengthMm={parsedLengthMm}
            notes={notes}
            spec={spec}
            onChange={setSpec}
            defaultCollapsed
          />

          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1.5">Trace Color</label>
              <div className="flex items-center gap-2">
                {ANTENNA_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="text-right min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Saved Label</div>
              <div className="text-[11px] font-semibold text-sky-400 truncate max-w-[230px]">
                {previewLabel}
              </div>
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
