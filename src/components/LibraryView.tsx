import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CloudUpload,
  Compass,
  Download,
  Filter,
  GitCompareArrows,
  Layers,
  Pencil,
  Plus,
  Radio,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  buildAiLibrarySummary,
  evaluateAntennaInBand,
  evaluateUnitHealth,
  resolveEffectiveSpec,
  type UnitHealthStatus,
} from '../rf/advisor';
import { AiHelpTrigger } from './AiHelpTrigger';
import {
  cloneSpec,
  createEmptyAntennaSpec,
  formatSourceTierLabel,
  type AntennaSpec,
} from '../rf/antennaSpec';
import {
  SMOOTH_OPTIONS,
  computeBandStats,
  exportTouchstoneS1P,
  formatChannelMhz,
  formatFreqShort,
  smoothSweepPoints,
  type BandGrade,
  type MarkerBand,
} from '../rf/math';
import {
  ANTENNA_DOMAINS,
  buildBandsFromCatalogIds,
  buildBandsFromProfiles,
  getApplicationDef,
  getApplicationsForDomain,
  getBandProfileDef,
  getBandProfilesFor,
  getConnectorsForApplication,
  getDomainDef,
  getFormFactorDef,
  getFormFactorsForDomain,
  inferAntennaTaxonomy,
  resolveConfiguredCatalogIdsForApp,
  type AntennaApplicationId,
  type AntennaDomainId,
  type AntennaFormFactorId,
  type AntennaTaxonomy,
  type AppBandPrefs,
  type BandProfileId,
} from '../rf/taxonomy';
import {
  ANTENNA_COLORS,
  LENGTH_PRESETS_MM,
  POLARIZATION_OPTIONS,
  buildLibraryBackupJson,
  formatAntennaLabel,
  formatAntennaVariant,
  importLibraryBackupJson,
  parseVariantFromText,
  suggestNextUnitNumber,
  type ConnectorOption,
  type PolarizationOption,
  type SavedAntenna,
} from '../storage/antennaDb';
import { AntennaSpecEditor } from './AntennaSpecEditor';
import { RadiationPatternCard } from './RadiationPatternCard';
import { ContextualConnectorSelect, TaxonomySelector } from './TaxonomySelector';
import { FrequencyChart } from './charts/FrequencyChart';
import { SmithChart } from './charts/SmithChart';

interface LibraryViewProps {
  antennas: SavedAntenna[];
  bands: MarkerBand[];
  initialSelectedId?: string | null;
  dark: boolean;
  smoothWindow: number;
  onSmoothChange: (win: number) => void;
  onUpdate: (antenna: SavedAntenna) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onRefresh: () => Promise<void> | void;
  onSaveLive: () => void;
  onLoadIntoAnalyzer: (antenna: SavedAntenna) => void;
  onCompareAntennas: (ids: string[], suggestedBands?: MarkerBand[]) => void;
  onShareAntenna: (antenna: SavedAntenna) => void;
  onOpenBandsModal?: () => void;
  onOpenTaxonomyBands?: () => void;
  appBandPrefs: AppBandPrefs;
}

type DetailTab = 'overview' | 'charts' | 'specs' | 'edit';
type BandSourceMode = 'auto' | 'toolbar';
type LibraryChartId = 'vswr' | 'rl' | 'smith' | 's21';
type SortKey = 'newest' | 'name' | 'swr' | 'gain';

const LIBRARY_CHARTS: { id: LibraryChartId; label: string }[] = [
  { id: 'vswr', label: 'VSWR' },
  { id: 'rl', label: 'Return Loss' },
  { id: 'smith', label: 'Smith' },
  { id: 's21', label: 'S21' },
];

function gradeAccentColor(grade: BandGrade): string {
  switch (grade) {
    case 'EXCELLENT':
      return '#22c55e';
    case 'GOOD':
      return '#38bdf8';
    case 'FAIR':
      return '#f59e0b';
    case 'POOR':
      return '#fb7185';
    default:
      return '#64748b';
  }
}

function qualityDotColor(status: UnitHealthStatus, minSwr: number): string {
  switch (status) {
    case 'in_spec':
      return '#22c55e';
    case 'marginal':
      return '#f59e0b';
    case 'shifted':
      return '#f97316';
    case 'out_of_spec':
      return '#fb7185';
    default:
      if (minSwr > 0 && minSwr <= 1.5) return '#22c55e';
      if (minSwr <= 2.0) return '#f59e0b';
      return '#fb7185';
  }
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

function swrColor(swr: number): string {
  if (swr <= 1.5) return 'text-emerald-400';
  if (swr <= 2.0) return 'text-amber-400';
  return 'text-rose-400';
}

function healthBadgeClass(status: UnitHealthStatus): string {
  switch (status) {
    case 'in_spec':
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40';
    case 'marginal':
      return 'bg-amber-500/15 text-amber-400 border-amber-500/40';
    case 'shifted':
      return 'bg-orange-500/15 text-orange-400 border-orange-500/40';
    case 'out_of_spec':
      return 'bg-rose-500/15 text-rose-400 border-rose-500/40';
    default:
      return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
  }
}

function gradeBadgeClass(grade: BandGrade): string {
  switch (grade) {
    case 'EXCELLENT':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
    case 'GOOD':
      return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
    case 'FAIR':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
    case 'POOR':
      return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
    default:
      return 'bg-slate-500/20 text-slate-400 border-slate-500/40';
  }
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  antennas,
  bands,
  initialSelectedId = null,
  dark,
  smoothWindow,
  onSmoothChange,
  onUpdate,
  onDelete,
  onRefresh,
  onSaveLive,
  onLoadIntoAnalyzer,
  onCompareAntennas,
  onShareAntenna,
  onOpenBandsModal,
  onOpenTaxonomyBands,
  appBandPrefs,
}) => {
  // Selection & Tab
  const [activeId, setActiveId] = useState<string | null>(initialSelectedId ?? antennas[0]?.id ?? null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [bandSource, setBandSource] = useState<BandSourceMode>('auto');
  const [visibleCharts, setVisibleCharts] = useState<LibraryChartId[]>(['vswr', 'rl', 'smith']);
  const [showChartChannels, setShowChartChannels] = useState(true);
  const [hiddenChartBandIds, setHiddenChartBandIds] = useState<string[]>([]);

  // Filter & Sort state
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState<AntennaDomainId | 'all'>('all');
  const [appFilter, setAppFilter] = useState<AntennaApplicationId | 'all'>('all');
  const [bandFilter, setBandFilter] = useState<BandProfileId | 'all'>('all');
  const [formFilter, setFormFilter] = useState<AntennaFormFactorId | 'all'>('all');
  const [polFilter, setPolFilter] = useState<string>('all');
  const [connFilter, setConnFilter] = useState<string>('all');
  const [healthFilter, setHealthFilter] = useState<'all' | 'in_spec' | 'issues'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Edit draft state
  const [name, setName] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [connector, setConnector] = useState<ConnectorOption>('');
  const [polarization, setPolarization] = useState<PolarizationOption>('');
  const [lengthInput, setLengthInput] = useState('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(ANTENNA_COLORS[0]);
  const [taxonomy, setTaxonomy] = useState<AntennaTaxonomy>({
    domain: 'rc',
    application: 'fpv_video',
    bandProfiles: ['fpv_58'],
    formFactor: 'omni_cp',
  });
  const [specDraft, setSpecDraft] = useState<AntennaSpec | undefined>(undefined);
  const [savedFlash, setSavedFlash] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Sync external initialSelectedId
  useEffect(() => {
    if (initialSelectedId && antennas.some((a) => a.id === initialSelectedId)) {
      setActiveId(initialSelectedId);
    } else if (!activeId && antennas.length > 0) {
      setActiveId(antennas[0].id);
    }
  }, [initialSelectedId, antennas]);

  // Precompute inferred taxonomy + effective spec + health for all antennas
  const enriched = useMemo(() => {
    return antennas.map((a) => {
      const tax = inferAntennaTaxonomy(a);
      const resolved = resolveEffectiveSpec(a);
      const profileBands = buildBandsFromProfiles(tax.bandProfiles);
      const primaryBand = profileBands[0] ?? bands.find((b) => b.enabled) ?? null;
      const health = evaluateUnitHealth(a.points, resolved.spec, primaryBand);
      return { antenna: a, taxonomy: tax, resolved, profileBands, health };
    });
  }, [antennas, bands]);

  // Domain counts
  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = { all: enriched.length };
    for (const item of enriched) {
      counts[item.taxonomy.domain] = (counts[item.taxonomy.domain] ?? 0) + 1;
    }
    return counts;
  }, [enriched]);

  // Reset sub-filters when domain changes
  const handleSelectDomain = (d: AntennaDomainId | 'all') => {
    setDomainFilter(d);
    setAppFilter('all');
    setBandFilter('all');
    setFormFilter('all');
  };

  // Filtered + sorted list
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter(({ antenna: a, taxonomy: tax, health }) => {
      if (domainFilter !== 'all' && tax.domain !== domainFilter) return false;
      if (appFilter !== 'all' && tax.application !== appFilter) return false;
      if (bandFilter !== 'all' && !tax.bandProfiles.includes(bandFilter)) return false;
      if (formFilter !== 'all' && tax.formFactor !== formFilter) return false;
      if (polFilter !== 'all' && (a.polarization || '') !== polFilter) return false;
      if (connFilter !== 'all' && (a.connector || '') !== connFilter) return false;
      if (healthFilter === 'in_spec' && health.status !== 'in_spec') return false;
      if (
        healthFilter === 'issues' &&
        health.status !== 'out_of_spec' &&
        health.status !== 'shifted' &&
        health.status !== 'marginal'
      ) {
        return false;
      }
      if (!q) return true;
      return `${a.name} #${a.unitNumber} ${a.connector || ''} ${a.polarization || ''} ${
        a.lengthMm ? `${a.lengthMm}mm` : ''
      } ${a.notes} ${tax.domain} ${tax.application} ${tax.bandProfiles.join(' ')} ${tax.formFactor}`
        .toLowerCase()
        .includes(q);
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return formatAntennaLabel(a.antenna).localeCompare(formatAntennaLabel(b.antenna));
      if (sortBy === 'swr') return a.antenna.minSwr - b.antenna.minSwr;
      if (sortBy === 'gain') {
        const ga = a.resolved.spec?.gain.value ?? -99;
        const gb = b.resolved.spec?.gain.value ?? -99;
        return gb - ga;
      }
      return b.antenna.createdAt.localeCompare(a.antenna.createdAt);
    });

    return list;
  }, [
    enriched,
    search,
    domainFilter,
    appFilter,
    bandFilter,
    formFilter,
    polFilter,
    connFilter,
    healthFilter,
    sortBy,
  ]);

  const activeEntry = useMemo(
    () => enriched.find((e) => e.antenna.id === activeId) ?? filtered[0] ?? null,
    [enriched, activeId, filtered]
  );

  // Sync draft state when active antenna changes
  useEffect(() => {
    if (!activeEntry) return;
    const a = activeEntry.antenna;
    setName(a.name);
    setUnitNumber(a.unitNumber);
    setConnector(a.connector ?? '');
    setPolarization(a.polarization ?? '');
    setLengthInput(a.lengthMm ? String(a.lengthMm) : '');
    setNotes(a.notes);
    setColor(a.color);
    setTaxonomy(activeEntry.taxonomy);
    setSpecDraft(a.spec);
    setSavedFlash(false);
    setHiddenChartBandIds([]);
  }, [activeEntry?.antenna.id]);

  // Helper: fraction of a band's span covered by the antenna's measured sweep [startHz, stopHz]
  const bandCoverage = (b: MarkerBand, startHz: number, stopHz: number): number => {
    const span = Math.max(1, b.stopHz - b.startHz);
    const ov = Math.max(0, Math.min(b.stopHz, stopHz) - Math.max(b.startHz, startHz));
    return ov / span;
  };

  // Target bands displayed for the selected antenna:
  // - 'auto': uses global "My Bands by Type" settings for this antenna's type
  // - 'toolbar': uses the bands currently enabled in the top toolbar
  const activeTargetBands = useMemo(() => {
    if (!activeEntry) return [];
    const a = activeEntry.antenna;

    if (bandSource === 'toolbar') {
      return bands.filter((b) => b.enabled);
    }

    const appKey = activeEntry.taxonomy.application;
    const hasCustomPrefs = Boolean(appBandPrefs[appKey]?.length);
    const configuredIds = resolveConfiguredCatalogIdsForApp(appKey, appBandPrefs);
    let candidates = buildBandsFromCatalogIds(configuredIds);

    // If user hasn't customized this type yet, also include extra FPV lowband / 5.1G when swept
    if (!hasCustomPrefs && appKey === 'fpv_video') {
      const extras = buildBandsFromCatalogIds(['fpv_lowband', 'o4_51g']).filter(
        (b) => bandCoverage(b, a.startHz, a.stopHz) >= 0.8
      );
      const seen = new Set(candidates.map((b) => b.sourceId));
      for (const b of extras) {
        if (!seen.has(b.sourceId)) candidates.push(b);
      }
    }

    if (hasCustomPrefs) {
      return candidates;
    }

    const wellCovered = candidates.filter((b) => bandCoverage(b, a.startHz, a.stopHz) >= 0.8);
    if (wellCovered.length) return wellCovered;
    if (activeEntry.profileBands.length) return activeEntry.profileBands;
    return bands.filter((b) => b.enabled && b.stopHz >= a.startHz && b.startHz <= a.stopHz);
  }, [activeEntry, bands, bandSource, appBandPrefs]);

  const lowbandOutsideSweep = useMemo(() => {
    if (!activeEntry || bandSource !== 'auto') return false;
    if (activeEntry.taxonomy.application !== 'fpv_video') return false;
    if (appBandPrefs.fpv_video?.length) return false;
    return activeEntry.antenna.stopHz >= 5_800_000_000 && activeEntry.antenna.startHz > 5_400_000_000;
  }, [activeEntry, bandSource, appBandPrefs]);

  const activeBandStats = useMemo(() => {
    if (!activeEntry || !activeTargetBands.length) return [];
    return computeBandStats(activeTargetBands, activeEntry.antenna.points);
  }, [activeEntry, activeTargetBands]);

  const activePrimaryEval = useMemo(() => {
    if (!activeEntry || !activeTargetBands.length) return null;
    return evaluateAntennaInBand(activeEntry.antenna, activeTargetBands[0]);
  }, [activeEntry, activeTargetBands]);

  const siblingUnits = useMemo(() => {
    if (!activeEntry) return [];
    const key = activeEntry.antenna.name.trim().toLowerCase();
    return enriched.filter((e) => e.antenna.name.trim().toLowerCase() === key);
  }, [enriched, activeEntry]);

  const smoothedActivePoints = useMemo(() => {
    if (!activeEntry) return [];
    return smoothSweepPoints(activeEntry.antenna.points, smoothWindow);
  }, [activeEntry, smoothWindow]);

  const chartOverlayBands = useMemo(
    () => activeTargetBands.filter((b) => !hiddenChartBandIds.includes(b.id)),
    [activeTargetBands, hiddenChartBandIds]
  );

  const toggleLibraryChart = (id: LibraryChartId) => {
    setVisibleCharts((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return LIBRARY_CHARTS.map((c) => c.id).filter((cid) => cid === id || prev.includes(cid));
    });
  };

  const toggleChartBand = (bandId: string) => {
    setHiddenChartBandIds((prev) =>
      prev.includes(bandId) ? prev.filter((x) => x !== bandId) : [...prev, bandId]
    );
  };

  const soloChartBand = (bandId: string) => {
    const others = activeTargetBands.filter((b) => b.id !== bandId).map((b) => b.id);
    const alreadySolo =
      others.length > 0 &&
      others.every((id) => hiddenChartBandIds.includes(id)) &&
      !hiddenChartBandIds.includes(bandId);
    setHiddenChartBandIds(alreadySolo ? [] : others);
  };

  const parsedLengthMm = (() => {
    const n = parseFloat(lengthInput.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  })();

  const isEditDirty =
    activeEntry != null &&
    (name.trim() !== activeEntry.antenna.name ||
      unitNumber.trim().replace(/^#/, '') !== activeEntry.antenna.unitNumber ||
      connector !== (activeEntry.antenna.connector ?? '') ||
      polarization !== (activeEntry.antenna.polarization ?? '') ||
      parsedLengthMm !== (activeEntry.antenna.lengthMm ?? null) ||
      notes.trim() !== activeEntry.antenna.notes ||
      color !== activeEntry.antenna.color ||
      JSON.stringify(taxonomy) !== JSON.stringify(activeEntry.antenna.taxonomy ?? null) ||
      JSON.stringify(specDraft ?? null) !== JSON.stringify(activeEntry.antenna.spec ?? null));

  const isSpecDirty =
    activeEntry != null &&
    JSON.stringify(specDraft ?? null) !== JSON.stringify(activeEntry.antenna.spec ?? null);

  const handleSaveFull = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeEntry || !name.trim()) return;
    const updated: SavedAntenna = {
      ...activeEntry.antenna,
      name: name.trim(),
      unitNumber: unitNumber.trim().replace(/^#/, ''),
      connector,
      polarization,
      lengthMm: parsedLengthMm,
      notes: notes.trim(),
      color,
      taxonomy,
      spec: specDraft,
      variantMigrated: true,
    };
    await onUpdate(updated);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleSaveSpecOnly = async (nextSpec?: AntennaSpec | undefined) => {
    if (!activeEntry) return;
    const finalSpec = nextSpec !== undefined ? nextSpec : specDraft;
    setSpecDraft(finalSpec);
    await onUpdate({ ...activeEntry.antenna, spec: finalSpec });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1600);
  };

  const handleUpdatePatternImage = async (dataUrl: string | null) => {
    if (!activeEntry) return;
    const base = specDraft
      ? cloneSpec(specDraft)
      : activeEntry.resolved.spec
        ? cloneSpec(activeEntry.resolved.spec)
        : createEmptyAntennaSpec(
            getFormFactorDef(activeEntry.taxonomy.formFactor)?.defaultRadiationType ?? 'omni'
          );
    base.pattern.imageDataUrl = dataUrl;
    await handleSaveSpecOnly(base);
  };

  const handleExportBackup = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadTextFile(buildLibraryBackupJson(antennas), `webvna-antennas-backup-${date}.json`);
    setStatusMsg(`Exported ${antennas.length} antenna(s) to JSON backup.`);
  };

  const handleCopyAiSummary = async () => {
    const summary = buildAiLibrarySummary(
      filtered.map((f) => f.antenna),
      bands
    );
    const json = JSON.stringify(summary, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setStatusMsg(
        `Copied compact AI summary (${(json.length / 1024).toFixed(1)} KB, ${filtered.length} antennas).`
      );
    } catch {
      downloadTextFile(json, `webvna-ai-summary-${new Date().toISOString().slice(0, 10)}.json`);
      setStatusMsg('Downloaded compact AI summary JSON.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const res = await importLibraryBackupJson(text);
      await onRefresh();
      setStatusMsg(
        `Imported ${res.imported} antenna(s)${res.skipped ? `, skipped ${res.skipped}` : ''}.`
      );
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
    if (!activeEntry) return;
    const idx = filtered.findIndex((f) => f.antenna.id === activeEntry.antenna.id);
    await onDelete(activeEntry.antenna.id);
    const next = filtered[idx + 1] ?? filtered[idx - 1] ?? null;
    setActiveId(next ? next.antenna.id : null);
  };

  const hasActiveFilters =
    domainFilter !== 'all' ||
    appFilter !== 'all' ||
    bandFilter !== 'all' ||
    formFilter !== 'all' ||
    polFilter !== 'all' ||
    connFilter !== 'all' ||
    healthFilter !== 'all' ||
    search.trim() !== '';

  const clearAllFilters = () => {
    setSearch('');
    setDomainFilter('all');
    setAppFilter('all');
    setBandFilter('all');
    setFormFilter('all');
    setPolFilter('all');
    setConnFilter('all');
    setHealthFilter('all');
  };

  const filterApps = domainFilter !== 'all' ? getApplicationsForDomain(domainFilter) : [];
  const filterProfiles =
    domainFilter !== 'all'
      ? getBandProfilesFor(domainFilter, appFilter !== 'all' ? appFilter : undefined)
      : [];
  const filterForms = domainFilter !== 'all' ? getFormFactorsForDomain(domainFilter) : [];
  const filterConnectors = getConnectorsForApplication(appFilter !== 'all' ? appFilter : undefined);

  const uniqueModelNames = useMemo(
    () => Array.from(new Set(antennas.map((a) => a.name.trim()).filter(Boolean))),
    [antennas]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
      {/* LEFT PANEL: Search + Multi-Axis Taxonomy Filters + Antenna List */}
      <aside className="w-full lg:w-[340px] xl:w-[375px] shrink-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden max-h-[42vh] lg:max-h-none">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Library ({filtered.length}/{antennas.length})
            </h2>
            <div className="flex items-center gap-1">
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
              <button
                type="button"
                onClick={() => void handleCopyAiSummary()}
                disabled={!filtered.length}
                title="Copy compact AI JSON summary of filtered antennas"
                className="p-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 disabled:opacity-40 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={!antennas.length}
                title="Export full JSON backup"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                title="Import JSON backup"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 text-sky-400 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onSaveLive}
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-[11px] text-sky-300 flex items-center justify-between gap-2">
              <span className="truncate">{statusMsg}</span>
              <button onClick={() => setStatusMsg(null)} className="font-bold cursor-pointer">
                ×
              </button>
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search model, #unit, band, note..."
              className="w-full text-xs pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          {/* Domain Filter Pills */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => handleSelectDomain('all')}
              className={`px-2 py-0.5 rounded-md text-[11px] border cursor-pointer ${
                domainFilter === 'all'
                  ? 'bg-sky-600 text-white border-transparent font-semibold'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500'
              }`}
            >
              All ({domainCounts.all ?? 0})
            </button>
            {ANTENNA_DOMAINS.map((d) => {
              const cnt = domainCounts[d.id] ?? 0;
              const active = domainFilter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleSelectDomain(d.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] border cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-transparent font-semibold'
                      : cnt > 0
                        ? 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400 opacity-50'
                  }`}
                >
                  {d.shortLabel}
                  {cnt > 0 ? ` (${cnt})` : ''}
                </button>
              );
            })}
          </div>

          {/* Filter Toggle + Sort */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setShowMoreFilters((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
                showMoreFilters ||
                appFilter !== 'all' ||
                bandFilter !== 'all' ||
                formFilter !== 'all' ||
                polFilter !== 'all' ||
                connFilter !== 'all' ||
                healthFilter !== 'all'
                  ? 'border-sky-500/50 bg-sky-500/10 text-sky-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              <Filter className="w-3 h-3" />
              Filters
            </button>

            <div className="flex items-center gap-1.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
              >
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: Name</option>
                <option value="swr">Sort: Best SWR</option>
                <option value="gain">Sort: Gain</option>
              </select>
            </div>
          </div>

          {/* Contextual Sub-filters */}
          {showMoreFilters && (
            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
              {filterApps.length > 0 && (
                <select
                  value={appFilter}
                  onChange={(e) => {
                    setAppFilter(e.target.value as AntennaApplicationId | 'all');
                    setBandFilter('all');
                  }}
                  className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All applications</option>
                  {filterApps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortLabel}
                    </option>
                  ))}
                </select>
              )}

              {filterProfiles.length > 0 && (
                <select
                  value={bandFilter}
                  onChange={(e) => setBandFilter(e.target.value as BandProfileId | 'all')}
                  className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All bands</option>
                  {filterProfiles.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.shortLabel}
                    </option>
                  ))}
                </select>
              )}

              {filterForms.length > 0 && (
                <select
                  value={formFilter}
                  onChange={(e) => setFormFilter(e.target.value as AntennaFormFactorId | 'all')}
                  className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All constructions</option>
                  {filterForms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.shortLabel}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={polFilter}
                onChange={(e) => setPolFilter(e.target.value)}
                className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All polarizations</option>
                {POLARIZATION_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                value={connFilter}
                onChange={(e) => setConnFilter(e.target.value)}
                className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All connectors</option>
                {filterConnectors.primary.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                {filterConnectors.secondary.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value as 'all' | 'in_spec' | 'issues')}
                className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All health states</option>
                <option value="in_spec">In Spec only</option>
                <option value="issues">Issues / Out of Spec</option>
              </select>
            </div>
          )}
        </div>

        {/* Antenna List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {filtered.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-8 px-3">
              {antennas.length === 0
                ? 'No saved antennas yet. Measure an antenna and click "Save" to start your library.'
                : 'No antennas match your current filters.'}
            </div>
          ) : (
            filtered.map(({ antenna: a, taxonomy: tax, resolved, health }) => {
              const selected = activeEntry?.antenna.id === a.id;
              const dom = getDomainDef(tax.domain);
              const app = getApplicationDef(tax.application);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setActiveId(a.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-500/12'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: qualityDotColor(health.status, a.minSwr) }}
                        title={health.detail}
                      />
                      <span className="text-xs font-semibold truncate">{a.name}</span>
                      {a.unitNumber && (
                        <span className="text-[10px] font-mono px-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold shrink-0">
                          #{a.unitNumber}
                        </span>
                      )}
                    </div>
                    <span className={`text-[11px] font-mono font-bold shrink-0 ${swrColor(a.minSwr)}`}>
                      {a.minSwr.toFixed(2)}
                    </span>
                  </div>

                  <div className="mt-1 pl-4 flex flex-wrap items-center gap-1 text-[10px]">
                    <span
                      className="px-1.5 py-0.2 rounded font-semibold border"
                      style={{
                        borderColor: dom.color + '55',
                        color: dom.color,
                        backgroundColor: dom.color + '15',
                      }}
                    >
                      {dom.shortLabel} · {app.shortLabel}
                    </span>
                    {formatAntennaVariant(a) && (
                      <span className="font-mono text-slate-400">{formatAntennaVariant(a)}</span>
                    )}
                    {resolved.spec?.gain.value != null && (
                      <span className="font-mono text-sky-400 ml-auto">
                        {resolved.spec.gain.value} {resolved.spec.gain.unit}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 pl-4 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                    <span>
                      {formatFreqShort(a.startHz)}–{formatFreqShort(a.stopHz)}
                    </span>
                    {health.status !== 'no_spec' && (
                      <span
                        className={`px-1.5 py-0 rounded-full border font-sans text-[9px] font-semibold ${healthBadgeClass(health.status)}`}
                      >
                        {health.label}
                      </span>
                    )}
                    {a.community && (
                      <span
                        title={`Published to Community DB (${a.community.status})`}
                        className="px-1.5 py-0 rounded-full border border-purple-500/40 bg-purple-500/15 text-purple-300 font-sans text-[9px] font-semibold"
                      >
                        DB
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT PANEL: Full Tabbed Antenna Detail Page */}
      <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
        {!activeEntry ? (
          <div className="flex-1 flex flex-col items-center justify-center text-sm text-slate-500 p-8 text-center">
            <Radio className="w-8 h-8 text-slate-600 mb-2" />
            <p className="font-medium">Select an antenna from the library</p>
            <p className="text-xs mt-1">
              View measured charts, realized gain, radiation patterns, recommendations, and unit specs.
            </p>
          </div>
        ) : (
          <>
            {/* Antenna Detail Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: qualityDotColor(
                          activeEntry.health.status,
                          activeEntry.antenna.minSwr
                        ),
                      }}
                      title={activeEntry.health.detail}
                    />
                    <h1 className="text-base font-bold truncate">
                      {formatAntennaLabel(activeEntry.antenna)}
                    </h1>
                    <span
                      title={activeEntry.health.detail}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${healthBadgeClass(activeEntry.health.status)}`}
                    >
                      {activeEntry.health.label}
                    </span>
                  </div>

                  {/* Taxonomy & Variant Chips */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/30 font-semibold">
                      {getDomainDef(activeEntry.taxonomy.domain).label} ·{' '}
                      {getApplicationDef(activeEntry.taxonomy.application).label}
                    </span>
                    {getFormFactorDef(activeEntry.taxonomy.formFactor) && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {getFormFactorDef(activeEntry.taxonomy.formFactor)!.shortLabel}
                      </span>
                    )}
                    {activeEntry.taxonomy.bandProfiles.map((pid) => {
                      const def = getBandProfileDef(pid);
                      return def ? (
                        <span
                          key={pid}
                          className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono text-[10px]"
                        >
                          {def.shortLabel}
                        </span>
                      ) : null;
                    })}
                    <span className="text-slate-500 font-mono text-[11px]">
                      Sweep: {formatFreqShort(activeEntry.antenna.startHz)}–
                      {formatFreqShort(activeEntry.antenna.stopHz)} ({activeEntry.antenna.points.length} pts)
                    </span>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onLoadIntoAnalyzer(activeEntry.antenna)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-sky-400" />
                    Analyzer
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCompareAntennas(
                        siblingUnits.length > 1
                          ? siblingUnits.map((s) => s.antenna.id)
                          : [activeEntry.antenna.id],
                        activeTargetBands
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <GitCompareArrows className="w-3.5 h-3.5 text-amber-400" />
                    Compare{siblingUnits.length > 1 ? ` (${siblingUnits.length})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportS1P(activeEntry.antenna)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-emerald-500 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    .s1p
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareAntenna(activeEntry.antenna)}
                    className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer ${
                      activeEntry.antenna.community
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-purple-500/40 bg-purple-500/15 text-purple-300 hover:bg-purple-500/25'
                    }`}
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    {activeEntry.antenna.community ? 'Manage DB' : 'Share DB'}
                  </button>
                  <AiHelpTrigger
                    size="sm"
                    buttonLabel="Ask AI"
                    title={`Ask AI about ${activeEntry.antenna.name}`}
                    summary="Compare this unit against healthy community medians & QC defect rates, or research missing RF specs — just copy & paste."
                    prompts={[
                      {
                        id: 'qc-check',
                        label: 'Is My Unit Healthy or Defective?',
                        prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and look up "${activeEntry.antenna.name}" (${[activeEntry.antenna.polarization, activeEntry.antenna.connector, activeEntry.antenna.lengthMm ? `${activeEntry.antenna.lengthMm}mm` : null].filter(Boolean).join(' · ') || 'standard variant'}${activeEntry.antenna.community?.antennaSlug ? `, slug: ${activeEntry.antenna.community.antennaSlug}` : ''}).

Here is my measured VNA unit:
- Min SWR: ${activeEntry.antenna.minSwr.toFixed(2)} @ ${(activeEntry.antenna.minSwrFreq / 1e6).toFixed(1)} MHz
- Sweep: ${formatFreqShort(activeEntry.antenna.startHz)} – ${formatFreqShort(activeEntry.antenna.stopHz)}${activeBandStats.length ? `\n- Band match:\n${activeBandStats.map((bs) => `  • ${bs.band.name}: avg ${bs.avgSwr.toFixed(2)}, max ${bs.maxSwr.toFixed(2)} (${bs.grade})`).join('\n')}` : ''}

How does my unit compare to healthy community samples and the manufacturer spec? Are there any QC defect warnings for this model, and is it good to fly/transmit on?`,
                      },
                      {
                        id: 'spec-lookup',
                        label: 'Fill In Missing RF Specs',
                        prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and generate verified WebVNA AntennaSpec JSON for "${activeEntry.antenna.name}" (${[activeEntry.antenna.polarization, activeEntry.antenna.connector, activeEntry.antenna.lengthMm ? `${activeEntry.antenna.lengthMm}mm` : null].filter(Boolean).join(' · ') || 'standard'}, my measured min SWR ${activeEntry.antenna.minSwr.toFixed(2)} @ ${(activeEntry.antenna.minSwrFreq / 1e6).toFixed(1)} MHz) so I can paste it straight into WebVNA's "Paste AI JSON" button.`,
                      },
                    ]}
                  />
                </div>
              </div>

              {/* 4 Detail Tabs + Transparent Band Source Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'overview' as DetailTab, label: 'Overview & Recommendations', icon: Trophy },
                      { id: 'charts' as DetailTab, label: 'Measured Charts', icon: Activity },
                      { id: 'specs' as DetailTab, label: 'Specs & Radiation Pattern', icon: Compass },
                      { id: 'edit' as DetailTab, label: `Edit & Units (${siblingUnits.length})`, icon: Pencil },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDetailTab(id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        detailTab === id
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  ))}
                </div>

                {/* Clean Global Band Source Selector: Auto (My Bands by Type) | Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-amber-400" />
                    Bands:
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setBandSource('auto')}
                      title="Use your global 'Antenna Type Bands' defaults for this antenna type"
                      className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                        bandSource === 'auto'
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      onClick={() => setBandSource('toolbar')}
                      title="Use the bands currently active in the top toolbar"
                      className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                        bandSource === 'toolbar'
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      Toolbar ({bands.filter((b) => b.enabled).length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      bandSource === 'auto' ? onOpenTaxonomyBands?.() : onOpenBandsModal?.()
                    }
                    title={
                      bandSource === 'auto'
                        ? 'Configure Antenna Type Bands & VNA sweep range'
                        : 'Edit active toolbar bands'
                    }
                    className="px-2 py-0.5 rounded-md border border-slate-300 dark:border-slate-700 hover:border-sky-500 text-slate-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3 h-3" />
                    Edit
                  </button>
                </div>
              </div>
            </div>

            {/* Tab Content Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {/* ============ TAB 1: OVERVIEW & RECOMMENDATIONS ============ */}
              {detailTab === 'overview' && (
                <>
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        Global Best SWR
                      </div>
                      <div className={`text-lg font-bold font-mono mt-0.5 ${swrColor(activeEntry.antenna.minSwr)}`}>
                        {activeEntry.antenna.minSwr.toFixed(2)}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        @ {formatFreqShort(activeEntry.antenna.minSwrFreq)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        {activeTargetBands[0]?.name ? `Avg SWR (${activeTargetBands[0].name.split(' ')[0]})` : 'Band Avg SWR'}
                      </div>
                      <div
                        className={`text-lg font-bold font-mono mt-0.5 ${
                          activePrimaryEval?.inBand ? swrColor(activePrimaryEval.avgSwr) : 'text-slate-500'
                        }`}
                      >
                        {activePrimaryEval?.inBand ? activePrimaryEval.avgSwr.toFixed(2) : '—'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {activePrimaryEval?.inBand
                          ? `Max ${activePrimaryEval.maxSwr.toFixed(2)} · ML ${activePrimaryEval.avgMismatchLossDb.toFixed(2)} dB`
                          : 'Out of sweep'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        Realized Gain
                      </div>
                      <div className="text-lg font-bold font-mono text-sky-400 mt-0.5">
                        {activePrimaryEval?.realizedGainAvgDb != null
                          ? `${activePrimaryEval.realizedGainAvgDb.toFixed(2)} ${activePrimaryEval.gainUnit}`
                          : activeEntry.resolved.spec?.gain.value != null
                            ? `${activeEntry.resolved.spec.gain.value} ${activeEntry.resolved.spec.gain.unit}`
                            : 'No spec'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {activeEntry.resolved.origin === 'custom'
                          ? `Custom · ${formatSourceTierLabel(activeEntry.resolved.spec!.provenance.sourceTier)}`
                          : activeEntry.resolved.origin === 'preset'
                            ? `Preset (${activeEntry.resolved.presetLabel})`
                            : 'Add in Specs tab'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        {activeEntry.taxonomy.application === 'fpv_video' ? 'Axial Ratio / Beam' : 'Unit Health'}
                      </div>
                      {activeEntry.taxonomy.application === 'fpv_video' ? (
                        <>
                          <div className="text-lg font-bold font-mono text-slate-200 mt-0.5">
                            {activeEntry.resolved.spec?.circularity.axialRatioDb != null
                              ? `${activeEntry.resolved.spec.circularity.axialRatioDb.toFixed(2)} dB`
                              : '—'}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {activeEntry.resolved.spec?.pattern.beamwidthH_deg != null
                              ? `Beamwidth ${activeEntry.resolved.spec.pattern.beamwidthH_deg}° (-3 dB)`
                              : activeEntry.resolved.spec?.circularity.axialRatioRaw ?? 'Circular purity'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-base font-bold mt-0.5">{activeEntry.health.label}</div>
                          <div className="text-[11px] text-slate-500 line-clamp-2">
                            {activeEntry.health.detail}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Domain-Aware Recommendations */}
                  {activeEntry.taxonomy.application === 'fpv_video' && activePrimaryEval?.inBand ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-sky-400">
                            VTX Role (Drone Transmitter)
                          </span>
                          <span className="font-mono text-sm font-bold">
                            {activePrimaryEval.vtxScore}/100
                          </span>
                        </div>
                        <div
                          className={`text-sm font-semibold ${
                            activePrimaryEval.vtxSafe ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {activePrimaryEval.vtxVerdict}
                        </div>
                        {activePrimaryEval.vtxWarnings.map((w, i) => (
                          <div key={i} className="text-xs text-amber-400 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-400">
                            VRX Role (Goggles Receiver · {activePrimaryEval.vrxSlot})
                          </span>
                          <span className="font-mono text-sm font-bold">
                            {activePrimaryEval.vrxScore}/100
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-slate-200">
                          {activePrimaryEval.vrxVerdict}
                        </div>
                        {activePrimaryEval.vrxNotes.map((n, i) => (
                          <div key={i} className="text-xs text-slate-400">
                            • {n}
                          </div>
                        ))}
                        {activeEntry.resolved.spec?.provenance.notes && (
                          <div className="text-[11px] text-slate-500 pt-1">
                            {activeEntry.resolved.spec.provenance.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-2 text-xs">
                      <div className="font-bold text-emerald-400">
                        {getDomainDef(activeEntry.taxonomy.domain).label} ·{' '}
                        {getApplicationDef(activeEntry.taxonomy.application).label} Assessment
                      </div>
                      <div className="text-slate-400">{activeEntry.health.detail}</div>
                      {(activeEntry.taxonomy.application === 'ham_ht' ||
                        activeEntry.taxonomy.application === 'free_ht') && (
                        <div className="text-[11px] text-amber-400/90 flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>
                            Handheld (HT) whip antennas depend strongly on the radio chassis &amp; hand as a counterpoise. Free-space VNA measurements without a counterpoise/tiger-tail often read higher SWR on 2m than in-hand operation.
                          </span>
                        </div>
                      )}
                      {activeEntry.resolved.spec?.provenance.notes && (
                        <div className="text-[11px] text-slate-500">
                          Spec note: {activeEntry.resolved.spec.provenance.notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Per-Band Stats & Channel Breakdown */}
                  {lowbandOutsideSweep && (
                    <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                      <span>
                        <b>Auto bands:</b> Showing all FPV 5.8G bands fully covered by this sweep (
                        {formatFreqShort(activeEntry.antenna.startHz)}–{formatFreqShort(activeEntry.antenna.stopHz)}
                        ). <b>5.4G Lowband (5.35–5.635 GHz)</b> is outside this sweep — use the{' '}
                        <em>FPV 5.8G + Lowband</em> sweep preset next time to include it.
                      </span>
                    </div>
                  )}
                  {activeBandStats.length > 0 && (
                    <div className="space-y-3">
                      {activeBandStats.map((st) => {
                        const suitColor = gradeAccentColor(st.grade);
                        return (
                        <div
                          key={st.band.id}
                          style={{ borderColor: suitColor + '44' }}
                          className="rounded-xl border bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: suitColor }}
                                title={`Suitability: ${st.grade}`}
                              />
                              <span className="text-xs font-bold">{st.band.name}</span>
                              <span className="text-[11px] font-mono text-slate-500">
                                ({formatFreqShort(st.band.startHz)} – {formatFreqShort(st.band.stopHz)})
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-mono">
                              {st.pointsCount > 0 && (
                                <>
                                  <span>
                                    Avg <b className={swrColor(st.avgSwr)}>{st.avgSwr.toFixed(2)}</b>
                                  </span>
                                  <span>
                                    Max <b className={swrColor(st.maxSwr)}>{st.maxSwr.toFixed(2)}</b>
                                  </span>
                                  <span className="text-slate-400">
                                    ≤1.5: {st.pctUnder15.toFixed(0)}%
                                  </span>
                                </>
                              )}
                              <span
                                className={`text-[10px] font-sans font-bold px-2 py-0.5 rounded-full border ${gradeBadgeClass(st.grade)}`}
                              >
                                {st.grade}
                              </span>
                            </div>
                          </div>

                          {st.channels.some((c) => c.inRange) && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 font-mono text-[11px]">
                              {st.channels
                                .filter((c) => c.inRange)
                                .map((c) => (
                                  <div
                                    key={c.label + c.targetFreqHz}
                                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 text-center"
                                  >
                                    <div className="text-[10px] text-slate-500 font-bold">
                                      {c.label}
                                    </div>
                                    <div className={`font-bold ${swrColor(c.swr)}`}>
                                      {c.swr.toFixed(2)}
                                    </div>
                                    <div className="text-[9px] text-slate-500">
                                      {c.rlDb.toFixed(1)} dB
                                    </div>
                                    <div className="text-[9px] text-slate-600">
                                      {formatChannelMhz(c.targetFreqHz).replace(' MHz', '')}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  )}

                  {activeEntry.antenna.notes && (
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                      <span className="font-semibold text-slate-300">Bench Notes: </span>
                      {activeEntry.antenna.notes}
                    </div>
                  )}
                </>
              )}

              {/* ============ TAB 2: MEASURED CHARTS ============ */}
              {detailTab === 'charts' && (
                <div className="space-y-3">
                  {/* Chart Controls Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5 text-[11px]">
                        <span className="px-1.5 text-slate-500 font-semibold">Charts:</span>
                        {LIBRARY_CHARTS.map((c) => {
                          const on = visibleCharts.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => toggleLibraryChart(c.id)}
                              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                on
                                  ? 'bg-sky-600 text-white font-semibold'
                                  : 'text-slate-500 hover:text-slate-200'
                              }`}
                            >
                              {c.label}
                            </button>
                          );
                        })}
                      </div>

                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showChartChannels}
                          onChange={(e) => setShowChartChannels(e.target.checked)}
                          className="accent-sky-500"
                        />
                        Channel labels
                      </label>
                    </div>

                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5 text-[11px]">
                      <span className="px-1.5 text-slate-500 font-semibold">Smooth:</span>
                      {SMOOTH_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onSmoothChange(opt.value)}
                          className={`px-2 py-0.5 rounded-md cursor-pointer ${
                            smoothWindow === opt.value
                              ? 'bg-sky-600 text-white font-semibold'
                              : 'text-slate-500 hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Adaptive Band & Marker Legend (side card beside Smith when 3 charts; horizontal bar when 1, 2, or 4 charts) */}
                  {(() => {
                    const useSideLegend =
                      visibleCharts.length === 3 &&
                      visibleCharts.includes('smith') &&
                      activeBandStats.length > 0;

                    const bandLegendCard = activeBandStats.length > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 flex flex-col justify-between h-full">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Band &amp; Marker Legend
                            </span>
                            {hiddenChartBandIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setHiddenChartBandIds([])}
                                className="text-[11px] text-sky-400 hover:underline cursor-pointer"
                              >
                                Show all ({activeTargetBands.length})
                              </button>
                            )}
                          </div>

                          <div className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                            {activeBandStats.map((st) => {
                              const visible = !hiddenChartBandIds.includes(st.band.id);
                              const chNames = st.band.channels.filter((c) => c.enabled).map((c) => c.label);
                              const chSummary =
                                chNames.length > 2
                                  ? `${chNames[0]}–${chNames[chNames.length - 1]}`
                                  : chNames.join(', ');
                              return (
                                <div
                                  key={st.band.id}
                                  className={`py-1.5 flex items-center justify-between gap-2 ${
                                    visible ? '' : 'opacity-40'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleChartBand(st.band.id)}
                                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                                    title="Click to toggle this band on charts"
                                  >
                                    <span
                                      className="w-3 h-3 rounded-sm shrink-0 border border-white/20"
                                      style={{ backgroundColor: st.band.color }}
                                    />
                                    <div className="min-w-0">
                                      <div className="font-semibold truncate text-slate-800 dark:text-slate-200">
                                        {st.band.name}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-500">
                                        {chSummary ? `Markers: ${chSummary}` : formatFreqShort(st.band.startHz)}
                                      </div>
                                    </div>
                                  </button>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {st.pointsCount > 0 && (
                                      <span className={`font-mono text-[11px] font-bold ${swrColor(st.avgSwr)}`}>
                                        {st.avgSwr.toFixed(2)}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => soloChartBand(st.band.id)}
                                      className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 hover:border-sky-500 text-[10px] text-slate-400 hover:text-sky-300 cursor-pointer"
                                      title="Show only this band's markers (click again for all)"
                                    >
                                      Solo
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="pt-2 text-[10px] text-slate-500">
                          Click a band to toggle it on charts, or <b>Solo</b> to inspect one band cleanly.
                        </div>
                      </div>
                    );

                    const renderSingleChart = (cid: LibraryChartId) => {
                      if (cid === 'smith') {
                        return (
                          <SmithChart
                            points={smoothedActivePoints}
                            bands={chartOverlayBands}
                            markers={[]}
                            showBands={false}
                            showChannels={false}
                            dark={dark}
                          />
                        );
                      }
                      return (
                        <FrequencyChart
                          kind={cid}
                          points={smoothedActivePoints}
                          bands={chartOverlayBands}
                          markers={[]}
                          showBands
                          showChannels={showChartChannels}
                          dark={dark}
                        />
                      );
                    };

                    if (useSideLegend) {
                      const topCharts = visibleCharts.filter((c) => c !== 'smith');
                      return (
                        <>
                          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                            {topCharts.map((cid) => (
                              <div key={cid} className="h-[300px]">
                                {renderSingleChart(cid)}
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
                            <div className="xl:col-span-6 h-[320px]">
                              {renderSingleChart('smith')}
                            </div>
                            <div className="xl:col-span-6 min-h-[320px]">{bandLegendCard}</div>
                          </div>
                        </>
                      );
                    }

                    // 1, 2, or 4 charts (or 3 without Smith): compact horizontal legend strip above charts
                    return (
                      <>
                        {activeBandStats.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[11px]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                              Legend:
                            </span>
                            {activeBandStats.map((st) => {
                              const visible = !hiddenChartBandIds.includes(st.band.id);
                              const chNames = st.band.channels.filter((c) => c.enabled).map((c) => c.label);
                              const chSummary =
                                chNames.length > 2
                                  ? `${chNames[0]}–${chNames[chNames.length - 1]}`
                                  : chNames.join(',');
                              return (
                                <button
                                  key={st.band.id}
                                  type="button"
                                  onClick={() => toggleChartBand(st.band.id)}
                                  onDoubleClick={() => soloChartBand(st.band.id)}
                                  title="Click to toggle band on charts · Double-click to Solo"
                                  className={`px-2 py-0.5 rounded-md border inline-flex items-center gap-1.5 cursor-pointer transition-opacity ${
                                    visible
                                      ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                                      : 'border-slate-200 dark:border-slate-800 opacity-40 line-through'
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: st.band.color }}
                                  />
                                  <span className="font-medium">{st.band.name}</span>
                                  {chSummary && (
                                    <span className="font-mono text-[10px] text-slate-400">
                                      ({chSummary})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                            {hiddenChartBandIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setHiddenChartBandIds([])}
                                className="text-sky-400 hover:underline ml-auto cursor-pointer"
                              >
                                Show all
                              </button>
                            )}
                          </div>
                        )}
                        <div
                          className={`grid gap-3 ${
                            visibleCharts.length === 1
                              ? 'grid-cols-1'
                              : 'grid-cols-1 xl:grid-cols-2'
                          }`}
                        >
                          {visibleCharts.map((cid) => (
                            <div
                              key={cid}
                              className={visibleCharts.length === 1 ? 'h-[420px]' : 'h-[300px]'}
                            >
                              {renderSingleChart(cid)}
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* ============ TAB 3: SPECS & RADIATION PATTERN ============ */}
              {detailTab === 'specs' && (
                <div className="space-y-4">
                  <RadiationPatternCard
                    spec={specDraft ?? activeEntry.resolved.spec}
                    polarization={activeEntry.antenna.polarization}
                    editable
                    onUpdateImage={(url) => void handleUpdatePatternImage(url)}
                  />

                  <AntennaSpecEditor
                    antennaName={activeEntry.antenna.name}
                    polarization={activeEntry.antenna.polarization}
                    connector={activeEntry.antenna.connector}
                    lengthMm={activeEntry.antenna.lengthMm}
                    notes={activeEntry.antenna.notes}
                    spec={specDraft}
                    onChange={setSpecDraft}
                  />

                  <div className="flex items-center justify-end gap-2">
                    {savedFlash && (
                      <span className="text-xs text-emerald-400 inline-flex items-center gap-1 font-medium">
                        <Check className="w-3.5 h-3.5" /> Specs Saved
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!isSpecDirty}
                      onClick={() => void handleSaveSpecOnly()}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Specs to Unit
                    </button>
                  </div>
                </div>
              )}

              {/* ============ TAB 4: EDIT & SIBLING UNITS ============ */}
              {detailTab === 'edit' && (
                <div className="space-y-5">
                  <form onSubmit={(e) => void handleSaveFull(e)} className="space-y-4 text-xs">
                    {/* Model Name & Unit # */}
                    <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-8">
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Antenna / Model Name
                        </label>
                        <input
                          list="library-antenna-models"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
                        />
                        <datalist id="library-antenna-models">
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
                            onClick={() => {
                              const others = antennas.filter((a) => a.id !== activeEntry.antenna.id);
                              setUnitNumber(
                                suggestNextUnitNumber(
                                  others,
                                  name,
                                  connector,
                                  polarization,
                                  parsedLengthMm
                                )
                              );
                            }}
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
                            className="w-full px-2.5 py-2 rounded-r-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Antenna Type & Bands */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Antenna Type &amp; Target Bands
                      </div>
                      <TaxonomySelector taxonomy={taxonomy} onChange={setTaxonomy} />
                    </div>

                    {/* Physical Variant Parameters (Contextual Connectors!) */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Physical Variant (Contextual Connectors)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = parseVariantFromText(name, notes);
                            if (parsed.connector) setConnector(parsed.connector);
                            if (parsed.polarization) setPolarization(parsed.polarization);
                            if (parsed.lengthMm != null) setLengthInput(String(parsed.lengthMm));
                          }}
                          className="text-[11px] text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Auto-parse from Notes
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Connector</label>
                          <ContextualConnectorSelect
                            value={connector}
                            onChange={setConnector}
                            application={taxonomy.application}
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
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
                      </div>
                    </div>

                    {/* Notes & Color */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-8">
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Bench Notes
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Mount condition, batch, crash history, counterpoise used..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                          Trace Color
                        </label>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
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
                          disabled={!isEditDirty || !name.trim()}
                          className="px-4 py-2 rounded-lg font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Save Changes
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Sibling Units of Same Model */}
                  {siblingUnits.length > 1 && (
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold">
                          All Saved Units of &ldquo;{activeEntry.antenna.name}&rdquo; ({siblingUnits.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            onCompareAntennas(
                              siblingUnits.map((s) => s.antenna.id),
                              activeTargetBands
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-semibold hover:bg-sky-500 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" />
                          Compare All {siblingUnits.length} Units
                        </button>
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                        {siblingUnits.map((sib) => (
                          <button
                            key={sib.antenna.id}
                            type="button"
                            onClick={() => setActiveId(sib.antenna.id)}
                            className={`w-full py-2 px-2 flex items-center justify-between gap-2 text-left rounded-lg cursor-pointer ${
                              sib.antenna.id === activeEntry.antenna.id
                                ? 'bg-sky-500/10 font-semibold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: qualityDotColor(
                                    sib.health.status,
                                    sib.antenna.minSwr
                                  ),
                                }}
                                title={sib.health.detail}
                              />
                              <span className="truncate">{formatAntennaLabel(sib.antenna)}</span>
                            </div>
                            <div className="flex items-center gap-3 font-mono shrink-0">
                              <span className={swrColor(sib.antenna.minSwr)}>
                                min {sib.antenna.minSwr.toFixed(2)} @ {formatFreqShort(sib.antenna.minSwrFreq)}
                              </span>
                              <span
                                className={`px-1.5 py-0 rounded-full border font-sans text-[10px] ${healthBadgeClass(sib.health.status)}`}
                              >
                                {sib.health.label}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
