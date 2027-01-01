import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  PlusCircle,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  DEFAULT_TURNSTILE_SITEKEY,
  TYPE_LABELS,
  fetchCommunityCatalog,
  submitCommunityMeasurement,
  type AdapterType,
  type AntennaCategory,
  type AntennaConnector,
  type AntennaPolarization,
  type AntennaType,
  type CalQuality,
  type CommunityAntenna,
  type CommunityBrand,
  type MountEnv,
  type QualityGrade,
  type SubmitMeasurementResult,
} from '../api/communityDb';
import { cAbs, formatFreqShort, s11ToSwr, type SweepPoint } from '../rf/math';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: 'dark' | 'light' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Turnstile')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load anti-bot verification script.'));
    document.head.appendChild(script);
  });
}

interface ShareToCommunityModalProps {
  open: boolean;
  points: SweepPoint[];
  sourceLabel: string;
  vnaModel: string;
  vnaFirmware?: string;
  activeBandNames: string[];
  initialNotes?: string;
  initialVariant?: {
    connector?: string;
    polarization?: string;
    lengthMm?: number | null;
  };
  dark: boolean;
  onClose: () => void;
  onSubmitted?: (result: SubmitMeasurementResult) => void;
}

const CONNECTORS: AntennaConnector[] = ['SMA', 'RP-SMA', 'uFL', 'MMCX', 'BNC', 'N-Type', 'PL-259', 'TNC', 'other'];
const POLARIZATIONS: AntennaPolarization[] = ['RHCP', 'LHCP', 'linear', 'other'];

function mapConnectorToCommunity(val?: string): AntennaConnector {
  if (!val) return 'SMA';
  if ((CONNECTORS as string[]).includes(val)) return val as AntennaConnector;
  return 'other';
}

function mapPolToCommunity(val?: string): AntennaPolarization {
  if (!val) return 'LHCP';
  if (val.toLowerCase() === 'linear') return 'linear';
  if (val === 'RHCP' || val === 'LHCP') return val;
  return 'other';
}

export const ShareToCommunityModal: React.FC<ShareToCommunityModalProps> = ({
  open,
  points,
  sourceLabel,
  vnaModel,
  vnaFirmware,
  activeBandNames,
  initialNotes = '',
  initialVariant,
  dark,
  onClose,
  onSubmitted,
}) => {
  const [brands, setBrands] = useState<CommunityBrand[]>([]);
  const [antennas, setAntennas] = useState<CommunityAntenna[]>([]);
  const [sitekey, setSitekey] = useState<string>(DEFAULT_TURNSTILE_SITEKEY);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [selectedAntennaId, setSelectedAntennaId] = useState<string>('');

  // New model proposal fields
  const [newBrand, setNewBrand] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newCategory, setNewCategory] = useState<AntennaCategory>('fpv_video');
  const [newType, setNewType] = useState<AntennaType>('omni');
  const [newPol, setNewPol] = useState<AntennaPolarization>('LHCP');
  const [newConn, setNewConn] = useState<AntennaConnector>('SMA');
  const [newLengthInput, setNewLengthInput] = useState('');

  // Setup metadata
  const [calQuality, setCalQuality] = useState<CalQuality>('sol_connector');
  const [mountEnv, setMountEnv] = useState<MountEnv>('free_space');
  const [adapterType, setAdapterType] = useState<AdapterType>('direct');
  const [contributor, setContributor] = useState(() => {
    try {
      return localStorage.getItem('webvna_contributor') || '';
    } catch {
      return '';
    }
  });
  const [notes, setNotes] = useState(initialNotes);
  const [licenseAgreed, setLicenseAgreed] = useState(false);

  // Turnstile & submission state
  const turnstileBoxRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitMeasurementResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setSubmitError(null);
    setNotes(initialNotes);
    if (initialVariant) {
      if (initialVariant.connector) setNewConn(mapConnectorToCommunity(initialVariant.connector));
      if (initialVariant.polarization) setNewPol(mapPolToCommunity(initialVariant.polarization));
      setNewLengthInput(initialVariant.lengthMm ? String(initialVariant.lengthMm) : '');
    } else {
      setNewLengthInput('');
    }
    setLoadingCatalog(true);
    setCatalogError(null);
    fetchCommunityCatalog()
      .then((res) => {
        setBrands(res.brands);
        setAntennas(res.antennas);
        if (res.turnstileSitekey) setSitekey(res.turnstileSitekey);
      })
      .catch((e) => setCatalogError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoadingCatalog(false));
  }, [open, initialNotes]);

  // Mount explicit Turnstile widget only while modal is open and before success
  useEffect(() => {
    if (!open || result) return;
    let cancelled = false;
    setTurnstileToken('');
    setTurnstileError(null);

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !turnstileBoxRef.current || !window.turnstile) return;
        turnstileBoxRef.current.innerHTML = '';
        widgetIdRef.current = window.turnstile.render(turnstileBoxRef.current, {
          sitekey,
          action: 'submit_antenna',
          theme: dark ? 'dark' : 'light',
          callback: (token) => {
            setTurnstileToken(token);
            setTurnstileError(null);
          },
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': () => {
            setTurnstileToken('');
            setTurnstileError('Anti-bot check failed to initialize. Check your internet connection.');
          },
        });
      })
      .catch((e) => {
        if (!cancelled) setTurnstileError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [open, result, sitekey, dark]);

  // Client-side RF preview & quality grade estimate
  const preview = useMemo(() => {
    if (!points.length) {
      return {
        valid: false,
        reason: 'No sweep points available.',
        minSwr: 0,
        minSwrHz: 0,
        maxMag: 0,
        grade: 'C' as QualityGrade,
        isDemo: false,
      };
    }
    const isDemo = sourceLabel.toLowerCase().startsWith('demo:');
    let minSwr = Infinity;
    let maxSwr = 0;
    let minSwrHz = points[0].freq;
    let maxMag = 0;
    for (const p of points) {
      const m = cAbs(p.s11);
      if (m > maxMag) maxMag = m;
      const s = s11ToSwr(p.s11);
      if (s < minSwr) {
        minSwr = s;
        minSwrHz = p.freq;
      }
      if (s > maxSwr) maxSwr = s;
    }

    let reason: string | null = null;
    if (isDemo) reason = 'Demo sweep cannot be shared — connect your VNA or import a real .s1p sweep.';
    else if (points.length < 51) reason = `Sweep has only ${points.length} points (minimum 51).`;
    else if (maxMag > 1.15) reason = `Unphysical S11 (|Γ|=${maxMag.toFixed(2)}). Please recalibrate your VNA.`;
    else if (maxSwr < 1.04) reason = 'SWR < 1.04 everywhere — looks like a 50 Ω load, not an antenna.';
    else if (minSwr > 18) reason = 'SWR > 18 everywhere — looks like an open/disconnected port.';

    let grade: QualityGrade;
    if (
      calQuality === 'sol_connector' &&
      mountEnv !== 'handheld' &&
      adapterType !== 'pigtail' &&
      maxMag <= 1.02 &&
      points.length >= 101
    ) {
      grade = 'A';
    } else if (calQuality !== 'uncalibrated' && mountEnv !== 'handheld' && maxMag <= 1.05) {
      grade = 'B';
    } else {
      grade = 'C';
    }

    return { valid: !reason, reason, minSwr, minSwrHz, maxMag, grade, isDemo };
  }, [points, sourceLabel, calQuality, mountEnv, adapterType]);

  const filteredAntennas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return antennas.filter((a) => {
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      if (!q) return true;
      return `${a.brand_name} ${a.model} ${a.connector} ${a.polarization} ${
        a.length_mm ? `${a.length_mm}mm` : ''
      } ${a.target_bands.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [antennas, catFilter, search]);

  if (!open) return null;

  const canSubmit =
    preview.valid &&
    licenseAgreed &&
    Boolean(turnstileToken) &&
    !submitting &&
    (mode === 'existing'
      ? Boolean(selectedAntennaId)
      : newBrand.trim().length >= 2 && newModel.trim().length >= 2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      try {
        localStorage.setItem('webvna_contributor', contributor.trim());
      } catch {
        // ignore
      }

      const compactPoints: [number, number, number][] = points.map((p) => [
        Math.round(p.freq),
        Math.round(p.s11.re * 1e5) / 1e5,
        Math.round(p.s11.im * 1e5) / 1e5,
      ]);

      const res = await submitCommunityMeasurement({
        turnstileToken,
        antennaId: mode === 'existing' ? selectedAntennaId : undefined,
        newAntenna:
          mode === 'new'
            ? {
                brandName: newBrand.trim(),
                model: newModel.trim(),
                category: newCategory,
                antennaType: newType,
                polarization: newPol,
                connector: newConn,
                lengthMm: (() => {
                  const n = parseFloat(newLengthInput.replace(',', '.'));
                  return Number.isFinite(n) && n >= 1 && n <= 10000 ? Math.round(n) : null;
                })(),
                targetBands: activeBandNames.length ? activeBandNames : ['Custom / General'],
              }
            : undefined,
        vnaModel: vnaModel || 'VNA / Touchstone',
        vnaFirmware,
        calQuality,
        mountEnv,
        adapterType,
        contributor: contributor.trim() || undefined,
        notes: notes.trim() || undefined,
        licenseAgreed: true,
        points: compactPoints,
      });

      setResult(res);
      onSubmitted?.(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
      setTurnstileToken('');
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.reset(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CloudUpload className="w-5 h-5 text-sky-500" />
            <div>
              <h2 className="text-sm font-bold">Share Sweep to Community Antenna DB</h2>
              <p className="text-[11px] text-slate-500">
                Help build open, real-world VNA benchmarks — anonymous, no account required.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-emerald-400">
                  {result.isNewModel ? 'Submitted for Moderation Review!' : 'Published to Community DB!'}
                </div>
                <p className="text-xs text-slate-300">{result.message}</p>
                <div className="text-xs font-mono text-slate-400 pt-1">
                  Quality Grade <strong>{result.qualityGrade}</strong> · Min SWR{' '}
                  <strong>{result.minSwr.toFixed(2)}</strong> @ {formatFreqShort(result.minSwrHz)}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <a
                href={`https://webvna.app/antennas/${result.antennaId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg text-xs font-semibold border border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 inline-flex items-center gap-1.5"
              >
                View in Public Catalog <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
            {/* Sweep Preview & Estimated Grade */}
            <div
              className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                preview.valid
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {sourceLabel} · <span className="font-mono text-sky-400">{vnaModel}</span>
                </div>
                {points.length > 0 && (
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {formatFreqShort(points[0].freq)} – {formatFreqShort(points[points.length - 1].freq)} ·{' '}
                    {points.length} pts · Min SWR {preview.minSwr.toFixed(2)} @{' '}
                    {formatFreqShort(preview.minSwrHz)}
                  </div>
                )}
                {!preview.valid && (
                  <div className="text-rose-400 font-medium mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {preview.reason}
                  </div>
                )}
              </div>
              {preview.valid && (
                <div
                  className={`px-2.5 py-1 rounded-lg border font-bold text-xs ${
                    preview.grade === 'A'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                      : preview.grade === 'B'
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-400'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                  }`}
                >
                  Est. Grade {preview.grade}
                </div>
              )}
            </div>

            {/* Step 1: Antenna Model Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                  1. Antenna Model
                </label>
                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMode('existing')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      mode === 'existing' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Existing Model ({antennas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('new')}
                    className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                      mode === 'new' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <PlusCircle className="w-3 h-3" /> Propose New
                  </button>
                </div>
              </div>

              {mode === 'existing' ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search brand or model (e.g. Momoda, Singularity, Lollipop, SRH771)..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-sky-500"
                      />
                    </div>
                    <select
                      value={catFilter}
                      onChange={(e) => setCatFilter(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="all">All Categories</option>
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {catalogError ? (
                    <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400">
                      {catalogError}
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800/70">
                      {loadingCatalog ? (
                        <div className="p-4 text-center text-slate-500">Loading catalog…</div>
                      ) : filteredAntennas.length === 0 ? (
                        <div className="p-4 text-center text-slate-500">
                          No matching model — switch to{' '}
                          <button
                            type="button"
                            onClick={() => setMode('new')}
                            className="text-sky-400 underline cursor-pointer"
                          >
                            Propose New
                          </button>
                          .
                        </div>
                      ) : (
                        filteredAntennas.map((a) => {
                          const active = selectedAntennaId === a.id;
                          return (
                            <button
                              type="button"
                              key={a.id}
                              onClick={() => setSelectedAntennaId(a.id)}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-sky-500/15 text-sky-300'
                                  : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="font-semibold">{a.brand_name}</span>{' '}
                                <span>{a.model}</span>
                                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                  {a.polarization} · {a.connector}
                                  {a.length_mm ? ` · ${a.length_mm}mm` : ''}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {a.sample_count > 0 ? `n=${a.sample_count}` : '0 sweeps'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                  {selectedAntennaId && (() => {
                    const sel = antennas.find((x) => x.id === selectedAntennaId);
                    if (!sel) return null;
                    return (
                      <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                        <span>Different length, connector, or polarization?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNewBrand(sel.brand_name);
                            setNewModel(sel.model);
                            setNewCategory(sel.category);
                            setNewType(sel.antenna_type);
                            setNewPol(
                              initialVariant?.polarization
                                ? mapPolToCommunity(initialVariant.polarization)
                                : sel.polarization
                            );
                            setNewConn(
                              initialVariant?.connector
                                ? mapConnectorToCommunity(initialVariant.connector)
                                : sel.connector
                            );
                            setNewLengthInput(
                              initialVariant?.lengthMm
                                ? String(initialVariant.lengthMm)
                                : sel.length_mm
                                  ? String(sel.length_mm)
                                  : ''
                            );
                            setMode('new');
                          }}
                          className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
                        >
                          Propose as New Variant →
                        </button>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Brand / Manufacturer *</label>
                    <input
                      list="webvna-brand-suggestions"
                      value={newBrand}
                      onChange={(e) => setNewBrand(e.target.value)}
                      placeholder="e.g. TrueRC, Foxeer, DIY"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <datalist id="webvna-brand-suggestions">
                      {brands.map((b) => (
                        <option key={b.id} value={b.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Model Name *</label>
                    <input
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      placeholder="e.g. Singularity 5.8 Stubby"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Use Case / Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as AntennaCategory)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Antenna Type</label>
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as AntennaType)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {Object.entries(TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Polarization</label>
                    <select
                      value={newPol}
                      onChange={(e) => setNewPol(e.target.value as AntennaPolarization)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {POLARIZATIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Connector</label>
                    <select
                      value={newConn}
                      onChange={(e) => setNewConn(e.target.value as AntennaConnector)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {CONNECTORS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Length in mm (optional — distinguishes stubby / standard / long variants)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      step={1}
                      value={newLengthInput}
                      onChange={(e) => setNewLengthInput(e.target.value)}
                      placeholder="e.g. 40, 85, 150, 170"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <p className="sm:col-span-2 text-[11px] text-amber-400">
                    New models enter a quick moderation queue before appearing publicly to prevent duplicate names.
                  </p>
                </div>
              )}
            </div>

            {/* Step 2: Measurement Setup */}
            <div className="space-y-2.5">
              <label className="block font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                2. Measurement Setup (determines Quality Grade A / B / C)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Calibration</div>
                  <select
                    value={calQuality}
                    onChange={(e) => setCalQuality(e.target.value as CalQuality)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="sol_connector">SOL at antenna connector</option>
                    <option value="sol_vna">SOL on VNA port (+ adapter)</option>
                    <option value="uncalibrated">Uncalibrated / factory</option>
                  </select>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Environment</div>
                  <select
                    value={mountEnv}
                    onChange={(e) => setMountEnv(e.target.value as MountEnv)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="free_space">Free space (stand / desk)</option>
                    <option value="mounted">Mounted on drone / radio</option>
                    <option value="handheld">Handheld</option>
                  </select>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Connection</div>
                  <select
                    value={adapterType}
                    onChange={(e) => setAdapterType(e.target.value as AdapterType)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="direct">Direct SMA / N / BNC</option>
                    <option value="adapter">SMA / RP-SMA Adapter</option>
                    <option value="pigtail">uFL / MMCX Pigtail</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 3: Optional Callsign & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Callsign / Nickname (optional, public)
                </label>
                <input
                  value={contributor}
                  onChange={(e) => setContributor(e.target.value)}
                  maxLength={32}
                  placeholder="e.g. OK1ABC or Anonymous"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Bench Note (optional)
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={240}
                  placeholder="e.g. Brand new batch 2026, 15cm stubby"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            {/* License + Turnstile */}
            <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={licenseAgreed}
                  onChange={(e) => setLicenseAgreed(e.target.checked)}
                  className="mt-0.5 accent-sky-500"
                />
                <span className="text-[11px] text-slate-400">
                  I agree to publish this S11 sweep anonymously under{' '}
                  <strong>CC0 Public Domain</strong> for the WebVNA Community Antenna Database.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div ref={turnstileBoxRef} />
                  {turnstileError && (
                    <div className="text-[11px] text-rose-400 mt-1">{turnstileError}</div>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="px-4 py-2 rounded-lg font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {submitting ? 'Submitting…' : 'Publish Sweep'}
                  </button>
                </div>
              </div>

              {submitError && (
                <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 font-medium">
                  {submitError}
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
