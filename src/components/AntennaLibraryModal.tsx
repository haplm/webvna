import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  CloudUpload,
  Download,
  FolderArchive,
  Pencil,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportTouchstoneS1P, formatFreqShort, type MarkerBand } from '../rf/math';
import type { AntennaSpec } from '../rf/antennaSpec';
import { buildAiLibrarySummary } from '../rf/advisor';
import { AntennaSpecEditor } from './AntennaSpecEditor';
import {
  ANTENNA_COLORS,
  CONNECTOR_OPTIONS,
  LENGTH_PRESETS_MM,
  POLARIZATION_OPTIONS,
  antennaVariantKey,
  buildLibraryBackupJson,
  formatAntennaLabel,
  formatAntennaVariant,
  importLibraryBackupJson,
  listPreMigrationBackup,
  parseVariantFromText,
  suggestNextUnitNumber,
  type ConnectorOption,
  type PolarizationOption,
  type SavedAntenna,
} from '../storage/antennaDb';

interface AntennaLibraryModalProps {
  open: boolean;
  antennas: SavedAntenna[];
  bands?: MarkerBand[];
  initialEditId?: string | null;
  onUpdate: (antenna: SavedAntenna) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onRefresh: () => Promise<void> | void;
  onLoadIntoAnalyzer: (antenna: SavedAntenna) => void;
  onShareAntenna: (antenna: SavedAntenna) => void;
  onClose: () => void;
}

function downloadTextFile(content: string, filename: string, mime = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AntennaLibraryModal: React.FC<AntennaLibraryModalProps> = ({
  open,
  antennas,
  bands = [],
  initialEditId = null,
  onUpdate,
  onDelete,
  onRefresh,
  onLoadIntoAnalyzer,
  onShareAntenna,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [connFilter, setConnFilter] = useState<string>('all');
  const [polFilter, setPolFilter] = useState<string>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  // Draft edit state
  const [name, setName] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [connector, setConnector] = useState<ConnectorOption>('');
  const [polarization, setPolarization] = useState<PolarizationOption>('');
  const [lengthInput, setLengthInput] = useState('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(ANTENNA_COLORS[0]);
  const [spec, setSpec] = useState<AntennaSpec | undefined>(undefined);
  const [savedFlash, setSavedFlash] = useState(false);

  // Backup / restore state
  const [preMigCount, setPreMigCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    listPreMigrationBackup()
      .then((b) => setPreMigCount(b.length))
      .catch(() => setPreMigCount(0));

    const target =
      (initialEditId && antennas.find((a) => a.id === initialEditId)?.id) ||
      antennas[0]?.id ||
      null;
    setActiveId(target);
  }, [open, initialEditId]);

  const activeAntenna = useMemo(
    () => antennas.find((a) => a.id === activeId) ?? null,
    [antennas, activeId]
  );

  // Load draft whenever activeAntenna changes
  useEffect(() => {
    if (!activeAntenna) return;
    setName(activeAntenna.name);
    setUnitNumber(activeAntenna.unitNumber);
    setConnector(activeAntenna.connector ?? '');
    setPolarization(activeAntenna.polarization ?? '');
    setLengthInput(activeAntenna.lengthMm ? String(activeAntenna.lengthMm) : '');
    setNotes(activeAntenna.notes);
    setColor(activeAntenna.color);
    setSpec(activeAntenna.spec);
    setSavedFlash(false);
  }, [activeAntenna?.id]);

  const uniqueVariantsCount = useMemo(
    () => new Set(antennas.map((a) => antennaVariantKey(a))).size,
    [antennas]
  );

  const uniqueModelNames = useMemo(
    () => Array.from(new Set(antennas.map((a) => a.name.trim()).filter(Boolean))),
    [antennas]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return antennas.filter((a) => {
      if (connFilter !== 'all' && (a.connector || '') !== connFilter) return false;
      if (polFilter !== 'all' && (a.polarization || '') !== polFilter) return false;
      if (!q) return true;
      return `${a.name} #${a.unitNumber} ${a.connector || ''} ${a.polarization || ''} ${
        a.lengthMm ? `${a.lengthMm}mm` : ''
      } ${a.notes}`
        .toLowerCase()
        .includes(q);
    });
  }, [antennas, search, connFilter, polFilter]);

  if (!open) return null;

  const parsedLengthMm = (() => {
    const n = parseFloat(lengthInput.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  })();

  const isDirty =
    activeAntenna != null &&
    (name.trim() !== activeAntenna.name ||
      unitNumber.trim().replace(/^#/, '') !== activeAntenna.unitNumber ||
      connector !== (activeAntenna.connector ?? '') ||
      polarization !== (activeAntenna.polarization ?? '') ||
      parsedLengthMm !== (activeAntenna.lengthMm ?? null) ||
      notes.trim() !== activeAntenna.notes ||
      color !== activeAntenna.color ||
      JSON.stringify(spec ?? null) !== JSON.stringify(activeAntenna.spec ?? null));

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAntenna || !name.trim()) return;
    const updated: SavedAntenna = {
      ...activeAntenna,
      name: name.trim(),
      unitNumber: unitNumber.trim().replace(/^#/, ''),
      connector,
      polarization,
      lengthMm: parsedLengthMm,
      notes: notes.trim(),
      color,
      spec,
      variantMigrated: true,
    };
    await onUpdate(updated);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleAutoParse = () => {
    const parsed = parseVariantFromText(name, notes);
    if (parsed.connector) setConnector(parsed.connector);
    if (parsed.polarization) setPolarization(parsed.polarization);
    if (parsed.lengthMm != null) setLengthInput(String(parsed.lengthMm));
  };

  const handleAutoUnit = () => {
    if (!activeAntenna) return;
    const others = antennas.filter((a) => a.id !== activeAntenna.id);
    setUnitNumber(suggestNextUnitNumber(others, name, connector, polarization, parsedLengthMm));
  };

  const handleExportBackup = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadTextFile(buildLibraryBackupJson(antennas), `webvna-antennas-backup-${date}.json`);
    setStatusMsg(`Exported ${antennas.length} antenna(s) to JSON backup.`);
  };

  const handleCopyAiSummary = async () => {
    const summary = buildAiLibrarySummary(antennas, bands);
    const json = JSON.stringify(summary, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setStatusMsg(
        `Copied compact AI summary (${(json.length / 1024).toFixed(1)} KB, ${antennas.length} antennas) to clipboard.`
      );
    } catch {
      downloadTextFile(json, `webvna-ai-summary-${new Date().toISOString().slice(0, 10)}.json`);
      setStatusMsg('Clipboard blocked — downloaded compact AI summary JSON instead.');
    }
  };

  const handleExportPreMigrationBackup = async () => {
    const backup = await listPreMigrationBackup();
    const date = new Date().toISOString().slice(0, 10);
    downloadTextFile(buildLibraryBackupJson(backup), `webvna-antennas-premigration-${date}.json`);
    setStatusMsg(`Exported pre-migration backup (${backup.length} records).`);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const res = await importLibraryBackupJson(text);
      await onRefresh();
      setStatusMsg(`Imported ${res.imported} antenna(s)${res.skipped ? `, skipped ${res.skipped}` : ''}.`);
    } catch (err) {
      setStatusMsg(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportS1P = (a: SavedAntenna) => {
    const text = exportTouchstoneS1P(a.points, formatAntennaLabel(a));
    const safeName = formatAntennaLabel(a).replace(/[^a-zA-Z0-9._-]+/g, '_');
    downloadTextFile(text, `${safeName}.s1p`, 'text/plain;charset=utf-8');
  };

  const handleDeleteActive = async () => {
    if (!activeAntenna) return;
    const idx = filtered.findIndex((a) => a.id === activeAntenna.id);
    await onDelete(activeAntenna.id);
    const next = filtered[idx + 1] ?? filtered[idx - 1] ?? null;
    setActiveId(next ? next.id : null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <Pencil className="w-4 h-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold">Saved Antennas Editor &amp; Backup</h2>
              <p className="text-[11px] text-slate-500">
                {antennas.length} saved measurement{antennas.length === 1 ? '' : 's'} ·{' '}
                {uniqueVariantsCount} unique antenna variant{uniqueVariantsCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportBackup(f);
                e.target.value = '';
              }}
            />
            {preMigCount > 0 && (
              <button
                type="button"
                onClick={() => void handleExportPreMigrationBackup()}
                className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 inline-flex items-center gap-1 cursor-pointer"
                title="Download automatic pre-migration snapshot created before variant porting"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                Pre-Migration Backup ({preMigCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyAiSummary()}
              disabled={!antennas.length}
              className="px-2.5 py-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer font-medium"
              title="Copy a compact, token-efficient JSON summary of all saved antennas (stats + specs, without raw sweep points) to paste into any AI chat"
            >
              <Bot className="w-3.5 h-3.5" />
              Copy AI Summary
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={!antennas.length}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer font-medium"
              title="Download full JSON backup of all saved antennas and sweeps"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backup (.json)
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 inline-flex items-center gap-1 cursor-pointer"
              title="Restore or merge antennas from a JSON backup file"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="px-4 py-1.5 text-xs bg-sky-500/15 border-b border-sky-500/30 text-sky-300 flex items-center justify-between shrink-0">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg(null)} className="font-bold cursor-pointer">
              ×
            </button>
          </div>
        )}

        {/* Two-Pane Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* LEFT LIST */}
          <div className="w-full md:w-[340px] lg:w-[380px] shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col min-h-0 max-h-[38vh] md:max-h-none">
            <div className="p-2.5 space-y-2 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search model, connector, length, note..."
                  className="w-full text-xs pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <select
                  value={connFilter}
                  onChange={(e) => setConnFilter(e.target.value)}
                  className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All Connectors</option>
                  {CONNECTOR_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="">Unspecified</option>
                </select>
                <select
                  value={polFilter}
                  onChange={(e) => setPolFilter(e.target.value)}
                  className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All Polarizations</option>
                  {POLARIZATION_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  <option value="">Unspecified</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filtered.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-8 px-3">
                  {antennas.length === 0
                    ? 'No saved antennas yet.'
                    : 'No saved antennas match the active filter.'}
                </div>
              ) : (
                filtered.map((a) => {
                  const selected = a.id === activeId;
                  const variant = formatAntennaVariant(a);
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => setActiveId(a.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'border-sky-500 bg-sky-500/15'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: a.color }}
                          />
                          <span className="text-xs font-semibold truncate">{a.name}</span>
                        </div>
                        {a.unitNumber && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-300 font-bold shrink-0">
                            #{a.unitNumber}
                          </span>
                        )}
                      </div>
                      {variant && (
                        <div className="text-[10px] font-mono text-sky-400 mt-1 truncate">
                          {variant}
                        </div>
                      )}
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 flex items-center justify-between">
                        <span>
                          {formatFreqShort(a.startHz)}–{formatFreqShort(a.stopHz)} · min{' '}
                          {a.minSwr.toFixed(2)}
                        </span>
                        <span>{a.points.length} pts</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT EDITOR */}
          <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5">
            {!activeAntenna ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Select an antenna on the left to edit its parameters.
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="space-y-4 text-xs max-w-2xl">
                {/* Summary banner */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {formatAntennaLabel({
                        name: name.trim() || activeAntenna.name,
                        unitNumber: unitNumber.trim().replace(/^#/, ''),
                        connector,
                        polarization,
                        lengthMm: parsedLengthMm,
                      })}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {formatFreqShort(activeAntenna.startHz)} – {formatFreqShort(activeAntenna.stopHz)} ·{' '}
                      {activeAntenna.points.length} pts · Min SWR{' '}
                      <b className="text-emerald-400">{activeAntenna.minSwr.toFixed(2)}</b> @{' '}
                      {formatFreqShort(activeAntenna.minSwrFreq)} ·{' '}
                      {new Date(activeAntenna.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadIntoAnalyzer(activeAntenna);
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 text-sky-400" />
                      Analyzer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportS1P(activeAntenna)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-emerald-500 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      .s1p
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onShareAntenna(activeAntenna);
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-purple-500/40 bg-purple-500/15 text-purple-300 hover:bg-purple-500/25 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      Share DB
                    </button>
                  </div>
                </div>

                {/* Model Name & Unit # */}
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-8">
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Antenna / Model Name
                    </label>
                    <input
                      list="editor-antenna-models"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
                    />
                    <datalist id="editor-antenna-models">
                      {uniqueModelNames.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>

                  <div className="col-span-4">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-400">Unit #</label>
                      <button
                        type="button"
                        onClick={handleAutoUnit}
                        className="text-[10px] text-sky-400 hover:underline cursor-pointer"
                      >
                        Auto #
                      </button>
                    </div>
                    <div className="flex items-center">
                      <span className="px-2.5 py-2 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                        #
                      </span>
                      <input
                        value={unitNumber}
                        onChange={(e) => setUnitNumber(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-r-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono focus:outline-none focus:ring-1 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Variant Parameters */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Unique Variant Parameters
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoParse}
                      className="text-[11px] text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                      title="Extract connector, polarization and length from Name / Notes"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-parse from Notes
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Connector</label>
                      <select
                        value={connector}
                        onChange={(e) => setConnector(e.target.value as ConnectorOption)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="">— Unspecified —</option>
                        {CONNECTOR_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Polarization</label>
                      <select
                        value={polarization}
                        onChange={(e) => setPolarization(e.target.value as PolarizationOption)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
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
                      <label className="block text-[11px] text-slate-400 mb-1">Length (mm)</label>
                      <div className="flex items-center">
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          step={1}
                          value={lengthInput}
                          onChange={(e) => setLengthInput(e.target.value)}
                          placeholder="e.g. 150"
                          className="w-full px-2.5 py-2 rounded-l-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                        <span className="px-2.5 py-2 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                          mm
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-500">Presets:</span>
                    {LENGTH_PRESETS_MM.map((mm) => (
                      <button
                        key={mm}
                        type="button"
                        onClick={() => setLengthInput(String(mm))}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                          parsedLengthMm === mm
                            ? 'border-sky-500 bg-sky-500/20 text-sky-400'
                            : 'border-slate-300 dark:border-slate-700 text-slate-400 hover:border-sky-500/60'
                        }`}
                      >
                        {mm}mm
                      </button>
                    ))}
                    {lengthInput && (
                      <button
                        type="button"
                        onClick={() => setLengthInput('')}
                        className="px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Manufacturer / Lab RF Specs & AI Research Prompt */}
                <AntennaSpecEditor
                  antennaName={name}
                  polarization={polarization}
                  connector={connector}
                  lengthMm={parsedLengthMm}
                  notes={notes}
                  spec={spec}
                  onChange={setSpec}
                />

                {/* Notes */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional bench notes, batch, condition..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                </div>

                {/* Trace color */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    Trace Color
                  </label>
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

                {/* Save / Delete Footer */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDeleteActive()}
                    className="px-3 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Measurement
                  </button>

                  <div className="flex items-center gap-2">
                    {savedFlash && (
                      <span className="text-emerald-400 inline-flex items-center gap-1 font-medium">
                        <Check className="w-3.5 h-3.5" /> Saved
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={!isDirty || !name.trim()}
                      className="px-4 py-2 rounded-lg font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
