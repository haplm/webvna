import React from 'react';
import { X } from 'lucide-react';
import {
  findNearestPoint,
  formatChannelMhz,
  formatFreqShort,
  formatImpedance,
  formatReactanceEquiv,
  s11ToImpedance,
  s11ToSwr,
  sToLogMagDb,
  type BandGrade,
  type BandStats,
  type StandaloneMarker,
  type SweepPoint,
} from '../rf/math';

interface BandStatsSidebarProps {
  stats: BandStats[];
  markers: StandaloneMarker[];
  points: SweepPoint[];
  onSnapMarker: (freqHz: number) => void;
  onRemoveMarker: (id: string) => void;
  onOpenBands: () => void;
  onOpenMarkers: () => void;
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

function swrColorClass(swr: number): string {
  if (swr <= 1.5) return 'text-emerald-400';
  if (swr <= 2.0) return 'text-amber-400';
  return 'text-rose-400';
}

export const BandStatsSidebar: React.FC<BandStatsSidebarProps> = ({
  stats,
  markers,
  points,
  onSnapMarker,
  onRemoveMarker,
  onOpenBands,
  onOpenMarkers,
}) => {
  const fLo = points.length ? points[0].freq : 0;
  const fHi = points.length ? points[points.length - 1].freq : 0;

  let minSwr = Infinity;
  let minSwrPt: SweepPoint | null = null;
  let minS21 = Infinity;
  let maxS21 = -Infinity;
  for (const p of points) {
    const swr = s11ToSwr(p.s11);
    if (swr < minSwr) {
      minSwr = swr;
      minSwrPt = p;
    }
    const g21 = sToLogMagDb(p.s21);
    if (g21 < minS21) minS21 = g21;
    if (g21 > maxS21) maxS21 = g21;
  }

  return (
    <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 h-full overflow-y-auto space-y-3 pr-1">
      {/* Band Match Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Band Match
          </h2>
          <button
            onClick={onOpenBands}
            className="text-xs text-sky-500 hover:text-sky-400 font-medium cursor-pointer"
          >
            Configure
          </button>
        </div>

        {stats.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No bands active. Click <span className="text-sky-400">Configure</span> to pick FPV, HAM, PMR, IoT, or Wi-Fi bands.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.map((st) => (
              <div
                key={st.band.id}
                style={{ borderColor: st.band.color + '88' }}
                className="rounded-lg border bg-slate-50 dark:bg-slate-950/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.band.color }}
                      />
                      <span className="text-xs font-semibold truncate">{st.band.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {formatFreqShort(st.band.startHz)} – {formatFreqShort(st.band.stopHz)}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${gradeBadgeClass(st.grade)}`}
                  >
                    {st.grade}
                  </span>
                </div>

                {st.pointsCount === 0 ? (
                  <p className="text-[11px] text-slate-500">No sweep points in this band.</p>
                ) : (
                  <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                    <div>
                      SWR <b className="text-slate-900 dark:text-white">min {st.minSwr.toFixed(2)}</b>{' '}
                      <span className="text-slate-500">@ {formatFreqShort(st.minSwrFreq)}</span> · avg{' '}
                      <b>{st.avgSwr.toFixed(2)}</b> ·{' '}
                      <b className={swrColorClass(st.maxSwr)}>max {st.maxSwr.toFixed(2)}</b>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      S11 {st.bestRlDb.toFixed(1)} / {st.worstRlDb.toFixed(1)} dB · Refl ≤{' '}
                      {st.worstReflectedPct.toFixed(1)}% ({st.worstMismatchLossDb.toFixed(2)} dB) · ≤1.5:{' '}
                      <b className="text-slate-700 dark:text-slate-200">{st.pctUnder15.toFixed(0)}%</b> · ≤2.0:{' '}
                      <b className="text-slate-700 dark:text-slate-200">{st.pctUnder20.toFixed(0)}%</b>
                    </div>
                  </div>
                )}

                {st.channels.length > 0 && (
                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800/80 space-y-1">
                    {st.channels.map((ch) => (
                      <div
                        key={ch.label + ch.targetFreqHz}
                        className="grid grid-cols-[48px_72px_38px_54px_1fr] items-center gap-1 text-[11px] font-mono"
                      >
                        <button
                          onClick={() => onSnapMarker(ch.targetFreqHz)}
                          title={`Snap Marker 1 to ${ch.label}`}
                          className="text-left px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 hover:bg-sky-500/20 hover:text-sky-400 font-semibold truncate cursor-pointer transition-colors"
                        >
                          {ch.label}
                        </button>
                        <span className="text-slate-500 text-right">{formatChannelMhz(ch.targetFreqHz)}</span>
                        {ch.inRange ? (
                          <>
                            <span className={`font-bold text-right ${swrColorClass(ch.swr)}`}>
                              {ch.swr.toFixed(2)}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 text-right">
                              {ch.rlDb.toFixed(1)}dB
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 text-right truncate">
                              {ch.rOhm.toFixed(0)}
                              {ch.xOhm >= 0 ? '+' : ''}
                              {ch.xOhm.toFixed(0)}jΩ
                            </span>
                          </>
                        ) : (
                          <span className="col-span-3 text-slate-500/60 text-right">out of sweep</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Standalone Markers Section */}
      {markers.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Markers ({markers.length})
            </h2>
            <button
              onClick={onOpenMarkers}
              className="text-xs text-sky-500 hover:text-sky-400 font-medium cursor-pointer"
            >
              Configure
            </button>
          </div>
          <div className="space-y-1.5">
            {markers.map((m, idx) => {
              const inRange = points.length > 0 && m.freqHz >= fLo && m.freqHz <= fHi;
              const pt = inRange ? findNearestPoint(points, m.freqHz) : null;
              const z = pt ? s11ToImpedance(pt.s11) : null;
              const swr = pt ? s11ToSwr(pt.s11) : 0;
              return (
                <div
                  key={m.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2 text-[11px] font-mono space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.name || `M${idx + 1}`}
                      </span>
                      <span className="text-slate-500">{formatFreqShort(m.freqHz)}</span>
                    </div>
                    <button
                      onClick={() => onRemoveMarker(m.id)}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      title="Remove marker"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pt && z ? (
                    <div className="flex flex-wrap items-center justify-between gap-x-2 text-slate-500 dark:text-slate-400">
                      <span>
                        SWR <b className={swrColorClass(swr)}>{swr.toFixed(2)}</b>
                      </span>
                      <span>{sToLogMagDb(pt.s11).toFixed(1)} dB</span>
                      <span>{formatImpedance(z)}</span>
                      <span>{formatReactanceEquiv(pt.freq, z.im)}</span>
                    </div>
                  ) : (
                    <div className="text-slate-500/70">out of sweep</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sweep Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-1.5 text-xs">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Sweep Summary
        </h2>
        {minSwrPt ? (
          <div className="space-y-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Min SWR</span>
              <span>
                <b className={swrColorClass(minSwr)}>{minSwr.toFixed(3)}</b> @ {formatFreqShort(minSwrPt.freq)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Best Return Loss</span>
              <span>{sToLogMagDb(minSwrPt.s11).toFixed(2)} dB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">S21 Range</span>
              <span>
                {minS21.toFixed(1)} .. {maxS21.toFixed(1)} dB
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Points</span>
              <span>{points.length}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">No sweep data loaded.</p>
        )}
      </div>
    </aside>
  );
};
