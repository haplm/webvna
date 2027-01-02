import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import {
  DOMAINS,
  REGIONS,
  RF_CATALOG,
  bandFromRfSet,
  filterCatalog,
  getRfSet,
  markersFromRfSet,
  rangeLabel,
  type RFDomainId,
  type RFRegion,
} from '../rf/catalog';
import {
  ANTENNA_DOMAINS,
  buildBandsFromCatalogIds,
  getApplicationsForDomain,
  getCandidateCatalogIdsForApp,
  resolveConfiguredCatalogIdsForApp,
  type AntennaApplicationId,
  type AppBandPrefs,
} from '../rf/taxonomy';
import {
  findNearestPoint,
  formatFreqShort,
  s11ToSwr,
  sToLogMagDb,
  type MarkerBand,
  type StandaloneMarker,
  type SweepPoint,
} from '../rf/math';

export type CatalogModalTab = 'bands' | 'markers' | 'taxonomy';

export interface CustomBandSet {
  id: string;
  name: string;
  bands: MarkerBand[];
}

export interface CustomMarkerSet {
  id: string;
  name: string;
  markers: StandaloneMarker[];
}

interface RFCatalogModalProps {
  open: boolean;
  initialTab: CatalogModalTab;
  region: RFRegion;
  onRegionChange: (r: RFRegion) => void;
  bands: MarkerBand[];
  onBandsChange: (bands: MarkerBand[]) => void;
  markers: StandaloneMarker[];
  onMarkersChange: (markers: StandaloneMarker[]) => void;
  customBandSets: CustomBandSet[];
  onSaveCustomBandSet: (name: string, bands: MarkerBand[]) => void;
  onDeleteCustomBandSet: (id: string) => void;
  customMarkerSets: CustomMarkerSet[];
  onSaveCustomMarkerSet: (name: string, markers: StandaloneMarker[]) => void;
  onDeleteCustomMarkerSet: (id: string) => void;
  showBands: boolean;
  onShowBandsChange: (v: boolean) => void;
  showChannels: boolean;
  onShowChannelsChange: (v: boolean) => void;
  points: SweepPoint[];
  onFitSweepToBands: () => void;
  appBandPrefs: AppBandPrefs;
  onAppBandPrefsChange: (prefs: AppBandPrefs) => void;
  onFitSweepToBandList?: (targetBands: MarkerBand[]) => void;
  onClose: () => void;
}

const UNITS = [
  { label: 'Hz', mult: 1 },
  { label: 'kHz', mult: 1e3 },
  { label: 'MHz', mult: 1e6 },
  { label: 'GHz', mult: 1e9 },
] as const;

function splitFreq(hz: number): { val: string; mult: number } {
  if (hz >= 1e9) return { val: Number((hz / 1e9).toFixed(4)).toString(), mult: 1e9 };
  if (hz >= 1e6) return { val: Number((hz / 1e6).toFixed(4)).toString(), mult: 1e6 };
  if (hz >= 1e3) return { val: Number((hz / 1e3).toFixed(3)).toString(), mult: 1e3 };
  return { val: String(Math.round(hz)), mult: 1 };
}

const FreqInput: React.FC<{ hz: number; onChange: (hz: number) => void; className?: string }> = ({
  hz,
  onChange,
  className = '',
}) => {
  const initial = splitFreq(hz);
  const [mult, setMult] = useState<number>(initial.mult);
  const [text, setText] = useState<string>(initial.val);

  // Sync external changes
  React.useEffect(() => {
    const s = splitFreq(hz);
    setMult(s.mult);
    setText(s.val);
  }, [hz]);

  const commit = (raw: string, m: number) => {
    const num = Number(raw.replace(',', '.'));
    if (Number.isFinite(num) && num > 0) {
      onChange(Math.round(num * m));
    }
  };

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <input
        type="text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value, mult);
        }}
        className="w-full min-w-[78px] px-2 py-1 text-xs font-mono text-right rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
      />
      <select
        value={mult}
        onChange={(e) => {
          const nextM = Number(e.target.value);
          setMult(nextM);
          commit(text, nextM);
        }}
        className="px-1.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
      >
        {UNITS.map((u) => (
          <option key={u.label} value={u.mult}>
            {u.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const RFCatalogModal: React.FC<RFCatalogModalProps> = ({
  open,
  initialTab,
  region,
  onRegionChange,
  bands,
  onBandsChange,
  markers,
  onMarkersChange,
  customBandSets,
  onSaveCustomBandSet,
  onDeleteCustomBandSet,
  customMarkerSets,
  onSaveCustomMarkerSet,
  onDeleteCustomMarkerSet,
  showBands,
  onShowBandsChange,
  showChannels,
  onShowChannelsChange,
  points,
  onFitSweepToBands,
  appBandPrefs,
  onAppBandPrefsChange,
  onFitSweepToBandList,
  onClose,
}) => {
  const [tab, setTab] = useState<CatalogModalTab>(initialTab);
  const [appliedSweepApp, setAppliedSweepApp] = useState<string | null>(null);
  const [domain, setDomain] = useState<RFDomainId>('fpv');
  const [query, setQuery] = useState('');
  const [selectedBandId, setSelectedBandId] = useState<string | null>(bands[0]?.id ?? null);
  const [newChLabel, setNewChLabel] = useState('');
  const [newChHz, setNewChHz] = useState(5_800_000_000);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  React.useEffect(() => {
    if (bands.length && (!selectedBandId || !bands.some((b) => b.id === selectedBandId))) {
      setSelectedBandId(bands[0].id);
    } else if (!bands.length) {
      setSelectedBandId(null);
    }
  }, [bands, selectedBandId]);

  const checkedIds = useMemo(() => {
    const s = new Set<string>();
    if (tab === 'bands') {
      bands.forEach((b) => b.sourceId && s.add(b.sourceId));
    } else {
      markers.forEach((m) => m.sourceId && s.add(m.sourceId));
    }
    return s;
  }, [tab, bands, markers]);

  const visibleCatalog = useMemo(() => {
    if (domain === 'custom' && !query.trim()) return [];
    return filterCatalog(query.trim() ? null : domain, region, query);
  }, [domain, region, query]);

  if (!open) return null;

  const domainActiveCount = (domId: RFDomainId): number => {
    if (domId === 'custom') {
      const list = tab === 'bands' ? customBandSets : customMarkerSets;
      return list.filter((c) => checkedIds.has(c.id)).length;
    }
    let cnt = 0;
    checkedIds.forEach((sid) => {
      const rf = getRfSet(sid);
      if (rf && rf.domain === domId) cnt++;
    });
    return cnt;
  };

  const toggleCatalogSet = (setId: string) => {
    const isOn = checkedIds.has(setId);
    if (tab === 'bands') {
      if (setId.startsWith('custom:')) {
        if (isOn) {
          onBandsChange(bands.filter((b) => b.sourceId !== setId));
        } else {
          const found = customBandSets.find((c) => c.id === setId);
          if (found) {
            const added = found.bands.map((b, i) => ({
              ...b,
              id: `${setId}_${i}_${Date.now()}`,
              sourceId: setId,
            }));
            onBandsChange([...bands, ...added]);
            if (added[0]) setSelectedBandId(added[0].id);
          }
        }
        return;
      }
      if (isOn) {
        onBandsChange(bands.filter((b) => b.sourceId !== setId));
      } else {
        const rf = getRfSet(setId);
        if (rf) {
          const nb = bandFromRfSet(rf);
          onBandsChange([...bands, nb]);
          setSelectedBandId(nb.id);
        }
      }
    } else {
      if (setId.startsWith('custom:')) {
        if (isOn) {
          onMarkersChange(markers.filter((m) => m.sourceId !== setId));
        } else {
          const found = customMarkerSets.find((c) => c.id === setId);
          if (found) {
            const added = found.markers.map((m, i) => ({
              ...m,
              id: `${setId}_${i}_${Date.now()}`,
              sourceId: setId,
            }));
            onMarkersChange([...markers, ...added]);
          }
        }
        return;
      }
      if (isOn) {
        onMarkersChange(markers.filter((m) => m.sourceId !== setId));
      } else {
        const rf = getRfSet(setId);
        if (rf) {
          onMarkersChange([...markers, ...markersFromRfSet(rf)]);
        }
      }
    }
  };

  const activeChips: { id: string; name: string; color: string }[] = [];
  checkedIds.forEach((sid) => {
    const rf = getRfSet(sid);
    if (rf) {
      activeChips.push({ id: sid, name: rf.name, color: rf.color });
    } else if (sid.startsWith('custom:')) {
      const c =
        tab === 'bands'
          ? customBandSets.find((x) => x.id === sid)
          : customMarkerSets.find((x) => x.id === sid);
      if (c) activeChips.push({ id: sid, name: c.name, color: '#22c55e' });
    }
  });

  const selectedBand = bands.find((b) => b.id === selectedBandId) ?? null;

  const updateSelectedBand = (patch: Partial<MarkerBand>) => {
    if (!selectedBand) return;
    onBandsChange(bands.map((b) => (b.id === selectedBand.id ? { ...b, ...patch } : b)));
  };

  const addCustomBand = () => {
    const startHz = points.length ? points[0].freq : 5_725_000_000;
    const stopHz = points.length ? points[points.length - 1].freq : 5_850_000_000;
    const nb: MarkerBand = {
      id: `custom_band_${Date.now()}`,
      sourceId: '',
      name: `Band ${bands.length + 1}`,
      startHz,
      stopHz,
      color: '#38bdf8',
      enabled: true,
      channels: [],
    };
    onBandsChange([...bands, nb]);
    setSelectedBandId(nb.id);
  };

  const addStandaloneMarker = () => {
    const mid = points.length
      ? Math.round((points[0].freq + points[points.length - 1].freq) / 2)
      : 5_800_000_000;
    onMarkersChange([
      ...markers,
      {
        id: `mk_${Date.now()}`,
        sourceId: '',
        name: `M${markers.length + 1}`,
        freqHz: mid,
        color: '#ef4444',
      },
    ]);
  };

  const snapMarkerToMinSwr = (id: string) => {
    if (!points.length) return;
    let best = points[0];
    let bestSwr = s11ToSwr(best.s11);
    for (const p of points) {
      const s = s11ToSwr(p.s11);
      if (s < bestSwr) {
        bestSwr = s;
        best = p;
      }
    }
    onMarkersChange(markers.map((m) => (m.id === id ? { ...m, freqHz: best.freq } : m)));
  };

  const spreadMarkers = () => {
    if (!markers.length || points.length < 2) return;
    const f0 = points[0].freq;
    const f1 = points[points.length - 1].freq;
    onMarkersChange(
      markers.map((m, i) => ({
        ...m,
        freqHz: Math.round(f0 + (markers.length === 1 ? 0.5 : i / (markers.length - 1)) * (f1 - f0)),
      }))
    );
  };

  const saveCurrentAsCustom = () => {
    const name = window.prompt(
      tab === 'bands' ? 'Save current bands as custom set:' : 'Save current markers as custom set:'
    );
    if (!name?.trim()) return;
    if (tab === 'bands' && bands.length) {
      onSaveCustomBandSet(name.trim(), bands);
      setDomain('custom');
    } else if (tab === 'markers' && markers.length) {
      onSaveCustomMarkerSet(name.trim(), markers);
      setDomain('custom');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Mode switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
            <button
              onClick={() => setTab('bands')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                tab === 'bands'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Bands &amp; Channels ({bands.filter((b) => b.enabled).length})
            </button>
            <button
              onClick={() => setTab('markers')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                tab === 'markers'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Standalone Markers ({markers.length})
            </button>
            <button
              onClick={() => setTab('taxonomy')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                tab === 'taxonomy'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Antenna Type Bands
              {Object.keys(appBandPrefs).length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300">
                  {Object.keys(appBandPrefs).length}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'taxonomy' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold">Antenna Type Bands</h3>
                <p className="text-[11px] text-slate-500">
                  Pick which RF bands matter to you for each antenna type. Used automatically across Library (Auto mode), Compare, and one-click VNA sweep range fitting.
                </p>
              </div>
              {Object.keys(appBandPrefs).length > 0 && (
                <button
                  type="button"
                  onClick={() => onAppBandPrefsChange({})}
                  className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-[11px] cursor-pointer"
                >
                  Reset All to Defaults
                </button>
              )}
            </div>

            {ANTENNA_DOMAINS.map((dom) => {
              const apps = getApplicationsForDomain(dom.id);
              return (
                <div key={dom.id} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: dom.color }}
                    />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {dom.label}
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {apps.map((app) => {
                      const candidateIds = getCandidateCatalogIdsForApp(dom.id, app.id);
                      const activeIds = resolveConfiguredCatalogIdsForApp(app.id, appBandPrefs);
                      const isCustom = Boolean(appBandPrefs[app.id]?.length);
                      const activeBands = buildBandsFromCatalogIds(activeIds);
                      const sweepRangeLabel = (() => {
                        if (!activeBands.length) return null;
                        const lo = Math.min(...activeBands.map((b) => b.startHz));
                        const hi = Math.max(...activeBands.map((b) => b.stopHz));
                        const pad = Math.round((hi - lo) * 0.12);
                        return `${formatFreqShort(Math.max(50_000, lo - pad))}–${formatFreqShort(Math.min(6_300_000_000, hi + pad))}`;
                      })();

                      const toggleBand = (rfId: string) => {
                        const next = activeIds.includes(rfId)
                          ? activeIds.length > 1
                            ? activeIds.filter((x) => x !== rfId)
                            : activeIds
                          : [...activeIds, rfId];
                        onAppBandPrefsChange({ ...appBandPrefs, [app.id]: next });
                      };

                      const resetApp = (appId: AntennaApplicationId) => {
                        const next = { ...appBandPrefs };
                        delete next[appId];
                        onAppBandPrefsChange(next);
                      };

                      return (
                        <div
                          key={app.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {app.label}
                              </span>
                              {isCustom && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                                  Custom
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {isCustom && (
                                <button
                                  type="button"
                                  onClick={() => resetApp(app.id)}
                                  className="text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  Reset
                                </button>
                              )}
                              {onFitSweepToBandList && activeBands.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFitSweepToBandList(activeBands);
                                    setAppliedSweepApp(app.id);
                                    setTimeout(() => setAppliedSweepApp(null), 2000);
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-500 inline-flex items-center gap-1 cursor-pointer"
                                  title="Set LiteVNA sweep range & toolbar bands to cover all enabled bands for this antenna type"
                                >
                                  {appliedSweepApp === app.id ? (
                                    <>
                                      <Check className="w-3 h-3" /> Sweep Applied
                                    </>
                                  ) : (
                                    <>Set VNA Sweep ({sweepRangeLabel})</>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {candidateIds.map((rfId) => {
                              const rf = RF_CATALOG.find((x) => x.id === rfId);
                              if (!rf) return null;
                              const enabled = activeIds.includes(rf.id);
                              return (
                                <button
                                  key={rf.id}
                                  type="button"
                                  onClick={() => toggleBand(rf.id)}
                                  className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    enabled
                                      ? 'border-sky-500 bg-sky-500/20 text-sky-300 font-semibold'
                                      : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500/60'
                                  }`}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: rf.color }}
                                  />
                                  <span>{rf.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
        <>
        {/* Top filter strip: Domains + Region + Search + Active chips */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {DOMAINS.map((d) => {
                const cnt = domainActiveCount(d.id);
                const selected = domain === d.id && !query.trim();
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      setDomain(d.id);
                      setQuery('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors flex items-center gap-1.5 ${
                      selected
                        ? 'bg-sky-600 text-white border-transparent'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-500/60'
                    }`}
                  >
                    <span>{d.label}</span>
                    {cnt > 0 && (
                      <span
                        className={`px-1.5 rounded-full text-[10px] font-mono ${
                          selected ? 'bg-black/25' : 'bg-sky-500/20 text-sky-400'
                        }`}
                      >
                        {cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <select
                value={region}
                onChange={(e) => onRegionChange(e.target.value as RFRegion)}
                className="text-xs px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search (O4, 446, LoRa, 2m)..."
                  className="text-xs pl-7 pr-2.5 py-1 w-48 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">Active:</span>
            {activeChips.length === 0 ? (
              <span className="text-slate-500 italic">None (Off)</span>
            ) : (
              activeChips.map((chip) => (
                <span
                  key={chip.id}
                  style={{ borderColor: chip.color + '88' }}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border bg-white dark:bg-slate-900 text-[11px]"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: chip.color }} />
                  <span>{chip.name}</span>
                  <button
                    onClick={() => toggleCatalogSet(chip.id)}
                    className="text-slate-400 hover:text-rose-400 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Main 2-Pane Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {/* LEFT: Multi-select Catalog Sets */}
          <div className="md:col-span-5 flex flex-col min-h-0">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs bg-slate-50 dark:bg-slate-950/40">
              <span className="font-semibold">
                {query.trim()
                  ? 'Search results (all domains)'
                  : `${DOMAINS.find((d) => d.id === domain)?.label} — check one or more`}
              </span>
              <span className="text-slate-500">
                {domain === 'custom' && !query.trim()
                  ? (tab === 'bands' ? customBandSets : customMarkerSets).length
                  : visibleCatalog.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {domain === 'custom' && !query.trim() ? (
                (tab === 'bands' ? customBandSets : customMarkerSets).length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No custom sets saved yet. Click &ldquo;+ Save as Custom&rdquo; below.
                  </p>
                ) : (
                  (tab === 'bands' ? customBandSets : customMarkerSets).map((c) => {
                    const checked = checkedIds.has(c.id);
                    return (
                      <div
                        key={c.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border ${
                          checked
                            ? 'border-sky-500/60 bg-sky-500/10'
                            : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCatalogSet(c.id)}
                            className="accent-sky-500"
                          />
                          <span className="text-xs font-medium truncate">{c.name}</span>
                        </label>
                        <button
                          onClick={() =>
                            tab === 'bands' ? onDeleteCustomBandSet(c.id) : onDeleteCustomMarkerSet(c.id)
                          }
                          className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                          title="Delete custom set"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )
              ) : (
                visibleCatalog.map((rf) => {
                  const checked = checkedIds.has(rf.id);
                  return (
                    <label
                      key={rf.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'border-sky-500/60 bg-sky-500/10'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCatalogSet(rf.id)}
                          className="accent-sky-500 shrink-0"
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: rf.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{rf.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {rangeLabel(rf.startHz, rf.stopHz)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        {rf.channels.length} {tab === 'bands' ? 'ch' : 'mk'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/40">
              <button
                onClick={() => (tab === 'bands' ? onBandsChange([]) : onMarkersChange([]))}
                className="text-xs px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Clear all
              </button>
              <button
                onClick={saveCurrentAsCustom}
                className="text-xs px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                + Save active as Custom
              </button>
            </div>
          </div>

          {/* RIGHT: Active Inspector */}
          <div className="md:col-span-7 flex flex-col min-h-0">
            {tab === 'bands' ? (
              <>
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs bg-slate-50 dark:bg-slate-950/40">
                  <span className="font-semibold">Active bands &amp; channel inspector</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={addCustomBand}
                      className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      + Custom band
                    </button>
                    <button
                      onClick={onFitSweepToBands}
                      disabled={!bands.some((b) => b.enabled)}
                      className="px-2 py-0.5 rounded bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer"
                    >
                      Fit Sweep (+15%)
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {bands.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-12">
                      Check one or more band sets on the left or click &ldquo;+ Custom band&rdquo;.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {bands.map((b) => (
                          <button
                            key={b.id}
                            onClick={() => setSelectedBandId(b.id)}
                            className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                              b.id === selectedBandId
                                ? 'border-sky-500 bg-sky-500/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
                            <span>{b.name}</span>
                          </button>
                        ))}
                      </div>

                      {selectedBand && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div>
                              <label className="block text-[11px] text-slate-500 mb-1">Band name</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={selectedBand.color}
                                  onChange={(e) =>
                                    updateSelectedBand({
                                      color: e.target.value,
                                      channels: selectedBand.channels.map((c) => ({
                                        ...c,
                                        color: e.target.value,
                                      })),
                                    })
                                  }
                                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                                />
                                <input
                                  value={selectedBand.name}
                                  onChange={(e) => updateSelectedBand({ name: e.target.value })}
                                  className="flex-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                                <button
                                  onClick={() => onBandsChange(bands.filter((b) => b.id !== selectedBand.id))}
                                  className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                                  title="Remove band"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] text-slate-500 mb-1">Start</label>
                                <FreqInput
                                  hz={selectedBand.startHz}
                                  onChange={(v) => updateSelectedBand({ startHz: v })}
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-500 mb-1">Stop</label>
                                <FreqInput
                                  hz={selectedBand.stopHz}
                                  onChange={(v) => updateSelectedBand({ stopHz: v })}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold">Channels in this band</span>
                              <button
                                onClick={() => updateSelectedBand({ channels: [] })}
                                className="text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                              >
                                Clear channels
                              </button>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 max-h-44 overflow-y-auto">
                              {selectedBand.channels.map((ch, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1 text-xs"
                                >
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={ch.enabled}
                                      onChange={(e) =>
                                        updateSelectedBand({
                                          channels: selectedBand.channels.map((c, j) =>
                                            j === idx ? { ...c, enabled: e.target.checked } : c
                                          ),
                                        })
                                      }
                                      className="accent-sky-500"
                                    />
                                    <span className="font-semibold w-16">{ch.label}</span>
                                  </div>
                                  <span className="font-mono text-slate-500">
                                    {formatFreqShort(ch.freqHz)}
                                  </span>
                                  <button
                                    onClick={() =>
                                      updateSelectedBand({
                                        channels: selectedBand.channels.filter((_, j) => j !== idx),
                                      })
                                    }
                                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                value={newChLabel}
                                onChange={(e) => setNewChLabel(e.target.value)}
                                placeholder="Label"
                                className="w-20 px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                              <FreqInput hz={newChHz} onChange={setNewChHz} className="flex-1" />
                              <button
                                onClick={() => {
                                  if (newChHz <= 0) return;
                                  updateSelectedBand({
                                    channels: [
                                      ...selectedBand.channels,
                                      {
                                        label: newChLabel.trim() || `Ch${selectedBand.channels.length + 1}`,
                                        freqHz: newChHz,
                                        color: selectedBand.color,
                                        enabled: true,
                                      },
                                    ],
                                  });
                                  setNewChLabel('');
                                }}
                                className="px-2.5 py-1 text-xs rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-sky-600 hover:text-white cursor-pointer flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" /> Add
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs bg-slate-50 dark:bg-slate-950/40">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showBands}
                      onChange={(e) => onShowBandsChange(e.target.checked)}
                      className="accent-sky-500"
                    />
                    Draw bands on charts
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showChannels}
                      onChange={(e) => onShowChannelsChange(e.target.checked)}
                      className="accent-sky-500"
                    />
                    Draw band channel markers
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs bg-slate-50 dark:bg-slate-950/40">
                  <span className="font-semibold">Active standalone markers</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => markers[0] && snapMarkerToMinSwr(markers[0].id)}
                      disabled={!markers.length || !points.length}
                      className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                    >
                      M1 → Min SWR
                    </button>
                    <button
                      onClick={spreadMarkers}
                      disabled={!markers.length || points.length < 2}
                      className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                    >
                      Spread
                    </button>
                    <button
                      onClick={addStandaloneMarker}
                      className="px-2 py-0.5 rounded bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
                    >
                      + Add marker
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {markers.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-12">
                      0 standalone markers active. Check one or more sets on the left or click &ldquo;+ Add marker&rdquo;.
                    </p>
                  ) : (
                    markers.map((m, idx) => {
                      const pt =
                        points.length && m.freqHz >= points[0].freq && m.freqHz <= points[points.length - 1].freq
                          ? findNearestPoint(points, m.freqHz)
                          : null;
                      return (
                        <div
                          key={m.id}
                          className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs"
                        >
                          <span className="font-mono text-slate-500 w-6">M{idx + 1}</span>
                          <input
                            type="color"
                            value={m.color}
                            onChange={(e) =>
                              onMarkersChange(
                                markers.map((x) => (x.id === m.id ? { ...x, color: e.target.value } : x))
                              )
                            }
                            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent shrink-0"
                          />
                          <input
                            value={m.name}
                            onChange={(e) =>
                              onMarkersChange(
                                markers.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x))
                              )
                            }
                            className="w-20 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <FreqInput
                            hz={m.freqHz}
                            onChange={(hz) =>
                              onMarkersChange(markers.map((x) => (x.id === m.id ? { ...x, freqHz: hz } : x)))
                            }
                            className="flex-1"
                          />
                          <button
                            onClick={() => snapMarkerToMinSwr(m.id)}
                            className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] hover:border-sky-500 cursor-pointer"
                            title="Snap to min SWR"
                          >
                            ↓Min
                          </button>
                          <span className="font-mono text-[11px] text-slate-500 w-28 text-right hidden sm:inline">
                            {pt ? `SWR ${s11ToSwr(pt.s11).toFixed(2)} · ${sToLogMagDb(pt.s11).toFixed(1)}dB` : 'out'}
                          </span>
                          <button
                            onClick={() => onMarkersChange(markers.filter((x) => x.id !== m.id))}
                            className="text-slate-400 hover:text-rose-400 px-1 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        </>
        )}

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
