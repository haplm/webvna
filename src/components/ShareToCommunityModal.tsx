import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  PlusCircle,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  DEFAULT_TURNSTILE_SITEKEY,
  TYPE_LABELS,
  deleteCommunityMeasurement,
  fetchCommunityCatalog,
  fetchCommunityMeasurementStatus,
  submitCommunityMeasurement,
  updateCommunityMeasurement,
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
import { matchAntennaSpecPreset, type AntennaSpec } from '../rf/antennaSpec';
import type { AntennaTaxonomy } from '../rf/taxonomy';
import type { CommunityLink } from '../storage/antennaDb';
import { AntennaSpecEditor } from './AntennaSpecEditor';
import { AiHelpTrigger } from './AiHelpTrigger';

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
  initialSpec?: AntennaSpec;
  initialTaxonomy?: AntennaTaxonomy;
  existingCommunity?: CommunityLink;
  /** Optional count of remaining unshared saved antennas + handler to jump to the next one after publishing. */
  remainingUnsharedCount?: number;
  onShareNextUnshared?: () => void;
  dark: boolean;
  onClose: () => void;
  onSubmitted?: (result: SubmitMeasurementResult) => void;
  onCommunityLinkChange?: (link: CommunityLink | undefined) => void;
}

const CONNECTORS: AntennaConnector[] = [
  'SMA',
  'SMA-M',
  'SMA-F',
  'RP-SMA',
  'uFL',
  'MMCX',
  'BNC',
  'N-Type',
  'PL-259',
  'TNC',
  'other',
];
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

const STOP_TOKENS = new Set([
  'ghz',
  'mhz',
  'khz',
  'sma',
  'rp',
  'ufl',
  'mmcx',
  'bnc',
  'rhcp',
  'lhcp',
  'linear',
  'mm',
  'cm',
  'demo',
  'live',
  'antenna',
  'fpv',
  '5.8',
  '5.8g',
  '58',
]);

function normalizeModelTokens(text: string): string[] {
  return text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/#\w+/g, ' ')
    .replace(/\+/g, ' plus ')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .filter((t) => t.length >= 1 && !STOP_TOKENS.has(t));
}

function scoreCatalogMatch(
  a: CommunityAntenna,
  sourceTokens: string[],
  variant?: { connector?: string; polarization?: string; lengthMm?: number | null }
): number {
  if (!sourceTokens.length) return 0;
  const brandTokens = normalizeModelTokens(a.brand_name);
  const modelTokens = normalizeModelTokens(a.model);
  const hayTokens = new Set([...brandTokens, ...modelTokens]);
  const hayStr = `${a.brand_name} ${a.model}`.toLowerCase().replace(/\+/g, ' plus ');

  let hits = 0;
  for (const tok of sourceTokens) {
    if (hayTokens.has(tok) || (tok.length >= 3 && hayStr.includes(tok))) {
      hits++;
    }
  }
  if (hits === 0) return 0;

  // Brand alignment: check if the first source token matches the catalog brand
  const firstSrc = sourceTokens[0];
  const brandMatched =
    brandTokens.includes(firstSrc) ||
    a.brand_name.toLowerCase().includes(firstSrc) ||
    sourceTokens.some((t) => t.length >= 3 && brandTokens.includes(t));

  let score = (hits / sourceTokens.length) * 12;
  if (brandMatched) score += 4;
  else score -= 3; // strongly discourage cross-brand false matches like VAS V2 -> SpeedyBee V2

  // Model-specific token overlap (excluding brand)
  const nonBrandSource = sourceTokens.filter((t) => !brandTokens.includes(t));
  const modelHits = nonBrandSource.filter((t) => modelTokens.includes(t)).length;
  if (nonBrandSource.length > 0 && modelHits === 0) {
    score -= 4;
  }

  if (variant?.polarization && a.polarization.toLowerCase() === variant.polarization.toLowerCase()) {
    score += 2.5;
  }
  if (variant?.connector && a.connector.toLowerCase() === variant.connector.toLowerCase()) {
    score += 1.5;
  }
  if (variant?.lengthMm && a.length_mm && Math.abs(variant.lengthMm - a.length_mm) <= 15) {
    score += 1.5;
  }
  return score;
}

function findBestCatalogMatch(
  catalog: CommunityAntenna[],
  sourceLabel: string,
  variant?: { connector?: string; polarization?: string; lengthMm?: number | null }
): CommunityAntenna | null {
  const sourceTokens = normalizeModelTokens(sourceLabel);
  if (!sourceTokens.length) return null;

  let best: CommunityAntenna | null = null;
  let bestScore = 0;
  for (const a of catalog) {
    const score = scoreCatalogMatch(a, sourceTokens, variant);
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return bestScore >= 11 ? best : null;
}

function splitBrandAndModel(
  sourceLabel: string,
  knownBrands: CommunityBrand[]
): { brand: string; model: string } {
  const cleaned = sourceLabel
    .replace(/\([^)]*\)/g, ' ')
    .replace(/#\w+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return { brand: '', model: '' };
  const lower = cleaned.toLowerCase();
  for (const b of knownBrands) {
    const bn = b.name.toLowerCase();
    const shortBn = bn.split(/\s+/)[0];
    if (lower.startsWith(bn + ' ')) {
      return { brand: b.name, model: cleaned.slice(b.name.length).trim() };
    }
    if (shortBn.length >= 3 && lower.startsWith(shortBn + ' ')) {
      return { brand: b.name, model: cleaned.slice(shortBn.length).trim() };
    }
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return { brand: parts[0], model: parts.slice(1).join(' ') };
  }
  return { brand: '', model: cleaned };
}

function inferCategoryFromTaxonomy(tax?: AntennaTaxonomy): AntennaCategory {
  if (!tax) return 'fpv_video';
  if (tax.application === 'fpv_video') return 'fpv_video';
  if (tax.application === 'rc_control') return 'fpv_control';
  if (tax.domain === 'ham') return 'ham';
  if (tax.domain === 'free') return 'cb_pmr';
  if (tax.domain === 'iot') return 'lora_iot';
  if (tax.domain === 'wifi') return 'wifi_cell';
  if (tax.domain === 'rf') return 'aviation_sat';
  return 'other';
}

function inferTypeFromTaxonomy(tax?: AntennaTaxonomy): AntennaType {
  if (!tax?.formFactor) return 'omni';
  const ff = tax.formFactor;
  if (ff === 'patch') return 'patch';
  if (ff === 'helical') return 'helical';
  if (ff === 'dipole_t' || ff === 'wire_efhw') return 'dipole';
  if (ff === 'yagi') return 'yagi';
  if (ff === 'pcb_chip') return 'pcb';
  if (ff === 'whip_ht' || ff === 'telescopic' || ff === 'foldable' || ff === 'stubby') return 'whip';
  return 'omni';
}

const SHARE_PREFS_KEY = 'webvna_share_prefs_v1';
function loadSharePrefs(): {
  calQuality: CalQuality;
  mountEnv: MountEnv;
  adapterType: AdapterType;
  licenseAgreed: boolean;
} {
  try {
    const raw = localStorage.getItem(SHARE_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        calQuality: p.calQuality || 'sol_connector',
        mountEnv: p.mountEnv || 'free_space',
        adapterType: p.adapterType || 'direct',
        licenseAgreed: Boolean(p.licenseAgreed),
      };
    }
  } catch {
    // ignore
  }
  return {
    calQuality: 'sol_connector',
    mountEnv: 'free_space',
    adapterType: 'direct',
    licenseAgreed: false,
  };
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
  initialSpec,
  initialTaxonomy,
  existingCommunity,
  remainingUnsharedCount = 0,
  onShareNextUnshared,
  dark,
  onClose,
  onSubmitted,
  onCommunityLinkChange,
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

  // Setup metadata (remembered across submissions in localStorage so bulk publishing is fast)
  const initialPrefs = useMemo(() => loadSharePrefs(), []);
  const [calQuality, setCalQuality] = useState<CalQuality>(initialPrefs.calQuality);
  const [mountEnv, setMountEnv] = useState<MountEnv>(initialPrefs.mountEnv);
  const [adapterType, setAdapterType] = useState<AdapterType>(initialPrefs.adapterType);
  const [contributor, setContributor] = useState(() => {
    try {
      return localStorage.getItem('webvna_contributor') || '';
    } catch {
      return '';
    }
  });
  const [notes, setNotes] = useState(initialNotes);
  const [spec, setSpec] = useState<AntennaSpec | undefined>(initialSpec);
  const [taxonomySuggestion, setTaxonomySuggestion] = useState('');
  const [userFlaggedDefect, setUserFlaggedDefect] = useState(false);
  const [licenseAgreed, setLicenseAgreed] = useState(initialPrefs.licenseAgreed);

  // Turnstile & submission state
  const turnstileBoxRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitMeasurementResult | null>(null);
  const [autoMatchedModel, setAutoMatchedModel] = useState<CommunityAntenna | null>(null);
  const [forceNewSubmit, setForceNewSubmit] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageMsg, setManageMsg] = useState<string | null>(null);

  const isManageMode = Boolean(existingCommunity) && !forceNewSubmit && !result;

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setSubmitError(null);
    setForceNewSubmit(false);
    setManageMsg(null);
    setAutoMatchedModel(null);
    setNotes(initialNotes);
    setSpec(initialSpec);
    setTaxonomySuggestion('');
    setUserFlaggedDefect(false);
    setNewCategory(inferCategoryFromTaxonomy(initialTaxonomy));
    setNewType(inferTypeFromTaxonomy(initialTaxonomy));
    setSelectedAntennaId('');
    setSearch('');
    if (initialVariant) {
      if (initialVariant.connector) setNewConn(mapConnectorToCommunity(initialVariant.connector));
      if (initialVariant.polarization) setNewPol(mapPolToCommunity(initialVariant.polarization));
      setNewLengthInput(initialVariant.lengthMm ? String(initialVariant.lengthMm) : '');
    } else {
      setNewLengthInput('');
    }

    // Sync existing community link status (handles admin approval or canonical model merge!)
    if (existingCommunity?.measurementId) {
      fetchCommunityMeasurementStatus(existingCommunity.measurementId)
        .then((st) => {
          if (
            st.antennaId !== existingCommunity.antennaId ||
            st.antennaSlug !== existingCommunity.antennaSlug ||
            st.status !== existingCommunity.status
          ) {
            onCommunityLinkChange?.({
              ...existingCommunity,
              antennaId: st.antennaId,
              antennaSlug: st.antennaSlug || existingCommunity.antennaSlug,
              status: st.status,
            });
          }
        })
        .catch(() => {
          // ignore if offline or older API before 0006 deployment
        });
    }

    setLoadingCatalog(true);
    setCatalogError(null);
    fetchCommunityCatalog()
      .then((res) => {
        setBrands(res.brands);
        setAntennas(res.antennas);
        if (res.turnstileSitekey) setSitekey(res.turnstileSitekey);
        // Auto-prefill Propose New Model fields from sourceLabel + catalog brands
        const split = splitBrandAndModel(sourceLabel, res.brands);
        setNewBrand(split.brand);
        setNewModel(split.model);

        if (existingCommunity?.antennaId) {
          setSelectedAntennaId(existingCommunity.antennaId);
          setMode('existing');
        } else {
          const matched = findBestCatalogMatch(res.antennas, sourceLabel, initialVariant);
          if (matched) {
            setSelectedAntennaId(matched.id);
            setAutoMatchedModel(matched);
            setMode('existing');
          } else {
            setMode('existing');
          }
        }
      })
      .catch((e) => setCatalogError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoadingCatalog(false));
  }, [open, sourceLabel, initialNotes, existingCommunity?.measurementId]);

  // Mount explicit Turnstile widget only while modal is open in submit mode
  useEffect(() => {
    if (!open || result || isManageMode) return;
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
  }, [open, result, isManageMode, sitekey, dark]);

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

  const sourceTokens = useMemo(() => normalizeModelTokens(sourceLabel), [sourceLabel]);

  const filteredAntennas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return antennas
      .filter((a) => {
        if (catFilter !== 'all' && a.category !== catFilter) return false;
        if (!q) return true;
        return `${a.brand_name} ${a.model} ${a.connector} ${a.polarization} ${
          a.length_mm ? `${a.length_mm}mm` : ''
        } ${a.target_bands.join(' ')}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (a.id === selectedAntennaId) return -1;
        if (b.id === selectedAntennaId) return 1;
        const sa = scoreCatalogMatch(a, sourceTokens, initialVariant);
        const sb = scoreCatalogMatch(b, sourceTokens, initialVariant);
        if (Math.abs(sb - sa) > 0.25) return sb - sa;
        return b.sample_count - a.sample_count;
      });
  }, [antennas, catFilter, search, selectedAntennaId, sourceTokens, initialVariant]);

  const selectedAntenna = useMemo(
    () => (mode === 'existing' ? antennas.find((a) => a.id === selectedAntennaId) ?? null : null),
    [antennas, mode, selectedAntennaId]
  );

  // Client-side Spec & Community Baseline Compliance Check (mirrors server-side QC check)
  const specCheck = useMemo(() => {
    const reasons: string[] = [];
    let severity = 0; // 0 = ok/unknown, 1 = marginal, 2 = out_of_spec
    if (!preview.valid || points.length < 5) {
      return { status: 'unknown' as const, reasons };
    }

    const activeName = mode === 'new' ? `${newBrand} ${newModel}`.trim() || sourceLabel : sourceLabel;
    const effectiveSpec =
      spec ?? selectedAntenna?.spec ?? matchAntennaSpecPreset(activeName)?.spec ?? null;

    const bwMinMhz = effectiveSpec?.bandwidth?.minMhz ?? null;
    const bwMaxMhz = effectiveSpec?.bandwidth?.maxMhz ?? null;
    const specMaxSwr = effectiveSpec?.bandwidth?.specMaxSwr ?? null;

    if (bwMinMhz != null && bwMaxMhz != null && bwMaxMhz > bwMinMhz) {
      const f0 = bwMinMhz * 1e6;
      const f1 = bwMaxMhz * 1e6;
      const inBandSwrs: number[] = [];
      for (const pt of points) {
        if (pt.freq >= f0 && pt.freq <= f1) {
          inBandSwrs.push(s11ToSwr(pt.s11));
        }
      }
      if (inBandSwrs.length >= 5) {
        const minInBand = Math.min(...inBandSwrs);
        const target = specMaxSwr && specMaxSwr > 1.05 ? specMaxSwr : 1.5;
        const pctUnderTarget = (inBandSwrs.filter((s) => s <= target).length / inBandSwrs.length) * 100;
        const pctUnder20 = (inBandSwrs.filter((s) => s <= 2.0).length / inBandSwrs.length) * 100;

        if (minInBand > target + 0.35) {
          severity = Math.max(severity, 2);
          reasons.push(
            `Best in-band SWR (${minInBand.toFixed(2)}) far exceeds spec ≤ ${target.toFixed(2)} across ${bwMinMhz}–${bwMaxMhz} MHz.`
          );
        } else if (minInBand > target + 0.08 && pctUnderTarget === 0) {
          severity = Math.max(severity, 2);
          reasons.push(
            `Sweep never reaches spec SWR ≤ ${target.toFixed(2)} in ${bwMinMhz}–${bwMaxMhz} MHz (best: ${minInBand.toFixed(2)}).`
          );
        } else if (pctUnderTarget < 25) {
          severity = Math.max(severity, 1);
          reasons.push(
            `Only ${Math.round(pctUnderTarget)}% of the spec band (${bwMinMhz}–${bwMaxMhz} MHz) is ≤ ${target.toFixed(2)} SWR.`
          );
        }

        if (pctUnder20 < 35) {
          severity = Math.max(severity, 2);
          reasons.push(
            `Only ${Math.round(pctUnder20)}% of ${bwMinMhz}–${bwMaxMhz} MHz stays below 2.0:1 SWR.`
          );
        } else if (pctUnder20 < 60) {
          severity = Math.max(severity, 1);
          reasons.push(
            `Narrow usable coverage: ${Math.round(pctUnder20)}% of ${bwMinMhz}–${bwMaxMhz} MHz is below 2.0:1 SWR.`
          );
        }

        const marginHz = Math.max(40e6, (f1 - f0) * 0.25);
        if (preview.minSwrHz < f0 - marginHz || preview.minSwrHz > f1 + marginHz) {
          severity = Math.max(severity, 2);
          reasons.push(
            `Resonance dip (${(preview.minSwrHz / 1e6).toFixed(1)} MHz) falls outside the spec band (${bwMinMhz}–${bwMaxMhz} MHz).`
          );
        }
      }
    }

    if (selectedAntenna && selectedAntenna.sample_count >= 2 && selectedAntenna.median_min_swr != null) {
      if (preview.minSwr > Math.max(1.85, selectedAntenna.median_min_swr + 0.45)) {
        severity = Math.max(severity, 2);
        reasons.push(
          `Min SWR (${preview.minSwr.toFixed(2)}) deviates sharply from the verified community median (${selectedAntenna.median_min_swr.toFixed(2)}).`
        );
      }
      if (selectedAntenna.median_min_swr_hz != null) {
        const shiftHz = Math.abs(preview.minSwrHz - selectedAntenna.median_min_swr_hz);
        const threshHz = Math.max(80e6, selectedAntenna.median_min_swr_hz * 0.04);
        if (shiftHz > threshHz) {
          severity = Math.max(severity, 1);
          reasons.push(
            `Resonance dip shifted by ${(shiftHz / 1e6).toFixed(0)} MHz compared to community median (${(selectedAntenna.median_min_swr_hz / 1e6).toFixed(1)} MHz).`
          );
        }
      }
    }

    if (severity === 0 && preview.minSwr > 2.5) {
      severity = 2;
      reasons.push(`Minimum SWR (${preview.minSwr.toFixed(2)}) exceeds 2.5:1 across the entire sweep.`);
    }

    return {
      status: (severity >= 2 ? 'out_of_spec' : severity === 1 ? 'marginal' : 'in_spec') as
        | 'in_spec'
        | 'marginal'
        | 'out_of_spec',
      reasons,
    };
  }, [preview, points, mode, newBrand, newModel, sourceLabel, spec, selectedAntenna]);

  if (!open) return null;

  const needsDefectConfirm = specCheck.status === 'out_of_spec' && !userFlaggedDefect;

  const canSubmit =
    preview.valid &&
    licenseAgreed &&
    !needsDefectConfirm &&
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
        localStorage.setItem(
          SHARE_PREFS_KEY,
          JSON.stringify({ calQuality, mountEnv, adapterType, licenseAgreed })
        );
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
                domain: initialTaxonomy?.domain,
                application: initialTaxonomy?.application,
                bandProfiles: initialTaxonomy?.bandProfiles,
                formFactor: initialTaxonomy?.formFactor,
              }
            : undefined,
        spec,
        taxonomySuggestion: taxonomySuggestion.trim() || undefined,
        vnaModel: vnaModel || 'VNA / Touchstone',
        vnaFirmware,
        calQuality,
        mountEnv,
        adapterType,
        contributor: contributor.trim() || undefined,
        notes: notes.trim() || undefined,
        variantPolarization: initialVariant?.polarization
          ? mapPolToCommunity(initialVariant.polarization)
          : undefined,
        variantConnector: initialVariant?.connector
          ? mapConnectorToCommunity(initialVariant.connector)
          : undefined,
        variantLengthMm:
          initialVariant?.lengthMm != null && initialVariant.lengthMm > 0
            ? Math.round(initialVariant.lengthMm)
            : undefined,
        userFlaggedDefect: userFlaggedDefect || undefined,
        licenseAgreed: true,
        points: compactPoints,
      });

      setResult(res);
      onCommunityLinkChange?.({
        antennaId: res.antennaId,
        antennaSlug: res.antennaSlug,
        measurementId: res.measurementId,
        manageToken: res.manageToken,
        status: res.status,
        publishedAt: new Date().toISOString(),
      });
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

  const handleUpdatePublished = async () => {
    if (!existingCommunity?.manageToken) return;
    setManageBusy(true);
    setSubmitError(null);
    setManageMsg(null);
    try {
      const res = await updateCommunityMeasurement(
        existingCommunity.measurementId,
        existingCommunity.manageToken,
        {
          notes: notes.trim(),
          contributor: contributor.trim(),
          spec,
        }
      );
      onCommunityLinkChange?.({
        ...existingCommunity,
        antennaId: res.antennaId,
        antennaSlug: res.antennaSlug || existingCommunity.antennaSlug,
        status: res.status,
      });
      setManageMsg(
        res.specQueued
          ? 'Updated! Notes saved and your spec proposal was queued for review.'
          : 'Updated published measurement without creating a duplicate!'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setManageBusy(false);
    }
  };

  const handleDeletePublished = async () => {
    if (!existingCommunity?.manageToken) return;
    if (!confirm('Remove this measurement from the public Community DB? Your local sweep stays intact.')) {
      return;
    }
    setManageBusy(true);
    setSubmitError(null);
    try {
      await deleteCommunityMeasurement(existingCommunity.measurementId, existingCommunity.manageToken);
      onCommunityLinkChange?.(undefined);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setManageBusy(false);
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
          <div className="flex items-center gap-1.5">
            <AiHelpTrigger
              size="xs"
              buttonLabel="Ask AI"
              title="Check Before Submitting with Your AI"
              summary="Unsure if your sweep is a calibration error or a factory defect? Paste one prompt into your AI."
              prompt={`Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet). I'm about to submit a VNA sweep:
- Antenna: ${mode === 'new' ? `${newBrand} ${newModel}`.trim() || sourceLabel : selectedAntenna ? `${selectedAntenna.brand_name} ${selectedAntenna.model}` : sourceLabel}
- Variant: ${[initialVariant?.polarization || newPol, initialVariant?.connector || newConn, initialVariant?.lengthMm ? `${initialVariant.lengthMm}mm` : null].filter(Boolean).join(' · ')}
- Measured min SWR: ${preview.valid ? `${preview.minSwr.toFixed(2)} @ ${(preview.minSwrHz / 1e6).toFixed(1)} MHz` : 'N/A'} (${calQuality} / ${mountEnv} / ${adapterType})
${specCheck.reasons.length ? `- Warnings shown:\n${specCheck.reasons.map((r) => `  • ${r}`).join('\n')}` : ''}

Does this look like a calibration/adapter mistake or a genuine factory defect compared to the spec and community median? If specs are missing, also return a WebVNA AntennaSpec JSON I can attach.`}
            />
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {result ? (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-emerald-400">
                  {result.isNewModel
                    ? 'Submitted for Moderation Review!'
                    : result.userFlaggedDefect || result.specCheckStatus === 'out_of_spec'
                      ? 'Submitted for QC / Defect Review!'
                      : 'Submitted for Curator Review!'}
                </div>
                <p className="text-xs text-slate-300">{result.message}</p>
                <div className="text-xs font-mono text-slate-400 pt-1">
                  Quality Grade <strong>{result.qualityGrade}</strong> · Min SWR{' '}
                  <strong>{result.minSwr.toFixed(2)}</strong> @ {formatFreqShort(result.minSwrHz)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={`https://webvna.app/antennas/${result.antennaSlug || result.antennaId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg text-xs font-semibold border border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 inline-flex items-center gap-1.5"
              >
                View in Public Catalog <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <div className="flex items-center gap-2">
                {onShareNextUnshared && remainingUnsharedCount > 0 && (
                  <button
                    type="button"
                    onClick={onShareNextUnshared}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    Share Next Unshared ({remainingUnsharedCount} left) →
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        ) : isManageMode && existingCommunity ? (
          <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
            <div className="p-3.5 rounded-xl border border-purple-500/40 bg-purple-500/10 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="font-bold text-sm text-slate-100">
                    Already Published to Community DB
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      existingCommunity.status === 'approved'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {existingCommunity.status === 'approved' ? 'Live' : 'Pending review'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  Model ID: {existingCommunity.antennaSlug || existingCommunity.antennaId} · Published{' '}
                  {new Date(existingCommunity.publishedAt).toLocaleDateString()}
                </div>
              </div>
              <a
                href={`https://webvna.app/antennas/${existingCommunity.antennaSlug || existingCommunity.antennaId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 inline-flex items-center gap-1 font-semibold"
              >
                Open Public Page <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {existingCommunity.manageToken ? (
              <div className="space-y-3">
                <div className="text-[11px] text-slate-400">
                  Your browser holds the manage token for this measurement (saved in your local library &amp; JSON backup). You can update its note, callsign, or propose RF specs without creating a duplicate.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Callsign / Nickname</label>
                    <input
                      value={contributor}
                      onChange={(e) => setContributor(e.target.value)}
                      maxLength={32}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Bench Note</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      maxLength={240}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <AntennaSpecEditor
                  antennaName={sourceLabel}
                  polarization={initialVariant?.polarization}
                  connector={initialVariant?.connector}
                  lengthMm={initialVariant?.lengthMm}
                  notes={notes}
                  spec={spec}
                  onChange={setSpec}
                  defaultCollapsed
                />

                {manageMsg && (
                  <div className="p-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
                    {manageMsg}
                  </div>
                )}
                {submitError && (
                  <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300">
                    {submitError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={manageBusy}
                      onClick={() => void handleDeletePublished()}
                      className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Unpublish
                    </button>
                    <button
                      type="button"
                      onClick={() => setForceNewSubmit(true)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-400 hover:text-sky-300 cursor-pointer"
                    >
                      Submit new sweep to same model…
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={manageBusy}
                    onClick={() => void handleUpdatePublished()}
                    className="px-4 py-1.5 rounded-lg font-semibold bg-sky-600 text-white hover:bg-sky-500 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {manageBusy ? 'Saving…' : 'Update Published Entry'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-slate-400">
                  Linked to model ID (published before manage tokens were enabled).
                </span>
                <button
                  type="button"
                  onClick={() => setForceNewSubmit(true)}
                  className="px-3 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300 cursor-pointer"
                >
                  Submit a new sweep to this model
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
            {autoMatchedModel && mode === 'existing' && (
              <div className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 flex items-center gap-2 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Auto-matched existing catalog model:{' '}
                  <b>
                    {autoMatchedModel.brand_name} {autoMatchedModel.model}
                  </b>{' '}
                  ({autoMatchedModel.polarization} · {autoMatchedModel.connector}) — avoids creating a duplicate.
                </span>
              </div>
            )}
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

            {/* Optional Manufacturer / Lab RF Specs (AI Prompt + JSON Import) */}
            <AntennaSpecEditor
              antennaName={mode === 'new' ? `${newBrand} ${newModel}`.trim() || sourceLabel : sourceLabel}
              polarization={mode === 'new' ? newPol : initialVariant?.polarization}
              connector={mode === 'new' ? newConn : initialVariant?.connector}
              lengthMm={initialVariant?.lengthMm}
              notes={notes}
              measuredMinSwr={preview.valid ? preview.minSwr : null}
              measuredMinSwrMhz={preview.valid ? preview.minSwrHz / 1e6 : null}
              spec={spec}
              onChange={setSpec}
              defaultCollapsed
            />

            {/* Pre-submit Spec & Baseline Deviation Warning (QC Defect Detection) */}
            {(specCheck.status === 'out_of_spec' || specCheck.status === 'marginal') && (
              <div
                className={`p-3 rounded-xl border space-y-2 ${
                  specCheck.status === 'out_of_spec'
                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-200'
                    : 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      specCheck.status === 'out_of_spec' ? 'text-rose-400' : 'text-amber-400'
                    }`}
                  />
                  <div className="space-y-1">
                    <div className="text-xs font-bold">
                      {specCheck.status === 'out_of_spec'
                        ? 'Spec / Baseline Mismatch — Possible Factory Defect or Setup Issue'
                        : 'Marginal Match vs. Manufacturer Spec'}
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] opacity-90">
                      {specCheck.reasons.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-slate-300 pt-1">
                      Double-check your SOL calibration, SMA connector tightness, and free-space clearance first.
                      If the unit genuinely measures out of spec, flag it below so curators log it under{' '}
                      <strong>QC / Defect Rate</strong> without skewing the healthy community median.
                    </p>
                  </div>
                </div>
                <label className="flex items-start gap-2 cursor-pointer pt-1 border-t border-white/10">
                  <input
                    type="checkbox"
                    checked={userFlaggedDefect}
                    onChange={(e) => setUserFlaggedDefect(e.target.checked)}
                    className="mt-0.5 accent-rose-500"
                  />
                  <span className="text-[11px] font-medium text-slate-100">
                    I verified my VNA calibration &amp; setup — submit this unit as a suspected factory defect /
                    out-of-spec sample
                    {specCheck.status === 'out_of_spec' ? ' (required to submit)' : ' (optional)'}
                  </span>
                </label>
              </div>
            )}

            {mode === 'new' && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Suggest New Category / Band Profile (optional, moderated)
                </label>
                <input
                  value={taxonomySuggestion}
                  onChange={(e) => setTaxonomySuggestion(e.target.value)}
                  maxLength={160}
                  placeholder="Only if your antenna doesn't fit existing categories (reviewed by admin)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
              </div>
            )}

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
                    {submitting
                      ? 'Submitting…'
                      : userFlaggedDefect
                        ? 'Submit as Suspected Defect'
                        : 'Submit for Review'}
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
