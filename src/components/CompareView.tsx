import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  Filter,
  Layers,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  fetchCommunityAntennaDetail,
  fetchCommunityCatalog,
  medianCurveToSweepPoints,
  type CommunityAntenna,
} from '../api/communityDb';
import {
  SMOOTH_OPTIONS,
  cAbs,
  computeBandStats,
  exportTouchstoneS1P,
  findNearestPoint,
  formatChannelMhz,
  formatFreqShort,
  formatImpedance,
  formatReactanceEquiv,
  s11ToImpedance,
  s11ToSwr,
  sToLogMagDb,
  smoothSweepPoints,
  type BandGrade,
  type MarkerBand,
  type StandaloneMarker,
  type SweepPoint,
} from '../rf/math';
import { formatAntennaLabel, formatAntennaVariant, POLARIZATION_OPTIONS, type SavedAntenna } from '../storage/antennaDb';
import { getSpecGainAtFreq, resolveEffectiveSpec } from '../rf/advisor';
import type { AntennaSpec } from '../rf/antennaSpec';
import {
  ANTENNA_DOMAINS,
  buildBandsFromCatalogIds,
  buildBandsFromProfiles,
  getApplicationsForDomain,
  getBandProfilesFor,
  getConnectorsForApplication,
  getDomainDef,
  getFormFactorsForDomain,
  inferAntennaTaxonomy,
  resolveConfiguredCatalogIdsForApp,
  type AntennaApplicationId,
  type AntennaDomainId,
  type AntennaFormFactorId,
  type AppBandPrefs,
  type BandProfileId,
} from '../rf/taxonomy';
import { AntennaAdvisorPanel } from './AntennaAdvisorPanel';
import { AiHelpTrigger } from './AiHelpTrigger';
import { FrequencyChart, type ChartTrace } from './charts/FrequencyChart';
import { SmithChart } from './charts/SmithChart';

interface CompareViewProps {
  savedAntennas: SavedAntenna[];
  livePoints: SweepPoint[];
  liveLabel: string;
  bands: MarkerBand[];
  markers: StandaloneMarker[];
  showBands: boolean;
  showChannels: boolean;
  dark: boolean;
  smoothWindow: number;
  onSmoothChange: (win: number) => void;
  onSaveLive: () => void;
  onShareLive: () => void;
  onShareAntenna: (antenna: SavedAntenna) => void;
  onEditAntenna: (id: string) => void;
  onOpenLibraryEditor: () => void;
  onDeleteAntenna: (id: string) => void;
  onLoadIntoAnalyzer: (antenna: SavedAntenna) => void;
  onOpenBandsModal: () => void;
  appBandPrefs?: AppBandPrefs;
  onApplyBands?: (bands: MarkerBand[]) => void;
  initialSelectedIds?: string[] | null;
  initialCommunitySlug?: string | null;
}

const COMMUNITY_COLORS = ['#c084fc', '#2dd4bf', '#fb7185', '#facc15', '#818cf8'];

function swrTextColor(swr: number): string {
  if (swr <= 1.5) return 'text-emerald-400';
  if (swr <= 2.0) return 'text-amber-400';
  return 'text-rose-400';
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

export const CompareView: React.FC<CompareViewProps> = ({
  savedAntennas,
  livePoints,
  liveLabel,
  bands,
  markers,
  showBands,
  showChannels,
  dark,
  smoothWindow,
  onSmoothChange,
  onSaveLive,
  onShareLive,
  onShareAntenna,
  onEditAntenna,
  onOpenLibraryEditor,
  onDeleteAntenna,
  onLoadIntoAnalyzer,
  onOpenBandsModal,
  appBandPrefs = {},
  onApplyBands,
  initialSelectedIds,
  initialCommunitySlug,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialSelectedIds?.length
      ? initialSelectedIds
      : savedAntennas.length
        ? savedAntennas.slice(0, 4).map((a) => a.id)
        : ['__live']
  );
  const [includeLive, setIncludeLive] = useState<boolean>(savedAntennas.length < 2);
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState<AntennaDomainId | 'all'>('all');
  const [appFilter, setAppFilter] = useState<AntennaApplicationId | 'all'>('all');
  const [bandFilter, setBandFilter] = useState<BandProfileId | 'all'>('all');
  const [formFilter, setFormFilter] = useState<AntennaFormFactorId | 'all'>('all');
  const [polFilter, setPolFilter] = useState<string>('all');
  const [connFilter, setConnFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [bandFocusId, setBandFocusId] = useState<string>('all_bands');
  const [customZoom, setCustomZoom] = useState<[number, number] | null>(null);
  const [maximizedPanel, setMaximizedPanel] = useState<'vswr' | 'rl' | 'smith' | 'params' | null>(null);

  // Community Benchmarks state
  const [communityOpen, setCommunityOpen] = useState<boolean>(Boolean(initialCommunitySlug));
  const [communitySearch, setCommunitySearch] = useState('');
  const [communityCatalog, setCommunityCatalog] = useState<CommunityAntenna[] | null>(null);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityErr, setCommunityErr] = useState<string | null>(null);
  const [selectedCommunityIds, setSelectedCommunityIds] = useState<string[]>([]);
  const [communityCache, setCommunityCache] = useState<
    Record<string, { antenna: CommunityAntenna; points: SweepPoint[]; sampleCount: number }>
  >({});

  useEffect(() => {
    if (!communityOpen || communityCatalog !== null) return;
    setCommunityLoading(true);
    setCommunityErr(null);
    fetchCommunityCatalog({ onlyMeasured: true })
      .then((res) => setCommunityCatalog(res.antennas))
      .catch((e) => setCommunityErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setCommunityLoading(false));
  }, [communityOpen, communityCatalog]);

  const toggleCommunityAntenna = async (idOrSlug: string) => {
    const existingEntry = Object.values(communityCache).find(
      (c) => c.antenna.id === idOrSlug || c.antenna.slug === idOrSlug
    );
    const resolvedId = existingEntry?.antenna.id ?? idOrSlug;

    if (selectedCommunityIds.includes(resolvedId)) {
      setSelectedCommunityIds((prev) => prev.filter((x) => x !== resolvedId));
      return;
    }

    if (existingEntry) {
      setSelectedCommunityIds((prev) => [...prev, existingEntry.antenna.id]);
      return;
    }

    try {
      setCommunityErr(null);
      const detail = await fetchCommunityAntennaDetail(idOrSlug);
      if (!detail.medianCurve || !detail.medianCurve.bins.length) {
        setCommunityErr('This community model has no published sweeps yet.');
        return;
      }
      const pts = medianCurveToSweepPoints(detail.medianCurve);
      setCommunityCache((prev) => ({
        ...prev,
        [detail.antenna.id]: {
          antenna: detail.antenna,
          points: pts,
          sampleCount: detail.medianCurve!.sampleCount,
        },
      }));
      setSelectedCommunityIds((prev) =>
        prev.includes(detail.antenna.id) ? prev : [...prev, detail.antenna.id]
      );
    } catch (e) {
      setCommunityErr(e instanceof Error ? e.message : String(e));
    }
  };

  // Auto-load community benchmark from URL (?community=<id-or-slug>)
  const initCommLoadedRef = React.useRef(false);
  useEffect(() => {
    if (!initialCommunitySlug || initCommLoadedRef.current) return;
    initCommLoadedRef.current = true;
    setCommunityOpen(true);
    setIncludeLive(true);
    void toggleCommunityAntenna(initialCommunitySlug);
  }, [initialCommunitySlug]);

  const filteredCommunity = useMemo(() => {
    const list = communityCatalog ?? [];
    const q = communitySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a) =>
      `${a.brand_name} ${a.model} ${a.polarization} ${a.connector} ${a.target_bands.join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [communityCatalog, communitySearch]);

  useEffect(() => {
    if (!maximizedPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximizedPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximizedPanel]);

  const enabledBands = useMemo(() => bands.filter((b) => b.enabled), [bands]);

  // All quick-pick marker frequencies (band channels + standalone markers)
  const quickFreqs = useMemo(() => {
    const out: { label: string; freqHz: number; color: string }[] = [];
    for (const b of enabledBands) {
      for (const ch of b.channels) {
        if (ch.enabled) out.push({ label: ch.label, freqHz: ch.freqHz, color: b.color });
      }
    }
    for (const m of markers) {
      out.push({ label: m.name, freqHz: m.freqHz, color: m.color });
    }
    return out;
  }, [enabledBands, markers]);

  const [focusFreqHz, setFocusFreqHz] = useState<number>(
    () => quickFreqs[0]?.freqHz ?? 5_794_500_000
  );
  const [freqInputMhz, setFreqInputMhz] = useState<string>(() =>
    Number(((quickFreqs[0]?.freqHz ?? 5_794_500_000) / 1e6).toFixed(3)).toString()
  );

  // Auto-select newly saved antennas so user sees them immediately
  const prevCountRef = React.useRef(savedAntennas.length);
  useEffect(() => {
    if (savedAntennas.length > prevCountRef.current && savedAntennas[0]) {
      setSelectedIds((prev) =>
        prev.includes(savedAntennas[0].id) ? prev : [savedAntennas[0].id, ...prev]
      );
    }
    prevCountRef.current = savedAntennas.length;
  }, [savedAntennas]);

  // Sync selection when jumping from Library ("Compare all units" / "Compare")
  useEffect(() => {
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      setSelectedIds(initialSelectedIds);
      setIncludeLive(false);
    }
  }, [initialSelectedIds]);

  const setMarkerFreq = (hz: number) => {
    setFocusFreqHz(hz);
    setFreqInputMhz(Number((hz / 1e6).toFixed(4)).toString());
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const libraryWithTax = useMemo(
    () => savedAntennas.map((a) => ({ antenna: a, taxonomy: inferAntennaTaxonomy(a) })),
    [savedAntennas]
  );

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = { all: libraryWithTax.length };
    for (const item of libraryWithTax) {
      counts[item.taxonomy.domain] = (counts[item.taxonomy.domain] ?? 0) + 1;
    }
    return counts;
  }, [libraryWithTax]);

  const filteredLibrary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return libraryWithTax
      .filter(({ antenna: a, taxonomy: tax }) => {
        if (domainFilter !== 'all' && tax.domain !== domainFilter) return false;
        if (appFilter !== 'all' && tax.application !== appFilter) return false;
        if (bandFilter !== 'all' && !tax.bandProfiles.includes(bandFilter)) return false;
        if (formFilter !== 'all' && tax.formFactor !== formFilter) return false;
        if (polFilter !== 'all' && (a.polarization || '') !== polFilter) return false;
        if (connFilter !== 'all' && (a.connector || '') !== connFilter) return false;
        if (!q) return true;
        return `${a.name} #${a.unitNumber} ${a.connector || ''} ${a.polarization || ''} ${
          a.lengthMm ? `${a.lengthMm}mm` : ''
        } ${a.notes} ${tax.domain} ${tax.application} ${tax.bandProfiles.join(' ')} ${tax.formFactor}`
          .toLowerCase()
          .includes(q);
      })
      .map((x) => x.antenna);
  }, [
    libraryWithTax,
    search,
    domainFilter,
    appFilter,
    bandFilter,
    formFilter,
    polFilter,
    connFilter,
  ]);

  const suggestedFilterBands = useMemo(() => {
    if (domainFilter === 'all' && bandFilter === 'all') return [];
    if (bandFilter !== 'all') {
      return buildBandsFromProfiles([bandFilter]).slice(0, 6);
    }
    const apps = new Set<AntennaApplicationId>();
    if (appFilter !== 'all') {
      apps.add(appFilter);
    } else {
      for (const a of filteredLibrary) {
        apps.add(inferAntennaTaxonomy(a).application);
      }
    }
    const catalogIds: string[] = [];
    for (const appId of apps) {
      catalogIds.push(...resolveConfiguredCatalogIdsForApp(appId, appBandPrefs));
    }
    const fromPrefs = buildBandsFromCatalogIds(catalogIds);
    if (fromPrefs.length) return fromPrefs.slice(0, 6);

    const profileIds = new Set<BandProfileId>();
    for (const a of filteredLibrary) {
      for (const p of inferAntennaTaxonomy(a).bandProfiles) profileIds.add(p);
    }
    return buildBandsFromProfiles(Array.from(profileIds)).slice(0, 6);
  }, [domainFilter, appFilter, bandFilter, filteredLibrary, appBandPrefs]);

  // Build active comparison items (saved + optional live)
  const comparedItems: {
    id: string;
    label: string;
    unitNumber: string;
    notes: string;
    color: string;
    points: SweepPoint[];
    spec: AntennaSpec | null;
  }[] = useMemo(() => {
    const items: {
      id: string;
      label: string;
      unitNumber: string;
      notes: string;
      color: string;
      points: SweepPoint[];
      spec: AntennaSpec | null;
    }[] = [];
    if (includeLive && livePoints.length) {
      items.push({
        id: '__live',
        label: `Live (${liveLabel})`,
        unitNumber: '',
        notes: 'Current active sweep',
        color: '#e2e8f0',
        points: smoothSweepPoints(livePoints, smoothWindow),
        spec: null,
      });
    }
    for (const a of savedAntennas) {
      if (selectedIds.includes(a.id)) {
        items.push({
          id: a.id,
          label: formatAntennaLabel(a),
          unitNumber: a.unitNumber,
          notes: a.notes,
          color: a.color,
          points: smoothSweepPoints(a.points, smoothWindow),
          spec: resolveEffectiveSpec(a).spec,
        });
      }
    }
    selectedCommunityIds.forEach((cid, idx) => {
      const entry = communityCache[cid];
      if (!entry) return;
      items.push({
        id: `comm:${cid}`,
        label: `DB: ${entry.antenna.brand_name} ${entry.antenna.model} (n=${entry.sampleCount})`,
        unitNumber: '',
        notes: `Community Median · ${entry.antenna.polarization} ${entry.antenna.connector}`,
        color: COMMUNITY_COLORS[idx % COMMUNITY_COLORS.length],
        points: smoothSweepPoints(entry.points, smoothWindow),
        spec:
          entry.antenna.spec ??
          resolveEffectiveSpec({ name: `${entry.antenna.brand_name} ${entry.antenna.model}` }).spec,
      });
    });
    return items;
  }, [
    includeLive,
    livePoints,
    liveLabel,
    savedAntennas,
    selectedIds,
    selectedCommunityIds,
    communityCache,
    smoothWindow,
  ]);

  const traces: ChartTrace[] = useMemo(
    () =>
      comparedItems.map((it) => ({
        id: it.id,
        label: it.label,
        color: it.color,
        points: it.points,
        dashed: it.id === '__live',
      })),
    [comparedItems]
  );

  // Determine active X-axis zoom window from bandFocusId or drag-zoom
  const activeXRange = useMemo<[number, number] | null>(() => {
    if (customZoom) return customZoom;
    if (bandFocusId === 'full') return null;
    if (bandFocusId === 'all_bands' && enabledBands.length) {
      const lo = Math.min(...enabledBands.map((b) => b.startHz));
      const hi = Math.max(...enabledBands.map((b) => b.stopHz));
      const pad = Math.round((hi - lo) * 0.15);
      return [Math.max(50_000, lo - pad), hi + pad];
    }
    const found = enabledBands.find((b) => b.id === bandFocusId);
    if (found) {
      const pad = Math.round((found.stopHz - found.startHz) * 0.2);
      return [Math.max(50_000, found.startHz - pad), found.stopHz + pad];
    }
    return null;
  }, [customZoom, bandFocusId, enabledBands]);

  // Ranked readings at exact focusFreqHz
  const markerRankings = useMemo(() => {
    const rows = comparedItems.map((it) => {
      const inRange =
        it.points.length > 0 &&
        focusFreqHz >= it.points[0].freq &&
        focusFreqHz <= it.points[it.points.length - 1].freq;
      const pt = inRange ? findNearestPoint(it.points, focusFreqHz) : null;
      if (!pt) {
        return {
          item: it,
          inRange: false,
          swr: Infinity,
          rlDb: 0,
          reflPct: 0,
          mlDb: 0,
          z: null,
          realizedGainDb: null as number | null,
          gainUnit: 'dBic' as 'dBic' | 'dBi',
        };
      }
      const swr = s11ToSwr(pt.s11);
      const rlDb = sToLogMagDb(pt.s11);
      const gamma = Math.min(0.9999, cAbs(pt.s11));
      const reflPct = gamma * gamma * 100;
      const mlDb = -10 * Math.log10(Math.max(1e-6, 1 - gamma * gamma));
      const z = s11ToImpedance(pt.s11);
      const gInfo = getSpecGainAtFreq(it.spec, focusFreqHz);
      const realizedGainDb = gInfo.gain != null ? gInfo.gain - mlDb : null;
      return {
        item: it,
        inRange: true,
        swr,
        rlDb,
        reflPct,
        mlDb,
        z,
        realizedGainDb,
        gainUnit: gInfo.unit,
      };
    });
    rows.sort((a, b) => a.swr - b.swr);
    return rows;
  }, [comparedItems, focusFreqHz]);

  const bestMarkerSwr = markerRankings.find((r) => r.inRange)?.swr ?? 0;

  const matchedQuickChannel = useMemo(
    () => quickFreqs.find((qf) => Math.abs(qf.freqHz - focusFreqHz) < 500) ?? null,
    [quickFreqs, focusFreqHz]
  );

  const toggleMaximize = (panel: 'vswr' | 'rl' | 'smith' | 'params') => {
    setMaximizedPanel((prev) => (prev === panel ? null : panel));
  };

  // Per-band stats across all compared antennas
  const bandComparison = useMemo(() => {
    const targetBands =
      bandFocusId !== 'full' && bandFocusId !== 'all_bands'
        ? enabledBands.filter((b) => b.id === bandFocusId)
        : enabledBands;

    return targetBands.map((band) => {
      const perAnt = comparedItems.map((item) => {
        const [st] = computeBandStats([band], item.points);
        return { item, stats: st };
      });
      // Sort by avgSwr (in-sweep first)
      perAnt.sort((a, b) => {
        if (a.stats.pointsCount === 0 && b.stats.pointsCount === 0) return 0;
        if (a.stats.pointsCount === 0) return 1;
        if (b.stats.pointsCount === 0) return -1;
        return a.stats.avgSwr - b.stats.avgSwr;
      });
      return { band, perAnt };
    });
  }, [enabledBands, bandFocusId, comparedItems]);

  const handleExportOne = (a: SavedAntenna) => {
    const text = exportTouchstoneS1P(a.points, formatAntennaLabel(a));
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = `${a.name.replace(/\s+/g, '_')}_u${a.unitNumber || '1'}.s1p`;
    el.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
      {/* LEFT PANEL: Saved Antennas Library */}
      <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Antenna Library ({savedAntennas.length})
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={onOpenLibraryEditor}
                title="Edit saved antennas & export/import JSON backup"
                className="px-2 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-sky-400" /> Edit
              </button>
              <button
                onClick={onSaveLive}
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by model, #unit, band, note..."
              className="w-full text-xs pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          {/* Domain Pills */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => {
                setDomainFilter('all');
                setAppFilter('all');
                setBandFilter('all');
                setFormFilter('all');
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                domainFilter === 'all'
                  ? 'bg-sky-600 text-white border-transparent font-semibold'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500'
              }`}
            >
              All ({domainCounts.all ?? 0})
            </button>
            {ANTENNA_DOMAINS.filter((d) => (domainCounts[d.id] ?? 0) > 0).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDomainFilter(d.id);
                  setAppFilter('all');
                  setBandFilter('all');
                  setFormFilter('all');
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                  domainFilter === d.id
                    ? 'bg-sky-600 text-white border-transparent font-semibold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                }`}
              >
                {d.shortLabel} ({domainCounts[d.id]})
              </button>
            ))}
          </div>

          {/* Filter toggle + quick selection helpers */}
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border cursor-pointer ${
                showFilters ||
                appFilter !== 'all' ||
                bandFilter !== 'all' ||
                formFilter !== 'all' ||
                polFilter !== 'all' ||
                connFilter !== 'all'
                  ? 'border-sky-500/50 bg-sky-500/10 text-sky-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              <Filter className="w-3 h-3" /> Filters
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedIds(filteredLibrary.map((a) => a.id))}
                disabled={!filteredLibrary.length}
                className="text-sky-400 hover:underline disabled:opacity-40 cursor-pointer"
              >
                Select ({filteredLibrary.length})
              </button>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                disabled={!selectedIds.length}
                className="text-slate-400 hover:text-rose-400 disabled:opacity-40 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="grid grid-cols-2 gap-1 text-[11px]">
              {domainFilter !== 'all' && (
                <select
                  value={appFilter}
                  onChange={(e) => {
                    setAppFilter(e.target.value as AntennaApplicationId | 'all');
                    setBandFilter('all');
                  }}
                  className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All roles</option>
                  {getApplicationsForDomain(domainFilter).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortLabel}
                    </option>
                  ))}
                </select>
              )}
              {domainFilter !== 'all' && (
                <select
                  value={bandFilter}
                  onChange={(e) => setBandFilter(e.target.value as BandProfileId | 'all')}
                  className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All bands</option>
                  {getBandProfilesFor(
                    domainFilter,
                    appFilter !== 'all' ? appFilter : undefined
                  ).map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.shortLabel}
                    </option>
                  ))}
                </select>
              )}
              {domainFilter !== 'all' && (
                <select
                  value={formFilter}
                  onChange={(e) => setFormFilter(e.target.value as AntennaFormFactorId | 'all')}
                  className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="all">All shapes</option>
                  {getFormFactorsForDomain(domainFilter).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.shortLabel}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={polFilter}
                onChange={(e) => setPolFilter(e.target.value)}
                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All pol.</option>
                {POLARIZATION_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={connFilter}
                onChange={(e) => setConnFilter(e.target.value)}
                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All conn.</option>
                {getConnectorsForApplication(appFilter !== 'all' ? appFilter : undefined).primary.map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
          )}

          {onApplyBands && suggestedFilterBands.length > 0 && (
            <button
              type="button"
              onClick={() => onApplyBands(suggestedFilterBands)}
              className="w-full px-2 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[11px] font-medium cursor-pointer"
            >
              Switch chart bands → {suggestedFilterBands.map((b) => b.name.split(' ')[0]).join(' + ')}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {/* Live sweep toggle row */}
          <label
            className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer ${
              includeLive
                ? 'border-sky-500/50 bg-sky-500/10'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <input
                type="checkbox"
                checked={includeLive}
                onChange={(e) => setIncludeLive(e.target.checked)}
                className="accent-sky-500"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-dashed border-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Current Live Sweep</div>
                <div className="text-[11px] font-mono text-slate-500 truncate">{liveLabel}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onShareLive();
                }}
                title="Share Live Sweep to Community DB"
                className="p-1 text-slate-400 hover:text-sky-400 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-slate-500">
                dashed
              </span>
            </div>
          </label>

          {filteredLibrary.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-8 px-3">
              {savedAntennas.length === 0
                ? 'No saved antennas yet. Measure an antenna and click "Save Live" to build your comparison library.'
                : 'No antennas match this filter.'}
            </div>
          ) : (
            filteredLibrary.map((a) => {
              const checked = selectedIds.includes(a.id);
              return (
                <div
                  key={a.id}
                  className={`rounded-lg border p-2 transition-colors ${
                    checked
                      ? 'border-sky-500/60 bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <label className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(a.id)}
                        className="accent-sky-500 mt-0.5 shrink-0"
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                        style={{ backgroundColor: a.color }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold truncate">{a.name}</span>
                          {a.unitNumber && (
                            <span className="text-[10px] font-mono px-1.5 py-0 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                              #{a.unitNumber}
                            </span>
                          )}
                        </div>
                        {formatAntennaVariant(a) && (
                          <div className="text-[10px] font-mono text-sky-400 truncate">
                            <span className="text-slate-400 font-sans mr-1">
                              {getDomainDef(inferAntennaTaxonomy(a).domain).shortLabel}
                            </span>
                            · {formatAntennaVariant(a)}
                          </div>
                        )}
                        <div className="text-[11px] font-mono text-slate-500">
                          {formatFreqShort(a.startHz)}–{formatFreqShort(a.stopHz)} · min{' '}
                          <b className={swrTextColor(a.minSwr)}>{a.minSwr.toFixed(2)}</b>
                        </div>
                        {a.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {a.notes}
                          </div>
                        )}
                      </div>
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => onEditAntenna(a.id)}
                        title="Edit antenna details"
                        className="p-1 text-slate-400 hover:text-amber-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onShareAntenna(a)}
                        title="Share to Community DB"
                        className="p-1 text-slate-400 hover:text-purple-400 cursor-pointer"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onLoadIntoAnalyzer(a)}
                        title="Open in Analyzer"
                        className="p-1 text-slate-400 hover:text-sky-400 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleExportOne(a)}
                        title="Export .s1p"
                        className="p-1 text-slate-400 hover:text-emerald-400 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedIds((prev) => prev.filter((x) => x !== a.id));
                          onDeleteAntenna(a.id);
                        }}
                        title="Delete from library"
                        className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Community Benchmarks Picker */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => setCommunityOpen((v) => !v)}
            className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-purple-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              Community Benchmarks
              {selectedCommunityIds.length > 0 && (
                <span className="px-1.5 py-0 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px]">
                  {selectedCommunityIds.length}
                </span>
              )}
            </span>
            {communityOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {communityOpen && (
            <div className="px-2 pb-2 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  value={communitySearch}
                  onChange={(e) => setCommunitySearch(e.target.value)}
                  placeholder="Search community models..."
                  className="flex-1 text-[11px] px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
                <a
                  href="https://webvna.app/antennas"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open full public catalog"
                  className="p-1 text-slate-400 hover:text-purple-400"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              {communityErr && (
                <div className="text-[11px] text-rose-400 px-1">{communityErr}</div>
              )}
              <div className="max-h-36 overflow-y-auto space-y-1">
                {communityLoading ? (
                  <div className="text-[11px] text-slate-500 text-center py-2">Loading benchmarks…</div>
                ) : filteredCommunity.length === 0 ? (
                  <div className="text-[11px] text-slate-500 text-center py-2 px-2">
                    No measured community models match yet. Share yours with the{' '}
                    <CloudUpload className="w-3 h-3 inline text-purple-400" /> button!
                  </div>
                ) : (
                  filteredCommunity.map((a) => {
                    const active = selectedCommunityIds.includes(a.id);
                    const idx = selectedCommunityIds.indexOf(a.id);
                    const dotColor = idx >= 0 ? COMMUNITY_COLORS[idx % COMMUNITY_COLORS.length] : '#a855f7';
                    return (
                      <label
                        key={a.id}
                        className={`flex items-center justify-between gap-1.5 p-1.5 rounded-md border text-[11px] cursor-pointer ${
                          active
                            ? 'border-purple-500/60 bg-purple-500/15'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => void toggleCommunityAntenna(a.id)}
                            className="accent-purple-500 shrink-0"
                          />
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold truncate">
                              {a.brand_name} {a.model}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              n={a.sample_count} · med{' '}
                              {a.median_min_swr ? a.median_min_swr.toFixed(2) : '—'} · {a.connector}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-950/40">
          <button
            onClick={() => setSelectedIds(savedAntennas.map((a) => a.id))}
            className="text-sky-500 hover:text-sky-400 cursor-pointer font-medium"
          >
            Select all
          </button>
          <button
            onClick={() => {
              setSelectedIds([]);
              setSelectedCommunityIds([]);
              setIncludeLive(false);
            }}
            className="text-slate-500 hover:text-slate-300 cursor-pointer"
          >
            Clear selection
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: Band/Marker controls + Overlay Charts + Ranked Comparison Tables */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto space-y-3 pr-1">
        {/* Band Focus & Comparison Marker Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold mr-1">Band View:</span>
              <button
                onClick={() => {
                  setBandFocusId('full');
                  setCustomZoom(null);
                }}
                className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                  bandFocusId === 'full' && !customZoom
                    ? 'bg-sky-600 text-white border-transparent font-semibold'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Full Span
              </button>
              {enabledBands.length > 0 && (
                <button
                  onClick={() => {
                    setBandFocusId('all_bands');
                    setCustomZoom(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    bandFocusId === 'all_bands' && !customZoom
                      ? 'bg-sky-600 text-white border-transparent font-semibold'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  All Active Bands
                </button>
              )}
              {enabledBands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setBandFocusId(b.id);
                    setCustomZoom(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                    bandFocusId === b.id && !customZoom
                      ? 'bg-sky-600 text-white border-transparent font-semibold'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
                  {b.name}
                </button>
              ))}
              {customZoom && (
                <button
                  onClick={() => setCustomZoom(null)}
                  className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Zoom
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5 text-[11px]"
                title="Gaussian smoothing in complex S11 plane (non-destructive display filter)"
              >
                <span className="px-1.5 text-slate-500 font-semibold">Smooth:</span>
                {SMOOTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => onSmoothChange(opt.value)}
                    title={opt.desc}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      smoothWindow === opt.value
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                onClick={onOpenBandsModal}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                Change Bands
              </button>

              <AiHelpTrigger
                size="xs"
                buttonLabel="Ask AI"
                title="Ask AI to Pick Your Best Setup"
                summary="Paste one prompt — your AI connects to WebVNA, evaluates your compared antennas, flags QC defects, or suggests upgrades."
                prompts={[
                  {
                    id: 'rank-compared',
                    label: 'Pick Best TX + RX Pair',
                    prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and evaluate the antennas I'm comparing on ${enabledBands.map((b) => b.name).join(', ') || 'my active band'}:
${
  savedAntennas
    .filter((a) => selectedIds.includes(a.id))
    .slice(0, 8)
    .map(
      (a) =>
        `- ${formatAntennaLabel(a)} (${formatAntennaVariant(a) || 'standard'}): min SWR ${a.minSwr.toFixed(2)} @ ${(a.minSwrFreq / 1e6).toFixed(1)} MHz`
    )
    .join('\n') || '- (Select antennas on the left or list your models here)'
}

Cross-check them against the Community DB: pick the best TX/RX pair, warn me about any QC / factory defect rates, and flag any unit whose SWR looks out-of-spec.`,
                  },
                  {
                    id: 'find-upgrades',
                    label: 'Find Better Alternatives',
                    prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet) and recommend the top community-verified omni & directional antennas for ${enabledBands.map((b) => b.name).join(', ') || 'FPV 5.8G Raceband'} ranked by realized gain, bandwidth, and low QC defect rate.`,
                  },
                ]}
              />
            </div>
          </div>

          {/* Comparison Marker Selector */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-rose-400 font-semibold mr-1">Compare @ Marker:</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                step="any"
                value={freqInputMhz}
                onChange={(e) => {
                  setFreqInputMhz(e.target.value);
                  const mhz = Number(e.target.value);
                  if (Number.isFinite(mhz) && mhz > 0.05) setFocusFreqHz(Math.round(mhz * 1e6));
                }}
                className="w-24 px-2 py-1 text-xs font-mono text-right rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <span className="text-slate-500 font-mono text-[11px] mr-1">MHz</span>
            </div>

            {quickFreqs.map((qf) => {
              const active = Math.abs(qf.freqHz - focusFreqHz) < 500;
              return (
                <button
                  key={qf.label + qf.freqHz}
                  onClick={() => setMarkerFreq(qf.freqHz)}
                  className={`px-2 py-0.5 rounded-md font-mono text-[11px] border cursor-pointer transition-colors ${
                    active
                      ? 'bg-rose-600 text-white border-transparent font-semibold'
                      : 'border-slate-300 dark:border-slate-700 hover:border-rose-400'
                  }`}
                >
                  {qf.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Trace Legend */}
        {comparedItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            {comparedItems.map((it) => (
              <span
                key={it.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <span
                  className="w-3 h-1.5 rounded-full"
                  style={{ backgroundColor: it.color }}
                />
                <span className="font-medium">{it.label}</span>
              </span>
            ))}
          </div>
        )}

        {/* Multi-Antenna Overlay Charts + Channel Parameters Slot */}
        {(() => {
          const isParamsMax = maximizedPanel === 'params';
          const markerParamsPanel = (
            <div
              className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-col ${
                isParamsMax ? 'min-h-[60vh]' : 'min-h-[300px]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Channel Parameters
                  </h3>
                  {matchedQuickChannel && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-600/20 text-rose-400 border border-rose-500/40 font-mono text-[11px] font-bold">
                      {matchedQuickChannel.label}
                    </span>
                  )}
                  <span className="text-xs font-mono font-semibold text-rose-400">
                    {formatChannelMhz(focusFreqHz)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 hidden sm:inline">
                    Click chart or channel pill
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleMaximize('params')}
                    title={isParamsMax ? 'Restore normal size (Esc)' : 'Maximize parameters'}
                    className="p-1 rounded-md border border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 hover:text-sky-500 dark:hover:text-sky-400 hover:border-sky-500/60 cursor-pointer transition-colors"
                  >
                    {isParamsMax ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {markerRankings.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-8">
                  Select antennas on the left to compare parameters at this channel.
                </div>
              ) : isParamsMax ? (
                <div className="flex-1 overflow-auto mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 px-2">Antenna</th>
                        <th className="py-2 px-2 text-right">SWR</th>
                        <th className="py-2 px-2 text-right">Δ vs Best</th>
                        <th className="py-2 px-2 text-right">Return Loss</th>
                        <th className="py-2 px-2 text-right">Reflected</th>
                        <th className="py-2 px-2 text-right">Mismatch Loss</th>
                        <th className="py-2 px-2 text-right">Realized Gain</th>
                        <th className="py-2 px-2 text-right">Impedance</th>
                        <th className="py-2 px-2 text-right">Equiv. L/C</th>
                        <th className="py-2 pl-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono">
                      {markerRankings.map((r, idx) => (
                        <tr
                          key={r.item.id}
                          className={idx === 0 && r.inRange ? 'bg-emerald-500/5' : ''}
                        >
                          <td className="py-2 pr-2 font-sans">
                            {idx === 0 && r.inRange ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                                <Trophy className="w-3.5 h-3.5" /> 1
                              </span>
                            ) : (
                              <span className="text-slate-500">{idx + 1}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 font-sans">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: r.item.color }}
                              />
                              <span className="font-semibold">{r.item.label}</span>
                            </div>
                          </td>
                          {r.inRange && r.z ? (
                            <>
                              <td className={`py-2 px-2 text-right font-bold ${swrTextColor(r.swr)}`}>
                                {r.swr.toFixed(2)}
                              </td>
                              <td className="py-2 px-2 text-right text-slate-500">
                                {idx === 0 ? 'best' : `+${(r.swr - bestMarkerSwr).toFixed(2)}`}
                              </td>
                              <td className="py-2 px-2 text-right">{r.rlDb.toFixed(1)} dB</td>
                              <td className="py-2 px-2 text-right">{r.reflPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{r.mlDb.toFixed(2)} dB</td>
                              <td className="py-2 px-2 text-right text-sky-400">
                                {r.realizedGainDb != null
                                  ? `${r.realizedGainDb.toFixed(2)} ${r.gainUnit}`
                                  : '—'}
                              </td>
                              <td className="py-2 px-2 text-right">{formatImpedance(r.z)}</td>
                              <td className="py-2 px-2 text-right text-slate-400">
                                {formatReactanceEquiv(focusFreqHz, r.z.im)}
                              </td>
                            </>
                          ) : (
                            <td colSpan={8} className="py-2 px-2 text-right text-slate-500 font-sans">
                              out of sweep range
                            </td>
                          )}
                          <td className="py-2 pl-2 font-sans text-slate-500 max-w-[200px] truncate">
                            {r.item.notes || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/70 mt-1">
                  {markerRankings.map((r, idx) => (
                    <div
                      key={r.item.id}
                      className={`py-2.5 px-2 rounded-lg transition-colors ${
                        idx === 0 && r.inRange ? 'bg-emerald-500/5' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {idx === 0 && r.inRange ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-400 shrink-0">
                              <Trophy className="w-3.5 h-3.5" /> #1
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono text-slate-500 shrink-0">
                              #{idx + 1}
                            </span>
                          )}
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.item.color }}
                          />
                          <span className="text-xs font-semibold truncate">{r.item.label}</span>
                        </div>

                        {r.inRange ? (
                          <div className="flex items-baseline gap-2 font-mono shrink-0">
                            <span className={`text-sm font-bold ${swrTextColor(r.swr)}`}>
                              SWR {r.swr.toFixed(2)}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {idx === 0 ? 'best' : `+${(r.swr - bestMarkerSwr).toFixed(2)}`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">out of sweep</span>
                        )}
                      </div>

                      {r.inRange && r.z && (
                        <div className="mt-1.5 pl-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                          <span>
                            RL <b className="text-slate-200">{r.rlDb.toFixed(1)} dB</b>
                          </span>
                          <span>
                            Refl <b className="text-slate-200">{r.reflPct.toFixed(1)}%</b>
                          </span>
                          <span>
                            Loss <b className="text-slate-200">{r.mlDb.toFixed(2)} dB</b>
                          </span>
                          {r.realizedGainDb != null && (
                            <span>
                              Gain{' '}
                              <b className="text-sky-300">
                                {r.realizedGainDb.toFixed(2)} {r.gainUnit}
                              </b>
                            </span>
                          )}
                          <span>
                            Z <b className="text-slate-200">{formatImpedance(r.z)}</b>
                          </span>
                          <span className="text-slate-500">
                            ({formatReactanceEquiv(focusFreqHz, r.z.im)})
                          </span>
                        </div>
                      )}
                      {r.item.notes && (
                        <div className="mt-1 pl-6 text-[11px] text-slate-500 truncate">
                          {r.item.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );

          if (maximizedPanel === 'params') {
            return <div className="space-y-3">{markerParamsPanel}</div>;
          }

          if (maximizedPanel) {
            return (
              <div className="space-y-3">
                <div className="h-[64vh] min-h-[440px]">
                  {maximizedPanel === 'smith' ? (
                    <SmithChart
                      traces={traces}
                      bands={bands}
                      markers={[]}
                      showBands={false}
                      showChannels={false}
                      dark={dark}
                      xRange={activeXRange}
                      focusFreqHz={focusFreqHz}
                      onSelectFreq={setMarkerFreq}
                      isMaximized
                      onToggleMaximize={() => toggleMaximize('smith')}
                    />
                  ) : (
                    <FrequencyChart
                      kind={maximizedPanel}
                      traces={traces}
                      bands={bands}
                      markers={[]}
                      showBands={showBands}
                      showChannels={showChannels}
                      dark={dark}
                      xRange={activeXRange}
                      focusFreqHz={focusFreqHz}
                      onSelectFreq={setMarkerFreq}
                      onZoomRange={(a, b) => setCustomZoom([a, b])}
                      isMaximized
                      onToggleMaximize={() => toggleMaximize(maximizedPanel)}
                    />
                  )}
                </div>
                {markerParamsPanel}
              </div>
            );
          }

          return (
            <div className="space-y-3">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                <div className="h-[300px]">
                  <FrequencyChart
                    kind="vswr"
                    traces={traces}
                    bands={bands}
                    markers={[]}
                    showBands={showBands}
                    showChannels={showChannels}
                    dark={dark}
                    xRange={activeXRange}
                    focusFreqHz={focusFreqHz}
                    onSelectFreq={setMarkerFreq}
                    onZoomRange={(a, b) => setCustomZoom([a, b])}
                    onToggleMaximize={() => toggleMaximize('vswr')}
                  />
                </div>
                <div className="h-[300px]">
                  <FrequencyChart
                    kind="rl"
                    traces={traces}
                    bands={bands}
                    markers={[]}
                    showBands={showBands}
                    showChannels={showChannels}
                    dark={dark}
                    xRange={activeXRange}
                    focusFreqHz={focusFreqHz}
                    onSelectFreq={setMarkerFreq}
                    onZoomRange={(a, b) => setCustomZoom([a, b])}
                    onToggleMaximize={() => toggleMaximize('rl')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
                <div className="xl:col-span-5 h-[300px]">
                  <SmithChart
                    traces={traces}
                    bands={bands}
                    markers={[]}
                    showBands={false}
                    showChannels={false}
                    dark={dark}
                    xRange={activeXRange}
                    focusFreqHz={focusFreqHz}
                    onSelectFreq={setMarkerFreq}
                    onToggleMaximize={() => toggleMaximize('smith')}
                  />
                </div>
                <div className="xl:col-span-7">{markerParamsPanel}</div>
              </div>
            </div>
          );
        })()}

        {/* VTX / VRX Advisor & Link Budget */}
        <AntennaAdvisorPanel
          savedAntennas={filteredLibrary.length ? filteredLibrary : savedAntennas}
          selectedIds={selectedIds}
          enabledBands={enabledBands}
          activeBandId={bandFocusId}
          onEditAntenna={onEditAntenna}
          onSelectChannelFreq={setMarkerFreq}
        />

        {/* Per-Band Summary & Channel Heatmap Matrices */}
        {bandComparison.map(({ band, perAnt }) => {
          const activeChannels = band.channels.filter((c) => c.enabled);
          // Find best SWR per channel across antennas
          const bestPerChannel = activeChannels.map((ch) => {
            let best = Infinity;
            for (const row of perAnt) {
              const found = row.stats.channels.find(
                (c) => c.label === ch.label && c.inRange
              );
              if (found && found.swr < best) best = found.swr;
            }
            return best;
          });

          return (
            <div
              key={band.id}
              style={{ borderColor: band.color + '66' }}
              className="rounded-xl border bg-white dark:bg-slate-900/70 p-3 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: band.color }}
                  />
                  <h3 className="text-xs font-bold">{band.name}</h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    ({formatFreqShort(band.startHz)} – {formatFreqShort(band.stopHz)})
                  </span>
                </div>
              </div>

              {/* Band Aggregate Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-1 pr-2">Rank</th>
                      <th className="py-1 px-2">Antenna</th>
                      <th className="py-1 px-2 text-right">Min SWR</th>
                      <th className="py-1 px-2 text-right">Avg SWR</th>
                      <th className="py-1 px-2 text-right">Max SWR</th>
                      <th className="py-1 px-2 text-right">≤ 1.5</th>
                      <th className="py-1 px-2 text-right">≤ 2.0</th>
                      <th className="py-1 pl-2 text-right">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono">
                    {perAnt.map(({ item, stats: st }, idx) => (
                      <tr key={item.id}>
                        <td className="py-1.5 pr-2 font-sans text-slate-500">
                          {idx === 0 && st.pointsCount > 0 ? '🏆 1' : idx + 1}
                        </td>
                        <td className="py-1.5 px-2 font-sans font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.label}
                          </span>
                        </td>
                        {st.pointsCount > 0 ? (
                          <>
                            <td className={`py-1.5 px-2 text-right ${swrTextColor(st.minSwr)}`}>
                              {st.minSwr.toFixed(2)}
                            </td>
                            <td className={`py-1.5 px-2 text-right font-bold ${swrTextColor(st.avgSwr)}`}>
                              {st.avgSwr.toFixed(2)}
                            </td>
                            <td className={`py-1.5 px-2 text-right ${swrTextColor(st.maxSwr)}`}>
                              {st.maxSwr.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2 text-right">{st.pctUnder15.toFixed(0)}%</td>
                            <td className="py-1.5 px-2 text-right">{st.pctUnder20.toFixed(0)}%</td>
                            <td className="py-1.5 pl-2 text-right font-sans">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${gradeBadgeClass(st.grade)}`}
                              >
                                {st.grade}
                              </span>
                            </td>
                          </>
                        ) : (
                          <td colSpan={6} className="py-1.5 px-2 text-right text-slate-500 font-sans">
                            out of sweep
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Per-Channel SWR Matrix */}
              {activeChannels.length > 0 && (
                <div className="overflow-x-auto pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Per-Channel SWR (click channel header to inspect)
                  </div>
                  <table className="w-full text-[11px] text-left border-collapse font-mono">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-1 pr-2 font-sans">Antenna</th>
                        {activeChannels.map((ch) => (
                          <th key={ch.label + ch.freqHz} className="py-1 px-1.5 text-center">
                            <button
                              onClick={() => setMarkerFreq(ch.freqHz)}
                              className="hover:text-sky-400 cursor-pointer"
                              title={formatChannelMhz(ch.freqHz)}
                            >
                              <div className="font-bold">{ch.label}</div>
                              <div className="text-[10px] opacity-70">
                                {formatChannelMhz(ch.freqHz).replace(' MHz', '')}
                              </div>
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                      {perAnt.map(({ item, stats: st }) => (
                        <tr key={item.id}>
                          <td className="py-1.5 pr-2 font-sans font-medium whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.label}
                            </span>
                          </td>
                          {activeChannels.map((ch, ci) => {
                            const cr = st.channels.find((c) => c.label === ch.label);
                            const isBest =
                              cr && cr.inRange && Math.abs(cr.swr - bestPerChannel[ci]) < 0.005;
                            return (
                              <td key={ch.label + ch.freqHz} className="py-1.5 px-1.5 text-center">
                                {cr && cr.inRange ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded ${swrTextColor(cr.swr)} ${
                                      isBest
                                        ? 'font-bold bg-emerald-500/15 ring-1 ring-emerald-500/40'
                                        : ''
                                    }`}
                                  >
                                    {cr.swr.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="text-slate-500/50">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
