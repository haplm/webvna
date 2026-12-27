import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  MoveHorizontal,
  Play,
  RefreshCw,
  Scissors,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  findNearestPoint,
  formatFreqShort,
  formatImpedance,
  s11ToSwr,
  type BandGrade,
  type MarkerBand,
  type SweepPoint,
} from '../rf/math';
import { analyzeAntennaTune } from '../rf/tasks';
import { FrequencyChart } from './charts/FrequencyChart';

interface TuneViewProps {
  points: SweepPoint[];
  bands: MarkerBand[];
  showChannels: boolean;
  dark: boolean;
  connected: boolean;
  sweeping: boolean;
  continuous: boolean;
  onRunSweep: (startHz?: number, stopHz?: number) => void;
  onToggleContinuous: () => void;
  onOpenBandsModal: () => void;
}

type AudioMode = 'pulse' | 'continuous';
type AudioSource = 'avg' | 'min' | 'center';

function gradeBadge(grade: BandGrade): string {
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

function swrColor(swr: number): string {
  if (swr <= 1.5) return 'text-emerald-400';
  if (swr <= 2.0) return 'text-amber-400';
  return 'text-rose-400';
}

/** Map SWR (1.0 .. 3.5+) smoothly to audible pitch (1150 Hz .. 260 Hz) */
function swrToPitchHz(swr: number): number {
  const clamped = Math.max(1.0, Math.min(3.5, swr));
  const norm = 1 - (clamped - 1.0) / 2.5; // 1.0 at SWR 1.0, 0.0 at SWR >= 3.5
  return 260 + norm * norm * 890;
}

export const TuneView: React.FC<TuneViewProps> = ({
  points,
  bands,
  showChannels,
  dark,
  connected,
  sweeping,
  continuous,
  onRunSweep,
  onToggleContinuous,
  onOpenBandsModal,
}) => {
  const enabledBands = useMemo(() => bands.filter((b) => b.enabled), [bands]);

  const [targetId, setTargetId] = useState<string>(() => enabledBands[0]?.id ?? '__custom');
  const [customCenterMhz, setCustomCenterMhz] = useState<string>('5800');
  const [customSpanMhz, setCustomSpanMhz] = useState<string>('120');

  // Keep valid selection when bands change
  useEffect(() => {
    if (targetId === '__custom') return;
    if (!enabledBands.some((b) => b.id === targetId)) {
      setTargetId(enabledBands[0]?.id ?? '__custom');
    }
  }, [enabledBands, targetId]);

  const target = useMemo(() => {
    if (targetId !== '__custom') {
      const b = enabledBands.find((x) => x.id === targetId);
      if (b) {
        return {
          name: b.name,
          startHz: b.startHz,
          stopHz: b.stopHz,
          band: b,
        };
      }
    }
    const c = Math.max(0.05, Number(customCenterMhz) || 5800) * 1e6;
    const w = Math.max(0, Number(customSpanMhz) || 0) * 1e6;
    const startHz = Math.max(50_000, Math.round(c - w / 2));
    const stopHz = Math.round(c + w / 2);
    return {
      name: `Custom ${formatFreqShort(c)}`,
      startHz,
      stopHz,
      band: {
        id: '__custom_target',
        sourceId: 'custom',
        name: `Target ${formatFreqShort(c)}`,
        startHz,
        stopHz,
        color: '#38bdf8',
        enabled: true,
        channels: [],
      } satisfies MarkerBand,
    };
  }, [targetId, enabledBands, customCenterMhz, customSpanMhz]);

  const tune = useMemo(
    () => analyzeAntennaTune(points, target.startHz, target.stopHz, target.name),
    [points, target]
  );

  // Audio feedback (Web Audio API)
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [audioMode, setAudioMode] = useState<AudioMode>('pulse');
  const [audioSource, setAudioSource] = useState<AudioSource>('avg');
  const [volume, setVolume] = useState(0.25);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const audioSwr = useMemo(() => {
    if (tune.inBandCount === 0) return 3.5;
    if (audioSource === 'min') return tune.inBandMinSwr;
    if (audioSource === 'center') {
      const pt = findNearestPoint(points, target.band.startHz / 2 + target.band.stopHz / 2);
      return pt ? s11ToSwr(pt.s11) : tune.inBandAvgSwr;
    }
    return tune.inBandAvgSwr;
  }, [tune, audioSource, points, target]);

  const audioSwrRef = useRef(audioSwr);
  audioSwrRef.current = audioSwr;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const stopAudioEngine = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    try {
      oscRef.current?.stop();
      oscRef.current?.disconnect();
    } catch {
      // already stopped
    }
    oscRef.current = null;
    try {
      gainRef.current?.disconnect();
    } catch {
      // ignore
    }
    gainRef.current = null;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAudioEngine();
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, []);

  // Start / stop / switch audio mode
  useEffect(() => {
    stopAudioEngine();
    if (!audioEnabled) return;

    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtor();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (audioMode === 'continuous') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(swrToPitchHz(audioSwrRef.current), ctx.currentTime);
      gain.gain.setValueAtTime(volumeRef.current * 0.35, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      gainRef.current = gain;
    } else {
      let alive = true;
      const tick = () => {
        if (!alive || !audioCtxRef.current) return;
        const c = audioCtxRef.current;
        const swr = audioSwrRef.current;
        const freq = swrToPitchHz(swr);
        // Faster pulse rate when SWR is closer to 1.0 (150ms .. 750ms)
        const clamped = Math.max(1.0, Math.min(3.5, swr));
        const intervalMs = 150 + ((clamped - 1.0) / 2.5) * 600;

        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, c.currentTime);
        const now = c.currentTime;
        const vol = Math.max(0.01, volumeRef.current * 0.4);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.095);

        pulseTimerRef.current = window.setTimeout(tick, intervalMs);
      };
      tick();
      return () => {
        alive = false;
        stopAudioEngine();
      };
    }

    return () => stopAudioEngine();
  }, [audioEnabled, audioMode]);

  // Smoothly update pitch & volume in continuous mode
  useEffect(() => {
    if (!audioEnabled || audioMode !== 'continuous') return;
    const ctx = audioCtxRef.current;
    const osc = oscRef.current;
    const gain = gainRef.current;
    if (!ctx || !osc || !gain) return;
    const now = ctx.currentTime;
    osc.frequency.setTargetAtTime(swrToPitchHz(audioSwr), now, 0.04);
    gain.gain.setTargetAtTime(volume * 0.35, now, 0.04);
  }, [audioEnabled, audioMode, audioSwr, volume]);

  const handleFitSweep = () => {
    const bw = Math.max(0, target.stopHz - target.startHz);
    const centerHz = (target.startHz + target.stopHz) / 2;
    // Pad by ~4% of center frequency (or 0.75x band width), capped at 15% of center
    const rawPad = Math.min(
      Math.max(bw * 0.75, centerHz * 0.04),
      centerHz * 0.15
    );
    const step = centerHz >= 100_000_000 ? 1_000_000 : 10_000;
    const startHz = Math.max(50_000, Math.floor((target.startHz - rawPad) / step) * step);
    const stopHz = Math.min(6_300_000_000, Math.ceil((target.stopHz + rawPad) / step) * step);
    onRunSweep(startHz, stopHz);
  };

  // SWR meter gauge position (1.0 -> 0%, 3.0 -> 100%)
  const meterPct = Math.max(
    0,
    Math.min(100, ((Math.min(3.5, tune.inBandAvgSwr) - 1.0) / 2.5) * 100)
  );

  const actionStyle = (() => {
    switch (tune.action) {
      case 'ok':
        return {
          box: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
          icon: <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />,
        };
      case 'shorten':
        return {
          box: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
          icon: <Scissors className="w-6 h-6 text-amber-400 shrink-0" />,
        };
      case 'lengthen':
        return {
          box: 'border-sky-500/40 bg-sky-500/10 text-sky-200',
          icon: <MoveHorizontal className="w-6 h-6 text-sky-400 shrink-0" />,
        };
      case 'good':
        return {
          box: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
          icon: <CheckCircle2 className="w-6 h-6 text-sky-400 shrink-0" />,
        };
      default:
        return {
          box: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
          icon: <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0" />,
        };
    }
  })();

  const chartBands = useMemo(() => [target.band], [target]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
      {/* Top Target & Live Controls Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 font-semibold mr-1">Target Band:</span>
          {enabledBands.map((b) => (
            <button
              key={b.id}
              onClick={() => setTargetId(b.id)}
              className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                targetId === b.id
                  ? 'bg-sky-600 text-white border-transparent font-semibold'
                  : 'border-slate-300 dark:border-slate-700 hover:border-sky-500'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
              {b.name}
            </button>
          ))}
          <button
            onClick={() => setTargetId('__custom')}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
              targetId === '__custom'
                ? 'bg-sky-600 text-white border-transparent font-semibold'
                : 'border-slate-300 dark:border-slate-700 hover:border-sky-500'
            }`}
          >
            Custom MHz
          </button>

          {targetId === '__custom' && (
            <div className="flex items-center gap-1.5 ml-1 font-mono">
              <input
                type="number"
                step="any"
                value={customCenterMhz}
                onChange={(e) => setCustomCenterMhz(e.target.value)}
                className="w-24 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right"
                placeholder="Center"
              />
              <span className="text-slate-500">MHz ±</span>
              <input
                type="number"
                step="any"
                value={customSpanMhz}
                onChange={(e) => setCustomSpanMhz(e.target.value)}
                className="w-16 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right"
                placeholder="BW"
              />
              <span className="text-slate-500">MHz</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenBandsModal}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 hover:border-sky-500 flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            RF Catalog
          </button>
          <button
            onClick={handleFitSweep}
            disabled={sweeping}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
            title="Set sweep wide enough around target band to see if resonance is too high or low"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Fit Sweep to Target
          </button>
          <button
            onClick={() => (connected ? onToggleContinuous() : onRunSweep())}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              continuous
                ? 'bg-emerald-600 text-white'
                : 'bg-sky-600 text-white hover:bg-sky-500'
            }`}
          >
            {connected ? (
              <>
                <RefreshCw className={`w-3.5 h-3.5 ${continuous ? 'animate-spin' : ''}`} />
                {continuous ? 'Stop Live Tune' : 'Start Live Tune'}
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Run Demo Sweep
              </>
            )}
          </button>
        </div>
      </div>

      {/* Hero Verdict + Acoustic Tuner Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Main Tuning Verdict & SWR Gauge */}
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {tune.targetName}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  ({formatFreqShort(tune.targetStartHz)} – {formatFreqShort(tune.targetStopHz)})
                </span>
              </div>
              <div className="flex items-baseline gap-4 mt-1 font-mono">
                <div>
                  <span className="text-[11px] text-slate-500 block font-sans">Band Avg SWR</span>
                  <span
                    className={`text-4xl font-bold tracking-tight ${
                      tune.inBandCount ? swrColor(tune.inBandAvgSwr) : 'text-slate-500'
                    }`}
                  >
                    {tune.inBandCount ? tune.inBandAvgSwr.toFixed(2) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block font-sans">Min / Max</span>
                  <span className="text-lg font-semibold text-slate-200">
                    {tune.inBandCount
                      ? `${tune.inBandMinSwr.toFixed(2)} – ${tune.inBandMaxSwr.toFixed(2)}`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block font-sans">Global Dip</span>
                  <span className="text-lg font-semibold text-sky-400">
                    {tune.globalMinSwr < 90
                      ? `${tune.globalMinSwr.toFixed(2)} @ ${formatFreqShort(tune.globalMinSwrHz)}`
                      : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border ${gradeBadge(tune.grade)}`}
              >
                {tune.grade}
              </span>
              {tune.inBandCount > 0 && (
                <span className="text-[11px] font-mono text-slate-400">
                  Best RL {tune.inBandBestRlDb.toFixed(1)} dB · ≤1.5: {tune.pctUnder15.toFixed(0)}% · ≤2.0:{' '}
                  {tune.pctUnder20.toFixed(0)}%
                </span>
              )}
              {tune.globalMinZ && (
                <span className="text-[11px] font-mono text-slate-500">
                  Dip Z: {formatImpedance(tune.globalMinZ)}
                </span>
              )}
            </div>
          </div>

          {/* SWR Visual Bar */}
          <div className="space-y-1">
            <div className="relative h-3 rounded-full overflow-hidden bg-slate-800 flex">
              <div className="h-full bg-emerald-500/40" style={{ width: '20%' }} />
              <div className="h-full bg-amber-500/40" style={{ width: '20%' }} />
              <div className="h-full bg-rose-500/35" style={{ width: '60%' }} />
              {tune.inBandCount > 0 && (
                <div
                  className="absolute top-0 bottom-0 w-1.5 -ml-0.5 bg-white shadow-[0_0_8px_#fff] rounded-full transition-all duration-150"
                  style={{ left: `${meterPct}%` }}
                />
              )}
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>1.0</span>
              <span className="text-emerald-400">1.5</span>
              <span className="text-amber-400">2.0</span>
              <span>2.5</span>
              <span>3.0</span>
              <span>3.5+</span>
            </div>
          </div>

          {/* Actionable Tuning Advice Banner */}
          <div className={`rounded-xl border p-3.5 flex items-start gap-3 ${actionStyle.box}`}>
            {actionStyle.icon}
            <div className="space-y-0.5">
              <div className="text-sm font-bold">{tune.headline}</div>
              <div className="text-xs opacity-90 leading-relaxed">{tune.advice}</div>
            </div>
          </div>
        </div>

        {/* Acoustic Tuning Card (Hands-Free Web Audio) */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Acoustic Live Tune
              </h3>
              <span className="text-[11px] font-mono text-sky-400">
                {audioEnabled ? `${Math.round(swrToPitchHz(audioSwr))} Hz` : 'Muted'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Higher pitch &amp; faster pulse = lower SWR. Bend or trim your antenna hands-free
              without looking at the screen.
            </p>

            <button
              onClick={() => setAudioEnabled((v) => !v)}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                audioEnabled
                  ? 'bg-emerald-600 text-white border-transparent shadow-lg shadow-emerald-950/40'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-sky-500'
              }`}
            >
              {audioEnabled ? (
                <>
                  <Volume2 className="w-4 h-4" /> Audio Feedback ON (Click to Mute)
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" /> Enable Audio Feedback
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Tone Style</label>
                <div className="grid grid-cols-2 rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 text-[11px]">
                  <button
                    onClick={() => setAudioMode('pulse')}
                    className={`py-1 rounded cursor-pointer ${
                      audioMode === 'pulse' ? 'bg-sky-600 text-white font-semibold' : ''
                    }`}
                  >
                    Pulse
                  </button>
                  <button
                    onClick={() => setAudioMode('continuous')}
                    className={`py-1 rounded cursor-pointer ${
                      audioMode === 'continuous' ? 'bg-sky-600 text-white font-semibold' : ''
                    }`}
                  >
                    Tone
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Track SWR</label>
                <select
                  value={audioSource}
                  onChange={(e) => setAudioSource(e.target.value as AudioSource)}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
                >
                  <option value="avg">Band Avg</option>
                  <option value="min">Band Min</option>
                  <option value="center">Center Freq</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Volume</span>
              <span className="font-mono">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Live VSWR Chart with Global Resonance Marker */}
      <div className="h-[360px]">
        <FrequencyChart
          kind="vswr"
          points={points}
          bands={chartBands}
          markers={[]}
          showBands
          showChannels={showChannels}
          dark={dark}
          focusFreqHz={tune.globalMinSwr < 90 ? tune.globalMinSwrHz : null}
        />
      </div>
    </div>
  );
};
