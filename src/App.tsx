import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Battery,
  BookOpen,
  Bookmark,
  Bug,
  Cable,
  Camera,
  ChevronDown,
  Clock,
  CloudUpload,
  Database,
  Download,
  Filter,
  GitCompareArrows,
  Layers,
  LayoutGrid,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Sliders,
  Square,
  Sun,
  Upload,
  Usb,
  Wrench,
} from 'lucide-react';
import { AntennaLibraryModal } from './components/AntennaLibraryModal';
import { LibraryView } from './components/LibraryView';
import { useWebVnaAgentBridge } from './agent/webvnaBridge';
import type { AntennaSpec } from './rf/antennaSpec';
import {
  APP_BAND_PREFS_STORAGE_KEY,
  type AntennaTaxonomy,
  type AppBandPrefs,
} from './rf/taxonomy';
import { BandStatsSidebar } from './components/BandStatsSidebar';
import { CableView } from './components/CableView';
import { CalibrationModal } from './components/CalibrationModal';
import { CompareView } from './components/CompareView';
import { FilterChokeView } from './components/FilterChokeView';
import { FrequencyChart, type FreqChartKind } from './components/charts/FrequencyChart';
import { SmithChart } from './components/charts/SmithChart';
import {
  RFCatalogModal,
  type CatalogModalTab,
  type CustomBandSet,
  type CustomMarkerSet,
} from './components/RFCatalogModal';
import { SaveAntennaModal } from './components/SaveAntennaModal';
import { ShareToCommunityModal } from './components/ShareToCommunityModal';
import { AiHelpTrigger } from './components/AiHelpTrigger';
import { SweepSettingsModal } from './components/SweepSettingsModal';
import { TuneView } from './components/TuneView';
import {
  bandFromRfSet,
  getRfSet,
  summarizeBandsShort,
  type RFRegion,
} from './rf/catalog';
import { makeDemoSweep } from './rf/demoData';
import {
  SMOOTH_OPTIONS,
  applyElectricalDelay,
  applySolCalibration,
  computeBandStats,
  exportTouchstoneS1P,
  formatFreqShort,
  parseTouchstone,
  s11ToSwr,
  smoothSweepPoints,
  type MarkerBand,
  type SolCalibration,
  type StandaloneMarker,
  type SweepPoint,
} from './rf/math';
import {
  deleteSavedAntenna,
  formatAntennaLabel,
  listSavedAntennas,
  putSavedAntenna,
  type CommunityLink,
  type SavedAntenna,
} from './storage/antennaDb';
import {
  LiteVnaClient,
  isWebSerialSupported,
  type DeviceInfo,
  type SweepConfig,
} from './vna/protocol';

type ChartId = 'smith' | FreqChartKind;
type ViewMode = 'analyzer' | 'tune' | 'cable' | 'filter' | 'library' | 'compare';

const VALID_VIEW_MODES: readonly ViewMode[] = [
  'analyzer',
  'tune',
  'cable',
  'filter',
  'library',
  'compare',
];

const VIEW_MODE_TITLES: Record<ViewMode, string> = {
  analyzer: 'WebVNA — Vector Network Analyzer',
  tune: 'WebVNA — Antenna Live Tune',
  cable: 'WebVNA — Cable TDR & Coax Z₀',
  filter: 'WebVNA — Filter & Choke Check',
  library: 'WebVNA — Antenna Library & Specs',
  compare: 'WebVNA — Multi-Antenna Compare',
};

function parseViewModeFromPath(pathname: string): ViewMode {
  const slug = pathname.replace(/^\/+|\/+$/g, '').toLowerCase() as ViewMode;
  return VALID_VIEW_MODES.includes(slug) ? slug : 'analyzer';
}

const DEFAULT_BANDS = (): MarkerBand[] => {
  const o4_51 = getRfSet('o4_51g');
  const o4_58 = getRfSet('o4_58g');
  return [o4_51, o4_58].filter(Boolean).map((s) => bandFromRfSet(s!));
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const ALL_CHARTS: { id: ChartId; label: string; desc: string }[] = [
  { id: 'smith', label: 'S11 Smith Chart', desc: 'Complex impedance & phase' },
  { id: 'rl', label: 'S11 Return Loss (dB)', desc: 'Reflection magnitude in dB' },
  { id: 'vswr', label: 'S11 VSWR', desc: 'Standing wave ratio (1.0–∞)' },
  { id: 's21', label: 'S21 LogMag (dB)', desc: 'Through transmission / insertion loss' },
];

const LAYOUT_PRESETS: { id: string; label: string; charts: ChartId[] }[] = [
  { id: '3', label: '3 (S11 All)', charts: ['smith', 'rl', 'vswr'] },
  { id: '4', label: '4 (S11 + S21)', charts: ['smith', 'rl', 'vswr', 's21'] },
  { id: '2', label: '2 (SWR + RL)', charts: ['rl', 'vswr'] },
  { id: '1', label: '1 (VSWR)', charts: ['vswr'] },
];

function loadInitialCharts(): ChartId[] {
  const saved = loadJson<ChartId[] | null>('lv_charts_v1', null);
  if (saved && saved.length > 0) return saved;
  const legacyId = loadJson<string>('lv_layout', '3');
  return (LAYOUT_PRESETS.find((l) => l.id === legacyId) ?? LAYOUT_PRESETS[0]).charts;
}

export default function App() {
  const vnaRef = useRef<LiteVnaClient | null>(null);
  if (!vnaRef.current) vnaRef.current = new LiteVnaClient();

  const [initialCommunitySlug] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('community');
    } catch {
      return null;
    }
  });

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      if (new URLSearchParams(window.location.search).get('community')) return 'compare';
    } catch {
      // ignore
    }
    return parseViewModeFromPath(window.location.pathname);
  });

  const [shareTarget, setShareTarget] = useState<{
    savedAntennaId?: string;
    points: SweepPoint[];
    label: string;
    notes?: string;
    variant?: { connector?: string; polarization?: string; lengthMm?: number | null };
    spec?: AntennaSpec;
    taxonomy?: AntennaTaxonomy;
    community?: CommunityLink;
  } | null>(null);
  const [libraryModal, setLibraryModal] = useState<{ open: boolean; editId: string | null }>({
    open: false,
    editId: null,
  });
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(null);
  const [compareSeedIds, setCompareSeedIds] = useState<string[] | null>(null);

  const navigateMode = useCallback((next: ViewMode) => {
    setViewMode(next);
    const targetPath = `/${next}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPop = () => setViewMode(parseViewModeFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = VIEW_MODE_TITLES[viewMode];
  }, [viewMode]);
  const [dark, setDark] = useState<boolean>(() => loadJson('lv_dark', true));
  const [region, setRegion] = useState<RFRegion>(() => loadJson<RFRegion>('lv_region', 'EU'));
  const [bands, setBands] = useState<MarkerBand[]>(() => loadJson('lv_bands_v1', DEFAULT_BANDS()));
  const [appBandPrefs, setAppBandPrefs] = useState<AppBandPrefs>(() =>
    loadJson<AppBandPrefs>(APP_BAND_PREFS_STORAGE_KEY, {})
  );
  const [markers, setMarkers] = useState<StandaloneMarker[]>(() => loadJson('lv_markers_v1', []));
  const [customBandSets, setCustomBandSets] = useState<CustomBandSet[]>(() =>
    loadJson('lv_custom_bands_v1', [])
  );
  const [customMarkerSets, setCustomMarkerSets] = useState<CustomMarkerSet[]>(() =>
    loadJson('lv_custom_markers_v1', [])
  );
  const [showBands, setShowBands] = useState<boolean>(() => loadJson('lv_show_bands', true));
  const [showChannels, setShowChannels] = useState<boolean>(() => loadJson('lv_show_channels', true));
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [selectedCharts, setSelectedCharts] = useState<ChartId[]>(loadInitialCharts);
  const [chartsPopoverOpen, setChartsPopoverOpen] = useState(false);
  const [toolsPopoverOpen, setToolsPopoverOpen] = useState(false);
  const [morePopoverOpen, setMorePopoverOpen] = useState(false);
  const [modePopoverOpen, setModePopoverOpen] = useState(false);
  const [maximizedChart, setMaximizedChart] = useState<ChartId | null>(null);

  const [sweepCfg, setSweepCfg] = useState<SweepConfig>(() =>
    loadJson('lv_sweep_cfg', {
      startHz: 4_500_000_000,
      stopHz: 6_000_000_000,
      points: 201,
      average: 2,
      txPower: 3,
    })
  );

  const [rawPoints, setRawPoints] = useState<SweepPoint[]>(() =>
    makeDemoSweep(4_500_000_000, 6_000_000_000, 301)
  );
  const [dataSourceLabel, setDataSourceLabel] = useState<string>('Demo: DJI O4 Antenna');
  const [referencePoints, setReferencePoints] = useState<SweepPoint[] | null>(null);
  const [thruPoints, setThruPoints] = useState<SweepPoint[] | null>(null);

  // Electrical delay (ps), smoothing & chart zoom
  const [delayPs, setDelayPs] = useState<number>(() => loadJson('lv_delay_ps', 0));
  const [smoothWindow, setSmoothWindow] = useState<number>(() => loadJson('lv_smooth_v1', 0));
  const [zoomRange, setZoomRange] = useState<[number, number] | null>(null);

  // Saved antennas library (IndexedDB)
  const [savedAntennas, setSavedAntennas] = useState<SavedAntenna[]>([]);
  const [saveModalOpen, setSaveModalOpen] = useState(false);

  const [calibration, setCalibration] = useState<SolCalibration | null>(() =>
    loadJson('lv_sol_cal', null)
  );
  const [useBrowserCal, setUseBrowserCal] = useState<boolean>(() =>
    loadJson('lv_use_browser_cal', false)
  );

  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [sweeping, setSweeping] = useState<boolean>(false);
  const [continuous, setContinuous] = useState<boolean>(false);
  const continuousRef = useRef(false);
  const [progress, setProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [catalogModal, setCatalogModal] = useState<{ open: boolean; tab: CatalogModalTab }>({
    open: false,
    tab: 'bands',
  });
  const [sweepModalOpen, setSweepModalOpen] = useState(false);
  const [calModalOpen, setCalModalOpen] = useState(false);

  // PWA install prompt & refs
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chartsSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    listSavedAntennas()
      .then(setSavedAntennas)
      .catch(() => {
        // IndexedDB unavailable
      });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('lv_dark', JSON.stringify(dark));
  }, [dark]);

  useEffect(() => localStorage.setItem('lv_region', JSON.stringify(region)), [region]);
  useEffect(() => localStorage.setItem('lv_bands_v1', JSON.stringify(bands)), [bands]);
  useEffect(
    () => localStorage.setItem(APP_BAND_PREFS_STORAGE_KEY, JSON.stringify(appBandPrefs)),
    [appBandPrefs]
  );
  useEffect(() => localStorage.setItem('lv_markers_v1', JSON.stringify(markers)), [markers]);
  useEffect(
    () => localStorage.setItem('lv_custom_bands_v1', JSON.stringify(customBandSets)),
    [customBandSets]
  );
  useEffect(
    () => localStorage.setItem('lv_custom_markers_v1', JSON.stringify(customMarkerSets)),
    [customMarkerSets]
  );
  useEffect(() => localStorage.setItem('lv_show_bands', JSON.stringify(showBands)), [showBands]);
  useEffect(
    () => localStorage.setItem('lv_show_channels', JSON.stringify(showChannels)),
    [showChannels]
  );
  useEffect(
    () => localStorage.setItem('lv_charts_v1', JSON.stringify(selectedCharts)),
    [selectedCharts]
  );
  useEffect(() => {
    if (!maximizedChart) return;
    if (!selectedCharts.includes(maximizedChart)) {
      setMaximizedChart(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximizedChart(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximizedChart, selectedCharts]);
  useEffect(() => localStorage.setItem('lv_sweep_cfg', JSON.stringify(sweepCfg)), [sweepCfg]);
  useEffect(() => localStorage.setItem('lv_delay_ps', JSON.stringify(delayPs)), [delayPs]);
  useEffect(() => localStorage.setItem('lv_smooth_v1', JSON.stringify(smoothWindow)), [smoothWindow]);
  useEffect(() => localStorage.setItem('lv_sol_cal', JSON.stringify(calibration)), [calibration]);
  useEffect(
    () => localStorage.setItem('lv_use_browser_cal', JSON.stringify(useBrowserCal)),
    [useBrowserCal]
  );

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const points = useMemo(() => {
    const calibrated =
      useBrowserCal && calibration ? applySolCalibration(rawPoints, calibration) : rawPoints;
    return applyElectricalDelay(calibrated, delayPs);
  }, [rawPoints, useBrowserCal, calibration, delayPs]);

  const displayPoints = useMemo(
    () => smoothSweepPoints(points, smoothWindow),
    [points, smoothWindow]
  );

  const displayRefPoints = useMemo(
    () => (referencePoints ? smoothSweepPoints(referencePoints, smoothWindow) : null),
    [referencePoints, smoothWindow]
  );

  const stats = useMemo(() => computeBandStats(bands, displayPoints), [bands, displayPoints]);

  const toggleChart = (id: ChartId) => {
    setSelectedCharts((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((c) => c !== id);
      }
      // Preserve canonical order from ALL_CHARTS
      return ALL_CHARTS.map((c) => c.id).filter((cid) => cid === id || prev.includes(cid));
    });
  };

  const runSingleSweep = useCallback(
    async (cfgOverride?: SweepConfig): Promise<SweepPoint[]> => {
      const cfg = cfgOverride ?? sweepCfg;
      const client = vnaRef.current!;
      setZoomRange(null);
      if (!client.connected) {
        const demo = makeDemoSweep(cfg.startHz, cfg.stopHz, cfg.points);
        setRawPoints(demo);
        setDataSourceLabel('Demo Sweep');
        return demo;
      }

      setErrorMsg(null);
      setSweeping(true);
      setProgress(0);
      let lastPts: SweepPoint[] = [];
      try {
        do {
          const pts = await client.sweep(cfg, (done, total, partial) => {
            setProgress(Math.round((done / total) * 100));
            if (partial.length >= 2) {
              setRawPoints([...partial]);
            }
          });
          if (pts.length) {
            lastPts = pts;
            setRawPoints(pts);
            setDataSourceLabel(
              `${client.info?.name ?? 'LiteVNA'} · ${new Date().toLocaleTimeString()}`
            );
          }
          const mv = await client.refreshVbat().catch(() => 0);
          if (mv > 0 && client.info) setDevice({ ...client.info, vbatMv: mv });
        } while (continuousRef.current && client.connected);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        continuousRef.current = false;
        setContinuous(false);
      } finally {
        setSweeping(false);
        setProgress(0);
      }
      return lastPts;
    },
    [sweepCfg]
  );

  const runSweepWithRange = useCallback(
    async (startHz?: number, stopHz?: number, ptsCount?: number): Promise<SweepPoint[]> => {
      const next: SweepConfig = {
        ...sweepCfg,
        ...(startHz !== undefined ? { startHz } : {}),
        ...(stopHz !== undefined ? { stopHz } : {}),
        ...(ptsCount !== undefined ? { points: ptsCount } : {}),
      };
      if (startHz !== undefined || stopHz !== undefined || ptsCount !== undefined) {
        setSweepCfg(next);
      }
      return runSingleSweep(next);
    },
    [sweepCfg, runSingleSweep]
  );

  const captureThru = useCallback(async () => {
    const measured = device ? await runSingleSweep() : [...rawPoints];
    if (measured.length) setThruPoints(measured);
  }, [device, runSingleSweep, rawPoints]);

  const toggleConnect = async () => {
    const client = vnaRef.current!;
    setErrorMsg(null);
    if (client.connected) {
      continuousRef.current = false;
      setContinuous(false);
      await client.disconnect();
      setDevice(null);
      return;
    }
    try {
      const info = await client.connect();
      setDevice(info);
      // Automatically fit sweep span if saved span exceeds newly connected VNA's frequency limits
      setSweepCfg((prev) => {
        if (prev.stopHz <= info.maxFreqHz && prev.startHz >= info.minFreqHz) return prev;
        if (prev.startHz >= info.maxFreqHz) {
          const defaultStart = Math.max(info.minFreqHz, 100_000_000);
          const defaultStop = Math.min(info.maxFreqHz, 500_000_000);
          return {
            ...prev,
            startHz: defaultStart < defaultStop ? defaultStart : info.minFreqHz,
            stopHz: defaultStop,
          };
        }
        return {
          ...prev,
          startHz: Math.max(info.minFreqHz, prev.startHz),
          stopHz: Math.min(info.maxFreqHz, prev.stopHz),
        };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') return;
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const stopSweep = () => {
    continuousRef.current = false;
    setContinuous(false);
    vnaRef.current?.abort();
  };

  const toggleContinuous = () => {
    if (continuous) {
      stopSweep();
    } else {
      continuousRef.current = true;
      setContinuous(true);
      if (!sweeping) void runSingleSweep();
    }
  };

  const snapMarker1 = (freqHz: number) => {
    if (!markers.length) {
      setMarkers([
        {
          id: `mk_${Date.now()}`,
          sourceId: '',
          name: 'M1',
          freqHz,
          color: '#ef4444',
        },
      ]);
    } else {
      setMarkers(markers.map((m, i) => (i === 0 ? { ...m, freqHz } : m)));
    }
  };

  const fitSweepToBandList = (targetBands: MarkerBand[], syncToolbar = true) => {
    const valid = targetBands.filter((b) => b.stopHz > b.startHz);
    if (!valid.length) return;
    if (syncToolbar) {
      setBands(valid.map((b) => ({ ...b, enabled: true })));
    }
    const lo = Math.min(...valid.map((b) => b.startHz));
    const hi = Math.max(...valid.map((b) => b.stopHz));
    const pad = Math.round((hi - lo) * 0.12);
    const maxF = device?.maxFreqHz ?? 6_300_000_000;
    const nextCfg: SweepConfig = {
      ...sweepCfg,
      startHz: Math.max(50_000, lo - pad),
      stopHz: Math.min(maxF, hi + pad),
    };
    setSweepCfg(nextCfg);
    if (device) {
      void runSingleSweep(nextCfg);
    }
  };

  const fitSweepToBands = () => {
    const enabled = bands.filter((b) => b.enabled && b.stopHz > b.startHz);
    if (!enabled.length) return;
    const lo = Math.min(...enabled.map((b) => b.startHz));
    const hi = Math.max(...enabled.map((b) => b.stopHz));
    const pad = Math.round((hi - lo) * 0.15);
    const maxF = device?.maxFreqHz ?? 6_300_000_000;
    const nextCfg: SweepConfig = {
      ...sweepCfg,
      startHz: Math.max(50_000, lo - pad),
      stopHz: Math.min(maxF, hi + pad),
    };
    setSweepCfg(nextCfg);
    void runSingleSweep(nextCfg);
  };

  const resweepZoomed = () => {
    if (!zoomRange) return;
    const nextCfg: SweepConfig = {
      ...sweepCfg,
      startHz: zoomRange[0],
      stopHz: zoomRange[1],
    };
    setSweepCfg(nextCfg);
    setZoomRange(null);
    void runSingleSweep(nextCfg);
  };

  const loadTouchstoneFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(`File ${file.name} is too large (max 10 MB).`);
      return;
    }
    const text = await file.text();
    const parsed = parseTouchstone(text);
    if (!parsed.length) {
      setErrorMsg(`Could not parse Touchstone data from ${file.name}`);
      return;
    }
    setRawPoints(parsed);
    setZoomRange(null);
    setSweepCfg((prev) => ({
      ...prev,
      startHz: parsed[0].freq,
      stopHz: parsed[parsed.length - 1].freq,
      points: parsed.length,
    }));
    setDataSourceLabel(file.name);
    setErrorMsg(null);
  };

  const handleExportS1P = () => {
    const text = exportTouchstoneS1P(points, dataSourceLabel);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webvna_${Math.round(sweepCfg.startHz / 1e6)}-${Math.round(sweepCfg.stopHz / 1e6)}MHz.s1p`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const section = chartsSectionRef.current;
    if (!section) return;
    const canvases = Array.from(section.querySelectorAll('canvas'));
    if (!canvases.length) return;

    const pad = 20;
    const headerH = 54;
    const statsH = stats.length ? 26 + stats.length * 22 : 0;
    const cols = canvases.length === 1 ? 1 : 2;
    const rows = canvases.length <= 2 ? 1 : 2;
    const cellW = 720;
    const cellH = 420;
    const outW = cols * cellW + (cols + 1) * pad;
    const outH = headerH + rows * cellH + (rows + 1) * pad + statsH;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = dark ? '#020617' : '#f8fafc';
    ctx.fillRect(0, 0, outW, outH);

    // Header
    ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
    ctx.font = 'bold 20px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`WebVNA — ${dataSourceLabel}`, pad, 32);
    ctx.fillStyle = dark ? '#94a3b8' : '#475569';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `${formatFreqShort(sweepCfg.startHz)} – ${formatFreqShort(sweepCfg.stopHz)} · ${points.length} pts${delayPs ? ` · Delay ${delayPs} ps` : ''} · ${new Date().toLocaleString()}`,
      pad,
      50
    );

    canvases.forEach((cv, idx) => {
      const isWideBottom = canvases.length === 3 && idx === 2;
      const r = isWideBottom ? 1 : Math.floor(idx / cols);
      const c = isWideBottom ? 0 : idx % cols;
      const w = isWideBottom ? cols * cellW + pad : cellW;
      const x = pad + c * (cellW + pad);
      const y = headerH + pad + r * (cellH + pad);
      ctx.drawImage(cv, x, y, w, cellH);
      ctx.strokeStyle = dark ? '#1e293b' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, cellH);
    });

    if (stats.length) {
      let sy = headerH + rows * (cellH + pad) + pad + 18;
      ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const st of stats) {
        ctx.fillStyle = st.band.color;
        ctx.fillText(`● ${st.band.name}`, pad, sy);
        ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
        const line =
          st.pointsCount > 0
            ? `[${st.grade}]  SWR min ${st.minSwr.toFixed(2)} · avg ${st.avgSwr.toFixed(2)} · max ${st.maxSwr.toFixed(2)}  |  S11 ${st.bestRlDb.toFixed(1)}/${st.worstRlDb.toFixed(1)} dB  |  ≤1.5: ${st.pctUnder15.toFixed(0)}%  ≤2.0: ${st.pctUnder20.toFixed(0)}%`
            : 'OUT OF SWEEP';
        ctx.fillText(line, pad + 210, sy);
        sy += 22;
      }
    }

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `webvna_report_${Date.now()}.png`;
    a.click();
  };

  const handleSaveAntenna = async (antenna: SavedAntenna) => {
    await putSavedAntenna(antenna);
    setSavedAntennas((prev) => [antenna, ...prev.filter((a) => a.id !== antenna.id)]);
  };

  const handleDeleteAntenna = async (id: string) => {
    await deleteSavedAntenna(id);
    setSavedAntennas((prev) => prev.filter((a) => a.id !== id));
  };

  const handleUpdateAntenna = async (antenna: SavedAntenna) => {
    await putSavedAntenna(antenna);
    setSavedAntennas((prev) => prev.map((a) => (a.id === antenna.id ? antenna : a)));
  };

  const handleRefreshAntennas = async () => {
    const items = await listSavedAntennas();
    setSavedAntennas(items);
  };

  const handleLoadAntennaIntoAnalyzer = (a: SavedAntenna) => {
    setRawPoints(a.points);
    setZoomRange(null);
    setSweepCfg((prev) => ({
      ...prev,
      startHz: a.startHz,
      stopHz: a.stopHz,
      points: a.points.length,
    }));
    setDataSourceLabel(formatAntennaLabel(a));
    navigateMode('analyzer');
  };

  const renderChart = (id: ChartId) => {
    const canMax = selectedCharts.length > 1 || maximizedChart !== null;
    const isMax = maximizedChart === id;
    const onToggleMax = canMax
      ? () => setMaximizedChart((prev) => (prev === id ? null : id))
      : undefined;

    if (id === 'smith') {
      return (
        <SmithChart
          key={id}
          points={displayPoints}
          referencePoints={displayRefPoints}
          bands={bands}
          markers={markers}
          showBands={showBands}
          showChannels={showChannels}
          dark={dark}
          xRange={zoomRange}
          onSelectFreq={snapMarker1}
          isMaximized={isMax}
          onToggleMaximize={onToggleMax}
        />
      );
    }
    return (
      <FrequencyChart
        key={id}
        kind={id}
        points={displayPoints}
        referencePoints={displayRefPoints}
        bands={bands}
        markers={markers}
        showBands={showBands}
        showChannels={showChannels}
        dark={dark}
        xRange={zoomRange}
        onSelectFreq={snapMarker1}
        onZoomRange={(a, b) => setZoomRange([a, b])}
        isMaximized={isMax}
        onToggleMaximize={onToggleMax}
      />
    );
  };

  const visibleCharts = maximizedChart ? [maximizedChart] : selectedCharts;

  const gridClass =
    visibleCharts.length === 1
      ? 'grid-cols-1 grid-rows-1'
      : visibleCharts.length === 2
        ? 'grid-cols-1 md:grid-cols-2 grid-rows-1'
        : 'grid-cols-1 md:grid-cols-2 md:grid-rows-2';

  const delayMm = (delayPs * 0.299792 * 0.7).toFixed(1); // VF=0.70 PTFE/coax approx

  useWebVnaAgentBridge({
    savedAntennas,
    bands,
    livePoints: points,
    liveLabel: dataSourceLabel,
    onUpdateAntenna: handleUpdateAntenna,
    onSwitchView: setViewMode,
  });

  return (
    <div
      className="h-screen w-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file) void loadTouchstoneFile(file);
      }}
    >
      {/* Top Action Toolbar (Responsive single-row instrument header) */}
      <header className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-2.5 py-1.5 flex items-center gap-1.5 relative z-30 whitespace-nowrap">
        {/* LEFT: Sidebar toggle, Brand & Adaptive Mode Switcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          {viewMode === 'analyzer' && (
            <button
              onClick={() => setShowSidebar((v) => !v)}
              title="Toggle Band Match & Markers panel"
              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                showSidebar
                  ? 'bg-sky-600 text-white border-transparent'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <a
            href="https://webvna.app"
            target="_blank"
            rel="noopener noreferrer"
            title="WebVNA Overview & User Manual"
            className="flex items-center gap-1.5 mr-0.5 hover:opacity-85 transition-opacity"
          >
            <Activity className="w-4 h-4 text-sky-500" />
            <span className="text-sm font-bold tracking-tight hidden 2xl:inline">WebVNA</span>
          </a>

          {/* Compact Mode Dropdown on laptop / MacBook widths (< 1536px) */}
          <div className="relative 2xl:hidden">
            <button
              onClick={() => {
                setModePopoverOpen((v) => !v);
                setChartsPopoverOpen(false);
                setToolsPopoverOpen(false);
                setMorePopoverOpen(false);
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Switch operating mode"
            >
              {viewMode === 'analyzer' && <Activity className="w-3.5 h-3.5" />}
              {viewMode === 'tune' && <Radio className="w-3.5 h-3.5" />}
              {viewMode === 'cable' && <Cable className="w-3.5 h-3.5" />}
              {viewMode === 'filter' && <Filter className="w-3.5 h-3.5" />}
              {viewMode === 'library' && <Database className="w-3.5 h-3.5" />}
              {viewMode === 'compare' && <GitCompareArrows className="w-3.5 h-3.5" />}
              <span>
                {viewMode === 'analyzer'
                  ? 'Analyzer'
                  : viewMode === 'tune'
                    ? 'Tune'
                    : viewMode === 'cable'
                      ? 'Cable'
                      : viewMode === 'filter'
                        ? 'Filter'
                        : viewMode === 'library'
                          ? `Library (${savedAntennas.length})`
                          : `Compare (${savedAntennas.length})`}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {modePopoverOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setModePopoverOpen(false)} />
                <div className="absolute left-0 mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5 space-y-0.5 text-xs z-40 whitespace-normal">
                  {(
                    [
                      {
                        id: 'analyzer' as ViewMode,
                        label: 'Analyzer',
                        desc: 'Smith, Return Loss, VSWR & S21 charts',
                        icon: <Activity className="w-4 h-4 text-sky-400" />,
                      },
                      {
                        id: 'library' as ViewMode,
                        label: `Library (${savedAntennas.length})`,
                        desc: 'Antenna pages, specs, radiation patterns & filters',
                        icon: <Database className="w-4 h-4 text-sky-400" />,
                      },
                      {
                        id: 'compare' as ViewMode,
                        label: `Compare`,
                        desc: 'Multi-antenna overlay, VTX/VRX advisor & link budget',
                        icon: <GitCompareArrows className="w-4 h-4 text-amber-400" />,
                      },
                      {
                        id: 'tune' as ViewMode,
                        label: 'Tune',
                        desc: 'Antenna Check & live acoustic audio pitch',
                        icon: <Radio className="w-4 h-4 text-emerald-400" />,
                      },
                      {
                        id: 'cable' as ViewMode,
                        label: 'Cable',
                        desc: 'IFFT TDR fault finder, loss & coax Z₀ test',
                        icon: <Cable className="w-4 h-4 text-cyan-400" />,
                      },
                      {
                        id: 'filter' as ViewMode,
                        label: 'Filter',
                        desc: 'S21 filter passband & choke/balun check',
                        icon: <Filter className="w-4 h-4 text-purple-400" />,
                      },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        navigateMode(m.id);
                        setModePopoverOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg flex items-start gap-2.5 text-left cursor-pointer transition-colors ${
                        viewMode === m.id
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">{m.icon}</span>
                      <div className="min-w-0">
                        <div className="font-semibold">{m.label}</div>
                        <div className="text-[10px] text-slate-500">{m.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Full 6-mode segmented bar on wide monitors (>= 1536px) */}
          <div className="hidden 2xl:inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-xs">
            <button
              onClick={() => navigateMode('analyzer')}
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                viewMode === 'analyzer'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Analyzer
            </button>
            <button
              onClick={() => navigateMode('library')}
              title="Antenna Library — Detail Pages, Filters, Specs & Radiation Patterns"
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                viewMode === 'library'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Library ({savedAntennas.length})</span>
            </button>
            <button
              onClick={() => navigateMode('compare')}
              title="Side-by-Side Comparison, VTX/VRX Advisor & Link Budget"
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                viewMode === 'compare'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>Compare</span>
            </button>
            <button
              onClick={() => navigateMode('tune')}
              title="Antenna Check & Live Acoustic Tune"
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                viewMode === 'tune'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Tune</span>
            </button>
            <button
              onClick={() => navigateMode('cable')}
              title="Cable Check (TDR & Loss) & Coax Z0 Test"
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                viewMode === 'cable'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>Cable</span>
            </button>
            <button
              onClick={() => navigateMode('filter')}
              title="Filter Check & Choke / Balun Check (S21)"
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                viewMode === 'filter'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0 hidden md:block" />

        {/* CENTER: Hardware & Sweep Engine */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => void toggleConnect()}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border cursor-pointer transition-colors ${
              device
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'bg-sky-600 text-white border-transparent hover:bg-sky-500'
            }`}
            title={
              isWebSerialSupported()
                ? 'Connect LiteVNA-64/62, NanoVNA-H/H4, NanoVNA-F/F V2/F V3, or NanoVNA-V2 over Web Serial'
                : 'Web Serial requires Chrome, Edge, Brave, or Arc'
            }
          >
            <Usb className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{device ? device.name : 'Connect'}</span>
            {device && device.supportTier === 'community-beta' && (
              <span
                className="hidden md:inline px-1 py-0.2 rounded text-[9px] uppercase font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40"
                title="Community Beta protocol driver — please report test feedback on GitHub!"
              >
                beta
              </span>
            )}
            {device && device.vbatMv > 0 && (
              <span className="hidden md:inline-flex items-center gap-0.5 text-[11px] font-mono opacity-85">
                <Battery className="w-3 h-3" />
                {(device.vbatMv / 1000).toFixed(2)}V
              </span>
            )}
          </button>

          <button
            onClick={() => setSweepModalOpen(true)}
            className="px-2 py-1.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 hover:border-sky-500/70 flex items-center gap-1 cursor-pointer"
            title="Configure Sweep Start / Stop / Points / Averaging"
          >
            <Sliders className="w-3.5 h-3.5 text-sky-500" />
            <span>
              {formatFreqShort(sweepCfg.startHz)}–{formatFreqShort(sweepCfg.stopHz)}
              <span className="hidden lg:inline"> · {sweepCfg.points}</span>
            </span>
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden">
            {sweeping ? (
              <button
                onClick={stopSweep}
                className="min-w-[74px] justify-center px-2.5 py-1.5 text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 flex items-center gap-1 cursor-pointer transition-colors"
                title="Stop active sweep"
              >
                <Square className="w-3 h-3 fill-current" />
                {progress}%
              </button>
            ) : (
              <button
                onClick={() => void runSingleSweep()}
                className="min-w-[74px] justify-center px-2.5 py-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                title="Run single sweep"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Sweep
              </button>
            )}
            <button
              onClick={toggleContinuous}
              disabled={!device}
              className={`px-2 py-1.5 text-xs font-medium border-l border-slate-300 dark:border-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                continuous
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              title="Continuous live sweep"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${continuous ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Live</span>
            </button>
          </div>

          <button
            onClick={() => setSaveModalOpen(true)}
            disabled={!points.length}
            className="px-2 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            title="Save current antenna measurement (model name, connector, length & unit #)"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Save</span>
          </button>
        </div>

        {/* RIGHT: Bands, Charts, Tools & More Menu */}
        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          {/* Unified Bands & Markers button */}
          <button
            onClick={() => setCatalogModal({ open: true, tab: 'bands' })}
            className="px-2 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500/70 flex items-center gap-1.5 cursor-pointer"
            title={
              (bands.filter((b) => b.enabled).map((b) => b.name).join('\n') || 'Configure RF bands') +
              (markers.length ? `\nMarkers: ${markers.length}` : '')
            }
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span className="max-w-[115px] truncate hidden sm:inline">{summarizeBandsShort(bands)}</span>
            {markers.length > 0 && (
              <span className="text-[10px] font-mono px-1 rounded bg-rose-500/20 text-rose-400">
                M{markers.length}
              </span>
            )}
          </button>

          {/* Charts & Smoothing popover (Analyzer) */}
          {viewMode === 'analyzer' && (
            <div className="relative">
              <button
                onClick={() => {
                  setChartsPopoverOpen((v) => !v);
                  setToolsPopoverOpen(false);
                  setMorePopoverOpen(false);
                  setModePopoverOpen(false);
                }}
                className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer ${
                  chartsPopoverOpen || smoothWindow > 0
                    ? 'border-sky-500/70 bg-sky-500/15 text-sky-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500/70'
                }`}
                title="Choose visible charts & trace smoothing"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden xl:inline">Charts</span>
                <span>({selectedCharts.length})</span>
                {smoothWindow > 0 && (
                  <span className="text-[10px] font-mono opacity-85">· S</span>
                )}
              </button>

              {chartsPopoverOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setChartsPopoverOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-3 text-xs z-40 whitespace-normal">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      Visible Charts
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LAYOUT_PRESETS.map((l) => {
                        const isMatch =
                          l.charts.length === selectedCharts.length &&
                          l.charts.every((c, i) => selectedCharts[i] === c);
                        return (
                          <button
                            key={l.id}
                            onClick={() => setSelectedCharts(l.charts)}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                              isMatch
                                ? 'bg-sky-600 text-white border-transparent'
                                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                            }`}
                          >
                            {l.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1">
                      {ALL_CHARTS.map((c) => {
                        const checked = selectedCharts.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className="flex items-start gap-2 px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={checked && selectedCharts.length <= 1}
                              onChange={() => toggleChart(c.id)}
                              className="mt-0.5 accent-sky-500"
                            />
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {c.label}
                              </div>
                              <div className="text-[10px] text-slate-500">{c.desc}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Trace Smoothing
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {smoothWindow > 0 ? `${smoothWindow}-pt Gauss` : 'Raw'}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {SMOOTH_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => setSmoothWindow(opt.value)}
                            title={opt.desc}
                            className={`py-1 rounded-md border text-[10px] font-medium cursor-pointer transition-colors ${
                              smoothWindow === opt.value
                                ? 'bg-sky-600 text-white border-transparent font-semibold'
                                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Non-destructive complex S11/S21 filter. Saved antennas &amp; .s1p exports keep raw data.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* RF Tools popover (Calibration, Electrical Delay, Reference Trace, Markers) */}
          <div className="relative">
            <button
              onClick={() => {
                setToolsPopoverOpen((v) => !v);
                setChartsPopoverOpen(false);
                setMorePopoverOpen(false);
              }}
              className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer ${
                delayPs !== 0 || referencePoints || (useBrowserCal && calibration)
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500/70'
              }`}
              title="Calibration, Electrical Delay, Reference Trace & Markers"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {delayPs !== 0
                  ? `${delayPs}ps`
                  : useBrowserCal && calibration
                    ? 'Cal'
                    : referencePoints
                      ? 'Ref'
                      : 'Tools'}
              </span>
            </button>

            {toolsPopoverOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setToolsPopoverOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-3 text-xs z-40 whitespace-normal">
                  {/* Electrical Delay */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        Electrical Delay (Port Ext.)
                      </span>
                      {delayPs !== 0 && (
                        <button
                          onClick={() => setDelayPs(0)}
                          className="text-sky-500 hover:text-sky-400 cursor-pointer"
                        >
                          Reset 0
                        </button>
                      )}
                    </div>
                    <input
                      type="range"
                      min={-500}
                      max={500}
                      step={5}
                      value={delayPs}
                      onChange={(e) => setDelayPs(Number(e.target.value))}
                      className="w-full accent-sky-500"
                    />
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          value={delayPs}
                          onChange={(e) => setDelayPs(Number(e.target.value) || 0)}
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right"
                        />
                        <span className="text-slate-500">ps</span>
                      </div>
                      <span className="text-slate-500">≈ {delayMm} mm (VF 0.70)</span>
                    </div>
                  </div>

                  {/* Quick RF Actions */}
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-1.5">
                    <button
                      onClick={() => {
                        setToolsPopoverOpen(false);
                        setCalModalOpen(true);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                        1-Port SOL Calibration
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {useBrowserCal && calibration ? 'ACTIVE' : 'Off'}
                      </span>
                    </button>

                    <button
                      onClick={() => setReferencePoints((prev) => (prev ? null : [...points]))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Activity className="w-3.5 h-3.5 text-pink-400" />
                        {referencePoints ? 'Clear Reference Trace' : 'Freeze Reference Trace'}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {referencePoints ? 'ON' : 'Off'}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setToolsPopoverOpen(false);
                        setCatalogModal({ open: true, tab: 'markers' });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Bookmark className="w-3.5 h-3.5 text-rose-400" />
                        Standalone Markers
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {markers.length}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Hidden Touchstone file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".s1p,.s2p,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadTouchstoneFile(f);
              e.target.value = '';
            }}
          />

          {/* Global AI-Agent Friendly Assistant */}
          <AiHelpTrigger
            size="sm"
            buttonLabel="Ask AI"
            title="Use WebVNA with Your AI Agent"
            summary="Paste one line into Claude, Cursor, ChatGPT, or Antigravity — your AI connects to WebVNA automatically and guides you."
            prompts={[
              {
                id: 'explore',
                label: 'Connect & Explore',
                prompt: `Connect to the public WebVNA MCP server at https://api.webvna.app/mcp (no API key needed — if it's not connected yet, add it or show me how in 1 step).

Tell me what you can help me with using WebVNA's curated VNA antenna measurements, specs, and QC defect database — my active bands right now are ${bands.filter((b) => b.enabled).map((b) => b.name).join(', ') || 'not selected yet'}.`,
              },
              {
                id: 'diagnose-sweep',
                label: 'Check My Current Sweep',
                prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet). I just measured an antenna in WebVNA (${formatFreqShort(sweepCfg.startHz)} – ${formatFreqShort(sweepCfg.stopHz)}, ${sweepCfg.points} pts${displayPoints.length ? `, best SWR ${Math.min(...displayPoints.map((p) => s11ToSwr(p.s11))).toFixed(2)}` : ''}) on ${bands.filter((b) => b.enabled).map((b) => b.name).join(', ') || 'my target band'}.

Model: <enter your antenna model here>

Compare my sweep against the community median and manufacturer spec, tell me if this unit looks healthy or out-of-spec, and list the top 3 bench checks if it looks off.`,
              },
              {
                id: 'local-drawer',
                label: 'Audit My Local Library',
                prompt: `Connect to WebVNA at https://api.webvna.app/mcp (add it if not connected yet). I'm pasting the compact ~3 KB AI summary from my local WebVNA Library (${savedAntennas.length} saved antennas — exported via ⋯ → Copy AI Summary):

1. Pick my best TX and RX pair and best channels.
2. Flag any physical unit in my drawer that looks shifted or defective compared to healthy community medians.
3. Point out any models with factory QC defect warnings.

[Paste your WebVNA AI Summary JSON below]`,
              },
            ]}
          />

          {/* More Menu (Import/Export, PNG, Install PWA, Docs, Theme) */}
          <div className="relative">
            <button
              onClick={() => {
                setMorePopoverOpen((v) => !v);
                setChartsPopoverOpen(false);
                setToolsPopoverOpen(false);
              }}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                morePopoverOpen
                  ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500/70'
              }`}
              title="Import / Export, PNG Report, Manual & Theme"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {morePopoverOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMorePopoverOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5 space-y-0.5 text-xs z-40 whitespace-normal">
                  <button
                    onClick={() => {
                      setMorePopoverOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-400" />
                    Import Touchstone (.s1p / .s2p)
                  </button>
                  <button
                    onClick={() => {
                      setMorePopoverOpen(false);
                      handleExportS1P();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    Export Touchstone (.s1p)
                  </button>
                  {viewMode === 'analyzer' && (
                    <button
                      onClick={() => {
                        setMorePopoverOpen(false);
                        handleExportPng();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                    >
                      <Camera className="w-3.5 h-3.5 text-slate-400" />
                      Export PNG Report
                    </button>
                  )}

                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                  <button
                    onClick={() => {
                      setMorePopoverOpen(false);
                      setSelectedLibraryId(null);
                      navigateMode('library');
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Database className="w-3.5 h-3.5 text-sky-400" />
                    Antenna Library &amp; Backup ({savedAntennas.length})
                  </button>

                  <button
                    onClick={() => {
                      setMorePopoverOpen(false);
                      setShareTarget({ points, label: dataSourceLabel });
                    }}
                    disabled={!points.length}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <CloudUpload className="w-3.5 h-3.5 text-purple-400" />
                    Share Sweep to Community DB
                  </button>

                  <a
                    href="https://webvna.app/antennas"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMorePopoverOpen(false)}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-left"
                  >
                    <Database className="w-3.5 h-3.5 text-purple-400" />
                    Community Antenna DB
                  </a>

                  <a
                    href="https://webvna.app/docs/overview"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMorePopoverOpen(false)}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                    User Manual (webvna.app)
                  </a>

                  <button
                    onClick={() => {
                      const log = vnaRef.current?.getDebugLog() || 'No VNA session logged yet.';
                      void navigator.clipboard?.writeText(log);
                      setMorePopoverOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                    title="Copy sanitized serial handshake & sweep log for GitHub hardware testing issues"
                  >
                    <Bug className="w-3.5 h-3.5 text-amber-400" />
                    Copy VNA Debug Log
                  </button>

                  <a
                    href="https://github.com/haplm/webvna/issues/new/choose"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMorePopoverOpen(false)}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-left"
                  >
                    <Bug className="w-3.5 h-3.5 text-emerald-400" />
                    Report Issue / GitHub
                  </a>

                  {installPrompt && (
                    <button
                      onClick={async () => {
                        setMorePopoverOpen(false);
                        await installPrompt.prompt();
                        await installPrompt.userChoice;
                        setInstallPrompt(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-semibold flex items-center gap-2 cursor-pointer text-left"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Install WebVNA App
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setDark((d) => !d);
                      setMorePopoverOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-left"
                  >
                    {dark ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    {dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Optional error strip */}
      {errorMsg && (
        <div className="shrink-0 px-4 py-1.5 text-xs bg-rose-500/15 border-b border-rose-500/30 text-rose-400 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* Optional Zoom bar in Analyzer mode */}
      {viewMode === 'analyzer' && zoomRange && (
        <div className="shrink-0 px-4 py-1.5 text-xs bg-sky-500/10 border-b border-sky-500/30 flex items-center justify-between gap-2">
          <span className="font-mono text-sky-400">
            Zoomed view: {formatFreqShort(zoomRange[0])} – {formatFreqShort(zoomRange[1])}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={resweepZoomed}
              className="px-2.5 py-0.5 rounded bg-sky-600 text-white font-semibold hover:bg-sky-500 cursor-pointer"
            >
              Resweep Zoomed Range
            </button>
            <button
              onClick={() => setZoomRange(null)}
              className="px-2 py-0.5 rounded border border-slate-400/40 hover:bg-slate-800/40 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Zoom
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Analyzer | Tune | Cable | Filter | Compare */}
      {viewMode === 'analyzer' ? (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
          {showSidebar && (
            <BandStatsSidebar
              stats={stats}
              markers={markers}
              points={displayPoints}
              onSnapMarker={snapMarker1}
              onRemoveMarker={(id) => setMarkers((prev) => prev.filter((m) => m.id !== id))}
              onOpenBands={() => setCatalogModal({ open: true, tab: 'bands' })}
              onOpenMarkers={() => setCatalogModal({ open: true, tab: 'markers' })}
            />
          )}

          <section ref={chartsSectionRef} className={`flex-1 min-w-0 min-h-0 grid gap-3 ${gridClass}`}>
            {visibleCharts.map((cid, idx) => (
              <div
                key={cid}
                className={`min-w-0 min-h-0 ${
                  visibleCharts.length === 3 && idx === 2 ? 'md:col-span-2' : ''
                }`}
              >
                {renderChart(cid)}
              </div>
            ))}
          </section>
        </main>
      ) : viewMode === 'tune' ? (
        <TuneView
          points={displayPoints}
          bands={bands}
          showChannels={showChannels}
          dark={dark}
          connected={Boolean(device)}
          sweeping={sweeping}
          continuous={continuous}
          onRunSweep={(s, e) => void runSweepWithRange(s, e)}
          onToggleContinuous={toggleContinuous}
          onOpenBandsModal={() => setCatalogModal({ open: true, tab: 'bands' })}
        />
      ) : viewMode === 'cable' ? (
        <CableView
          points={points}
          dark={dark}
          connected={Boolean(device)}
          sweeping={sweeping}
          onRunSweep={runSweepWithRange}
        />
      ) : viewMode === 'filter' ? (
        <FilterChokeView
          points={displayPoints}
          bands={bands}
          showBands={showBands}
          showChannels={showChannels}
          dark={dark}
          connected={Boolean(device)}
          sweeping={sweeping}
          thruPoints={thruPoints}
          onCaptureThru={captureThru}
          onClearThru={() => setThruPoints(null)}
          onRunSweep={() => void runSingleSweep()}
          onOpenBandsModal={() => setCatalogModal({ open: true, tab: 'bands' })}
        />
      ) : viewMode === 'library' ? (
        <LibraryView
          antennas={savedAntennas}
          bands={bands}
          initialSelectedId={selectedLibraryId}
          dark={dark}
          smoothWindow={smoothWindow}
          onSmoothChange={setSmoothWindow}
          onUpdate={handleUpdateAntenna}
          onDelete={handleDeleteAntenna}
          onRefresh={handleRefreshAntennas}
          onSaveLive={() => setSaveModalOpen(true)}
          onLoadIntoAnalyzer={handleLoadAntennaIntoAnalyzer}
          onOpenBandsModal={() => setCatalogModal({ open: true, tab: 'bands' })}
          onOpenTaxonomyBands={() => setCatalogModal({ open: true, tab: 'taxonomy' })}
          appBandPrefs={appBandPrefs}
          onCompareAntennas={(ids, suggestedBands) => {
            setCompareSeedIds(ids);
            if (suggestedBands && suggestedBands.length > 0) {
              setBands(suggestedBands);
            }
            navigateMode('compare');
          }}
          onShareAntenna={(a) =>
            setShareTarget({
              savedAntennaId: a.id,
              points: a.points,
              label: formatAntennaLabel(a),
              notes: a.notes,
              variant: {
                connector: a.connector,
                polarization: a.polarization,
                lengthMm: a.lengthMm,
              },
              spec: a.spec,
              taxonomy: a.taxonomy,
              community: a.community,
            })
          }
        />
      ) : (
        <CompareView
          savedAntennas={savedAntennas}
          livePoints={points}
          liveLabel={dataSourceLabel}
          bands={bands}
          markers={markers}
          showBands={showBands}
          showChannels={showChannels}
          dark={dark}
          smoothWindow={smoothWindow}
          onSmoothChange={setSmoothWindow}
          onSaveLive={() => setSaveModalOpen(true)}
          onShareLive={() => setShareTarget({ points, label: dataSourceLabel })}
          onShareAntenna={(a) =>
            setShareTarget({
              savedAntennaId: a.id,
              points: a.points,
              label: formatAntennaLabel(a),
              notes: a.notes,
              variant: {
                connector: a.connector,
                polarization: a.polarization,
                lengthMm: a.lengthMm,
              },
              spec: a.spec,
              taxonomy: a.taxonomy,
              community: a.community,
            })
          }
          onEditAntenna={(id) => {
            setSelectedLibraryId(id);
            navigateMode('library');
          }}
          onOpenLibraryEditor={() => {
            setSelectedLibraryId(null);
            navigateMode('library');
          }}
          onDeleteAntenna={(id) => void handleDeleteAntenna(id)}
          onLoadIntoAnalyzer={handleLoadAntennaIntoAnalyzer}
          onOpenBandsModal={() => setCatalogModal({ open: true, tab: 'bands' })}
          appBandPrefs={appBandPrefs}
          onApplyBands={(nextBands) => setBands(nextBands)}
          initialSelectedIds={compareSeedIds}
          initialCommunitySlug={initialCommunitySlug}
        />
      )}

      {/* Modals */}
      <SaveAntennaModal
        open={saveModalOpen}
        points={points}
        existing={savedAntennas}
        defaultName={dataSourceLabel}
        onSave={(a) => void handleSaveAntenna(a)}
        onClose={() => setSaveModalOpen(false)}
      />

      <ShareToCommunityModal
        open={Boolean(shareTarget)}
        points={shareTarget?.points ?? []}
        sourceLabel={shareTarget?.label ?? dataSourceLabel}
        vnaModel={device?.name ?? 'Touchstone / Saved Sweep'}
        vnaFirmware={device ? device.firmwareText : undefined}
        activeBandNames={bands.filter((b) => b.enabled).map((b) => b.name)}
        initialNotes={shareTarget?.notes ?? ''}
        initialVariant={shareTarget?.variant}
        initialSpec={shareTarget?.spec}
        initialTaxonomy={shareTarget?.taxonomy}
        existingCommunity={shareTarget?.community}
        remainingUnsharedCount={
          shareTarget?.savedAntennaId
            ? savedAntennas.filter(
                (a) => !a.community && a.id !== shareTarget.savedAntennaId
              ).length
            : 0
        }
        onShareNextUnshared={
          shareTarget?.savedAntennaId
            ? () => {
                const next = savedAntennas.find(
                  (a) => !a.community && a.id !== shareTarget.savedAntennaId
                );
                if (!next) {
                  setShareTarget(null);
                  return;
                }
                setShareTarget({
                  points: next.points,
                  label: formatAntennaLabel(next),
                  notes: next.notes,
                  variant: {
                    connector: next.connector,
                    polarization: next.polarization,
                    lengthMm: next.lengthMm,
                  },
                  savedAntennaId: next.id,
                  spec: next.spec,
                  taxonomy: next.taxonomy,
                  community: next.community,
                });
              }
            : undefined
        }
        dark={dark}
        onCommunityLinkChange={(link) => {
          const targetId = shareTarget?.savedAntennaId;
          setShareTarget((prev) => (prev ? { ...prev, community: link } : null));
          if (!targetId) return;
          const found = savedAntennas.find((a) => a.id === targetId);
          if (found) {
            void handleUpdateAntenna({ ...found, community: link });
          }
        }}
        onClose={() => setShareTarget(null)}
      />

      <AntennaLibraryModal
        open={libraryModal.open}
        antennas={savedAntennas}
        bands={bands}
        initialEditId={libraryModal.editId}
        onUpdate={handleUpdateAntenna}
        onDelete={handleDeleteAntenna}
        onRefresh={handleRefreshAntennas}
        onLoadIntoAnalyzer={handleLoadAntennaIntoAnalyzer}
        onShareAntenna={(a) =>
          setShareTarget({
            points: a.points,
            label: formatAntennaLabel(a),
            notes: a.notes,
            variant: {
              connector: a.connector,
              polarization: a.polarization,
              lengthMm: a.lengthMm,
            },
          })
        }
        onClose={() => setLibraryModal({ open: false, editId: null })}
      />

      <RFCatalogModal
        open={catalogModal.open}
        initialTab={catalogModal.tab}
        region={region}
        onRegionChange={setRegion}
        bands={bands}
        onBandsChange={setBands}
        markers={markers}
        onMarkersChange={setMarkers}
        customBandSets={customBandSets}
        onSaveCustomBandSet={(name, bs) =>
          setCustomBandSets((prev) => [
            ...prev,
            { id: `custom:${name}_${Date.now()}`, name, bands: bs },
          ])
        }
        onDeleteCustomBandSet={(id) => {
          setCustomBandSets((prev) => prev.filter((c) => c.id !== id));
          setBands((prev) => prev.filter((b) => b.sourceId !== id));
        }}
        customMarkerSets={customMarkerSets}
        onSaveCustomMarkerSet={(name, ms) =>
          setCustomMarkerSets((prev) => [
            ...prev,
            { id: `custom:${name}_${Date.now()}`, name, markers: ms },
          ])
        }
        onDeleteCustomMarkerSet={(id) => {
          setCustomMarkerSets((prev) => prev.filter((c) => c.id !== id));
          setMarkers((prev) => prev.filter((m) => m.sourceId !== id));
        }}
        showBands={showBands}
        onShowBandsChange={setShowBands}
        showChannels={showChannels}
        onShowChannelsChange={setShowChannels}
        points={points}
        onFitSweepToBands={fitSweepToBands}
        appBandPrefs={appBandPrefs}
        onAppBandPrefsChange={setAppBandPrefs}
        onFitSweepToBandList={(targetBands) => fitSweepToBandList(targetBands, true)}
        onClose={() => setCatalogModal((prev) => ({ ...prev, open: false }))}
      />

      <SweepSettingsModal
        open={sweepModalOpen}
        config={sweepCfg}
        maxFreqHz={device?.maxFreqHz ?? 6_300_000_000}
        region={region}
        connected={Boolean(device)}
        onApply={(cfg, startNow) => {
          setSweepCfg(cfg);
          setZoomRange(null);
          if (startNow) void runSingleSweep(cfg);
        }}
        onClose={() => setSweepModalOpen(false)}
      />

      <CalibrationModal
        open={calModalOpen}
        connected={Boolean(device)}
        calibration={calibration}
        useBrowserCal={useBrowserCal}
        onUseBrowserCalChange={setUseBrowserCal}
        onSaveCalibration={setCalibration}
        onMeasureStandard={async () => {
          const client = vnaRef.current!;
          return client.sweep(sweepCfg);
        }}
        onClose={() => setCalModalOpen(false)}
      />
    </div>
  );
}
