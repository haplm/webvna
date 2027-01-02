import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Link2,
  Pencil,
  Radio,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  buildAiLibrarySummary,
  computeLinkBudget,
  evaluateAntennaInBand,
  type BandAntennaEval,
  type UnitHealthStatus,
} from '../rf/advisor';
import { formatSourceTierLabel } from '../rf/antennaSpec';
import { computeBandStats, formatChannelMhz, formatFreqShort, type MarkerBand } from '../rf/math';
import { inferAntennaTaxonomy } from '../rf/taxonomy';
import { formatAntennaLabel, type SavedAntenna } from '../storage/antennaDb';

interface AntennaAdvisorPanelProps {
  savedAntennas: SavedAntenna[];
  selectedIds: string[];
  enabledBands: MarkerBand[];
  activeBandId: string;
  onEditAntenna: (id: string) => void;
  onSelectChannelFreq?: (freqHz: number) => void;
}

type AdvisorTab = 'vtx' | 'vrx' | 'link' | 'multiband';

function healthBadge(status: UnitHealthStatus): string {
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

function swrColor(swr: number): string {
  if (swr <= 1.5) return 'text-emerald-400';
  if (swr <= 2.0) return 'text-amber-400';
  return 'text-rose-400';
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 62) return 'text-sky-400';
  if (score >= 45) return 'text-amber-400';
  return 'text-rose-400';
}

function polBadge(pol: string): string {
  if (pol === 'RHCP') return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
  if (pol === 'LHCP') return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
  if (pol === 'Linear') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
}

export const AntennaAdvisorPanel: React.FC<AntennaAdvisorPanelProps> = ({
  savedAntennas,
  selectedIds,
  enabledBands,
  activeBandId,
  onEditAntenna,
  onSelectChannelFreq,
}) => {
  const [tab, setTab] = useState<AdvisorTab>('vtx');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [polFilter, setPolFilter] = useState<string>('ALL');
  const [bandId, setBandId] = useState<string>('');
  const [txId, setTxId] = useState<string>('');
  const [rxId, setRxId] = useState<string>('');
  const [copiedAi, setCopiedAi] = useState(false);

  // Sync chosen band with CompareView's focused band when it points to a concrete band
  useEffect(() => {
    const direct = enabledBands.find((b) => b.id === activeBandId);
    if (direct) {
      setBandId(direct.id);
    } else if (!enabledBands.some((b) => b.id === bandId)) {
      setBandId(enabledBands[0]?.id ?? '');
    }
  }, [activeBandId, enabledBands]);

  const targetBand = useMemo(
    () => enabledBands.find((b) => b.id === bandId) ?? enabledBands[0] ?? null,
    [enabledBands, bandId]
  );

  const scopedAntennas = useMemo(() => {
    if (scope === 'selected' && selectedIds.length > 0) {
      return savedAntennas.filter((a) => selectedIds.includes(a.id));
    }
    return savedAntennas;
  }, [savedAntennas, selectedIds, scope]);

  const availablePols = useMemo(() => {
    const set = new Set<string>();
    for (const a of scopedAntennas) {
      if (a.polarization) set.add(a.polarization);
    }
    return Array.from(set);
  }, [scopedAntennas]);

  const isMostlyNonFpvVideo = useMemo(() => {
    if (!scopedAntennas.length) return false;
    const fpvCount = scopedAntennas.filter(
      (a) => inferAntennaTaxonomy(a).application === 'fpv_video'
    ).length;
    return fpvCount < scopedAntennas.length / 2;
  }, [scopedAntennas]);

  useEffect(() => {
    if (isMostlyNonFpvVideo && tab !== 'multiband') {
      setTab('multiband');
    } else if (!isMostlyNonFpvVideo && tab === 'multiband') {
      setTab('vtx');
    }
  }, [isMostlyNonFpvVideo]);

  const multiBandRows = useMemo(() => {
    return scopedAntennas
      .filter((a) => polFilter === 'ALL' || (a.polarization || '') === polFilter)
      .map((a) => {
        const evalPrimary = targetBand ? evaluateAntennaInBand(a, targetBand) : null;
        const perBand = computeBandStats(enabledBands, a.points);
        const inRangeBands = perBand.filter((st) => st.pointsCount > 0);
        const avgSwrAll = inRangeBands.length
          ? inRangeBands.reduce((s, st) => s + st.avgSwr, 0) / inRangeBands.length
          : Infinity;
        return {
          antenna: a,
          evalPrimary,
          perBand,
          inRangeCount: inRangeBands.length,
          avgSwrAll,
        };
      })
      .filter((r) => r.inRangeCount > 0)
      .sort((a, b) => a.avgSwrAll - b.avgSwrAll);
  }, [scopedAntennas, polFilter, targetBand, enabledBands]);

  const evaluations = useMemo(() => {
    if (!targetBand) return [];
    const list = scopedAntennas
      .filter((a) => polFilter === 'ALL' || (a.polarization || '') === polFilter)
      .map((a) => evaluateAntennaInBand(a, targetBand));
    return list;
  }, [scopedAntennas, targetBand, polFilter]);

  const vtxRanked = useMemo(() => {
    return [...evaluations]
      .filter((e) => e.inBand)
      .sort((a, b) => {
        // Omnis always ahead of directional in VTX tab
        if (a.radiationType !== b.radiationType) {
          return a.radiationType === 'omni' ? -1 : 1;
        }
        return b.vtxScore - a.vtxScore || a.avgSwr - b.avgSwr;
      });
  }, [evaluations]);

  const vrxDirectional = useMemo(() => {
    return [...evaluations]
      .filter((e) => e.inBand && e.vrxSlot === 'directional')
      .sort((a, b) => b.vrxScore - a.vrxScore);
  }, [evaluations]);

  const vrxOmni = useMemo(() => {
    return [...evaluations]
      .filter((e) => e.inBand && e.vrxSlot === 'omni')
      .sort((a, b) => b.vrxScore - a.vrxScore);
  }, [evaluations]);

  // Auto-pick sensible TX & RX defaults for Link Budget when empty
  useEffect(() => {
    if (!evaluations.length) return;
    const inBandEvals = evaluations.filter((e) => e.inBand);
    if (!inBandEvals.length) return;

    const validTx = inBandEvals.some((e) => e.antenna.id === txId);
    let chosenTx = validTx ? txId : '';
    if (!chosenTx) {
      const bestTx =
        vtxRanked.find((e) => e.radiationType === 'omni' && e.vtxSafe) ?? vtxRanked[0];
      chosenTx = bestTx?.antenna.id ?? '';
      setTxId(chosenTx);
    }

    const validRx = inBandEvals.some((e) => e.antenna.id === rxId);
    if (!validRx) {
      const txEval = inBandEvals.find((e) => e.antenna.id === chosenTx);
      const txPol = txEval?.polarization || '';
      const samePolDir = vrxDirectional.find((e) => !txPol || e.polarization === txPol);
      const samePolOmni = vrxOmni.find(
        (e) => e.antenna.id !== chosenTx && (!txPol || e.polarization === txPol)
      );
      const pick = samePolDir ?? samePolOmni ?? vrxDirectional[0] ?? vrxOmni[0];
      if (pick) setRxId(pick.antenna.id);
    }
  }, [evaluations, vtxRanked, vrxDirectional, vrxOmni, txId, rxId]);

  const linkReport = useMemo(() => {
    if (!targetBand || !txId || !rxId) return null;
    const tx = savedAntennas.find((a) => a.id === txId);
    const rx = savedAntennas.find((a) => a.id === rxId);
    if (!tx || !rx) return null;
    return computeLinkBudget(tx, rx, targetBand);
  }, [savedAntennas, txId, rxId, targetBand]);

  const handleCopyAiSummary = async () => {
    const summary = buildAiLibrarySummary(scopedAntennas, enabledBands);
    const json = JSON.stringify(summary, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 2000);
    } catch {
      // Fallback download
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `webvna-ai-summary-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  if (!savedAntennas.length || !targetBand) {
    return null;
  }

  const renderRealizedGainCell = (e: BandAntennaEval) => {
    if (e.realizedGainAvgDb == null) {
      return (
        <button
          type="button"
          onClick={() => onEditAntenna(e.antenna.id)}
          className="text-[11px] text-slate-500 hover:text-sky-400 underline decoration-dotted cursor-pointer font-sans"
        >
          + Add spec
        </button>
      );
    }
    return (
      <div className="inline-flex flex-col items-end">
        <span className="font-bold text-slate-800 dark:text-slate-100">
          {e.realizedGainAvgDb.toFixed(2)}{' '}
          <span className="text-[10px] font-normal text-slate-400">{e.gainUnit}</span>
        </span>
        <span className="text-[10px] text-slate-500">
          {e.nominalGain?.toFixed(2)} − {e.avgMismatchLossDb.toFixed(2)}dB
          {e.gainFreqOffsetMhz != null && e.gainFreqOffsetMhz > 200 && (
            <span
              className="ml-1 text-amber-400"
              title={`Nominal gain rated at ${e.spec?.gain.atFreqMhz} MHz (~${e.gainFreqOffsetMhz} MHz from this band)`}
            >
              ⚠
            </span>
          )}
        </span>
      </div>
    );
  };

  const renderAntennaCell = (e: BandAntennaEval) => (
    <div className="flex items-center gap-1.5 min-w-0">
      <span
        className="w-2.5 h-2.5 rounded-full shrink-0"
        style={{ backgroundColor: e.antenna.color }}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
            {e.label}
          </span>
          {e.polarization && (
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${polBadge(e.polarization)}`}
            >
              {e.polarization}
            </span>
          )}
          {e.specOrigin === 'preset' && (
            <span
              className="px-1 py-0.2 rounded text-[9px] border border-sky-500/30 bg-sky-500/10 text-sky-400"
              title={`Using built-in preset: ${e.specPresetLabel} (${e.sourceTier ? formatSourceTierLabel(e.sourceTier) : ''})`}
            >
              Preset
            </span>
          )}
          {e.specOrigin === 'custom' && (
            <span
              className="px-1 py-0.2 rounded text-[9px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              title={`Custom spec (${e.sourceTier ? formatSourceTierLabel(e.sourceTier) : ''})`}
            >
              Spec
            </span>
          )}
          <button
            type="button"
            onClick={() => onEditAntenna(e.antenna.id)}
            title="Edit specs / AI prompt"
            className="p-0.5 text-slate-500 hover:text-sky-400 cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              VTX / VRX Advisor &amp; Link Budget
            </h3>
            <p className="text-[11px] text-slate-500">
              Combines your measured S11 mismatch loss with manufacturer / lab RF specs (reciprocity + FPV role safety)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {/* Band picker */}
          {enabledBands.length > 1 && (
            <select
              value={targetBand.id}
              onChange={(e) => setBandId(e.target.value)}
              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              {enabledBands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          {/* Scope toggle */}
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${
                scope === 'all'
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              All ({savedAntennas.length})
            </button>
            <button
              type="button"
              disabled={!selectedIds.length}
              onClick={() => setScope('selected')}
              className={`px-2 py-0.5 rounded-md cursor-pointer disabled:opacity-40 ${
                scope === 'selected'
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              Selected ({selectedIds.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyAiSummary()}
            title="Copy compact JSON summary of all antennas (metrics + specs, no raw sweeps) for AI chat"
            className="px-2.5 py-1 rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
          >
            {copiedAi ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied AI JSON
              </>
            ) : (
              <>
                <Bot className="w-3.5 h-3.5" /> Copy AI Summary
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sub-tabs + Polarization Filter */}
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('vtx')}
            className={`px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'vtx'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            Best for VTX (Drone TX)
          </button>
          <button
            type="button"
            onClick={() => setTab('vrx')}
            className={`px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'vrx'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Best for VRX (Goggles RX)
          </button>
          <button
            type="button"
            onClick={() => setTab('link')}
            className={`px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'link'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Link Budget Pairer
          </button>
          <button
            type="button"
            onClick={() => setTab('multiband')}
            className={`px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'multiband'
                ? 'bg-amber-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            HAM / Multi-Band
          </button>
        </div>

        {/* Polarization pills */}
        {availablePols.length > 0 && tab !== 'link' && (
          <div className="flex items-center gap-1 text-[11px]">
            <span className="text-slate-500 mr-0.5">Polarization:</span>
            {['ALL', ...availablePols].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPolFilter(p)}
                className={`px-2 py-0.5 rounded-md border cursor-pointer ${
                  polFilter === p
                    ? 'bg-sky-600 text-white border-transparent font-semibold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:border-sky-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: VTX (Drone TX) */}
      {tab === 'vtx' && (
        <div className="p-3.5 space-y-2.5">
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>
              Band: <b className="text-slate-700 dark:text-slate-200">{targetBand.name}</b> (
              {formatFreqShort(targetBand.startHz)} – {formatFreqShort(targetBand.stopHz)}) · Low SWR protects your VTX PA; never mix RHCP &amp; LHCP.
            </span>
          </div>

          {vtxRanked.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No saved antennas cover {targetBand.name} with this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="py-1.5 pr-2">Rank</th>
                    <th className="py-1.5 px-2">Antenna</th>
                    <th className="py-1.5 px-2">Unit Health</th>
                    <th className="py-1.5 px-2 text-right">Avg / Max SWR</th>
                    <th className="py-1.5 px-2 text-right">Realized Gain</th>
                    <th className="py-1.5 px-2 text-right">Axial Ratio</th>
                    <th className="py-1.5 px-2 text-right">VTX Score</th>
                    <th className="py-1.5 pl-2">Verdict / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {vtxRanked.map((e, idx) => (
                    <tr
                      key={e.antenna.id}
                      className={
                        !e.vtxSafe && e.radiationType === 'omni'
                          ? 'bg-rose-500/5'
                          : idx === 0 && e.vtxSafe
                            ? 'bg-emerald-500/5'
                            : ''
                      }
                    >
                      <td className="py-2 pr-2 font-mono text-slate-500">
                        {idx === 0 && e.vtxSafe ? (
                          <span className="text-emerald-400 font-bold">🏆 1</span>
                        ) : (
                          idx + 1
                        )}
                      </td>
                      <td className="py-2 px-2">{renderAntennaCell(e)}</td>
                      <td className="py-2 px-2">
                        <span
                          title={e.health.detail}
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${healthBadge(e.health.status)}`}
                        >
                          {e.health.label}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono">
                        <span className={`font-bold ${swrColor(e.avgSwr)}`}>
                          {e.avgSwr.toFixed(2)}
                        </span>
                        <span className="text-slate-500"> / </span>
                        <span className={swrColor(e.maxSwr)}>{e.maxSwr.toFixed(2)}</span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono">
                        {renderRealizedGainCell(e)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-400">
                        {e.axialRatioDb != null ? `${e.axialRatioDb.toFixed(2)} dB` : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono">
                        <span className={`font-bold ${scoreColor(e.vtxScore)}`}>
                          {e.vtxScore}
                        </span>
                        <span className="text-[10px] text-slate-500">/100</span>
                      </td>
                      <td className="py-2 pl-2 max-w-[260px]">
                        <div
                          className={`font-semibold text-[11px] ${
                            e.radiationType === 'directional'
                              ? 'text-slate-400'
                              : e.vtxSafe
                                ? 'text-slate-700 dark:text-slate-200'
                                : 'text-rose-400'
                          }`}
                        >
                          {e.vtxVerdict}
                        </div>
                        {e.vtxWarnings[0] && (
                          <div className="text-[10px] text-amber-400/90 leading-snug">
                            {e.vtxWarnings[0]}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VRX (Goggles RX) */}
      {tab === 'vrx' && (
        <div className="p-3.5 space-y-4">
          <div className="text-[11px] text-slate-500">
            On diversity goggles, pair one <b>Directional</b> (range &amp; penetration) with one <b>Omni</b> (close-range &amp; behind-head coverage) of the <b>same polarization</b>. SWR is less critical on RX than Gain &amp; Axial Ratio.
          </div>

          {/* Directional Slot */}
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Directional Slot (Patch / Crosshair) · {vrxDirectional.length}
            </h4>
            {vrxDirectional.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">
                No directional antennas found in this band / polarization filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-1 pr-2">#</th>
                      <th className="py-1 px-2">Antenna</th>
                      <th className="py-1 px-2">Health</th>
                      <th className="py-1 px-2 text-right">Realized Gain</th>
                      <th className="py-1 px-2 text-right">Axial Ratio</th>
                      <th className="py-1 px-2 text-right">Beamwidth</th>
                      <th className="py-1 px-2 text-right">Avg SWR</th>
                      <th className="py-1 pl-2 text-right">VRX Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                    {vrxDirectional.map((e, idx) => (
                      <tr key={e.antenna.id} className={idx === 0 ? 'bg-emerald-500/5' : ''}>
                        <td className="py-2 pr-2 font-mono">
                          {idx === 0 ? <span className="text-emerald-400 font-bold">🏆 1</span> : idx + 1}
                        </td>
                        <td className="py-2 px-2">{renderAntennaCell(e)}</td>
                        <td className="py-2 px-2">
                          <span
                            title={e.health.detail}
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${healthBadge(e.health.status)}`}
                          >
                            {e.health.label}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">{renderRealizedGainCell(e)}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-400">
                          {e.axialRatioDb != null ? `${e.axialRatioDb.toFixed(2)} dB` : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-400">
                          {e.beamwidthDeg != null ? `${e.beamwidthDeg}°` : '—'}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono ${swrColor(e.avgSwr)}`}>
                          {e.avgSwr.toFixed(2)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono">
                          <span className={`font-bold ${scoreColor(e.vrxScore)}`}>{e.vrxScore}</span>
                          <span className="text-[10px] text-slate-500">/100</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Omni Diversity Slot */}
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
              Omni Diversity Slot · {vrxOmni.length}
            </h4>
            {vrxOmni.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">
                No omni antennas found in this band / polarization filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-1 pr-2">#</th>
                      <th className="py-1 px-2">Antenna</th>
                      <th className="py-1 px-2">Health</th>
                      <th className="py-1 px-2 text-right">Realized Gain</th>
                      <th className="py-1 px-2 text-right">Axial Ratio</th>
                      <th className="py-1 px-2 text-right">Avg SWR / ML</th>
                      <th className="py-1 px-2 text-right">VRX Score</th>
                      <th className="py-1 pl-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                    {vrxOmni.map((e, idx) => (
                      <tr key={e.antenna.id} className={idx === 0 ? 'bg-sky-500/5' : ''}>
                        <td className="py-2 pr-2 font-mono">
                          {idx === 0 ? <span className="text-sky-400 font-bold">🏆 1</span> : idx + 1}
                        </td>
                        <td className="py-2 px-2">{renderAntennaCell(e)}</td>
                        <td className="py-2 px-2">
                          <span
                            title={e.health.detail}
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${healthBadge(e.health.status)}`}
                          >
                            {e.health.label}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">{renderRealizedGainCell(e)}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-400">
                          {e.axialRatioDb != null ? `${e.axialRatioDb.toFixed(2)} dB` : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          <span className={swrColor(e.avgSwr)}>{e.avgSwr.toFixed(2)}</span>
                          <span className="text-slate-500"> · {e.avgMismatchLossDb.toFixed(2)}dB</span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          <span className={`font-bold ${scoreColor(e.vrxScore)}`}>{e.vrxScore}</span>
                          <span className="text-[10px] text-slate-500">/100</span>
                        </td>
                        <td className="py-2 pl-2 text-[11px] text-slate-400 max-w-[230px]">
                          {e.vrxNotes[0] || e.vrxVerdict}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: HAM / Multi-Band Ranking */}
      {tab === 'multiband' && (
        <div className="p-3.5 space-y-2.5">
          <div className="text-[11px] text-slate-500">
            Compares antennas across all active bands simultaneously (ideal for <b>2m/70cm HAM HTs</b>, PMR446, LoRa, and RC Control). Note: HT whips require a radio/hand counterpoise for true in-hand 2m SWR.
          </div>

          {multiBandRows.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No saved antennas overlap the currently active bands. Use &ldquo;Change Bands&rdquo; or filter by domain to switch bands.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="py-1.5 pr-2">#</th>
                    <th className="py-1.5 px-2">Antenna</th>
                    <th className="py-1.5 px-2">Health</th>
                    {enabledBands.map((b) => (
                      <th key={b.id} className="py-1.5 px-2 text-right">
                        {b.name.split(' ')[0]} Avg / Max
                      </th>
                    ))}
                    <th className="py-1.5 pl-2 text-right">Combined Avg SWR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {multiBandRows.map((row, idx) => (
                    <tr key={row.antenna.id} className={idx === 0 ? 'bg-emerald-500/5' : ''}>
                      <td className="py-2 pr-2 font-mono">
                        {idx === 0 ? <span className="text-emerald-400 font-bold">🏆 1</span> : idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        {row.evalPrimary ? renderAntennaCell(row.evalPrimary) : formatAntennaLabel(row.antenna)}
                      </td>
                      <td className="py-2 px-2">
                        {row.evalPrimary && (
                          <span
                            title={row.evalPrimary.health.detail}
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${healthBadge(row.evalPrimary.health.status)}`}
                          >
                            {row.evalPrimary.health.label}
                          </span>
                        )}
                      </td>
                      {row.perBand.map((st) => (
                        <td key={st.band.id} className="py-2 px-2 text-right font-mono">
                          {st.pointsCount > 0 ? (
                            <>
                              <span className={`font-bold ${swrColor(st.avgSwr)}`}>
                                {st.avgSwr.toFixed(2)}
                              </span>
                              <span className="text-slate-500"> / </span>
                              <span className={swrColor(st.maxSwr)}>{st.maxSwr.toFixed(2)}</span>
                            </>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      ))}
                      <td className={`py-2 pl-2 text-right font-mono font-bold ${swrColor(row.avgSwrAll)}`}>
                        {row.avgSwrAll.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Link Budget Pairer */}
      {tab === 'link' && (
        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-sky-400 mb-1">
                Drone TX Antenna (VTX)
              </label>
              <select
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {savedAntennas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAntennaLabel(a)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-emerald-400 mb-1">
                Goggles RX Antenna (VRX)
              </label>
              <select
                value={rxId}
                onChange={(e) => setRxId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {savedAntennas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAntennaLabel(a)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {linkReport && (
            <>
              {/* Polarization & Warnings Banner */}
              <div
                className={`px-3 py-2 rounded-lg border text-xs flex items-start gap-2 ${
                  linkReport.polarizationStatus === 'cross_polar'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                    : linkReport.polarizationStatus === 'linear_circular'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      : linkReport.polarizationStatus === 'matched'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-700 bg-slate-800/40 text-slate-400'
                }`}
              >
                {linkReport.polarizationStatus === 'cross_polar' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                ) : linkReport.polarizationStatus === 'matched' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <div className="font-semibold">{linkReport.polarizationNote}</div>
                  {linkReport.warnings.map((w, i) => (
                    <div key={i} className="text-[11px] opacity-90">
                      • {w}
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Avg Link Gain (TX+RX)
                  </div>
                  <div className="text-base font-bold font-mono text-emerald-400 mt-0.5">
                    {linkReport.avgTotalRealizedGainDb != null
                      ? `${linkReport.avgTotalRealizedGainDb >= 0 ? '+' : ''}${linkReport.avgTotalRealizedGainDb.toFixed(2)} dB`
                      : 'Need specs'}
                  </div>
                  {linkReport.worstTotalRealizedGainDb != null && (
                    <div className="text-[10px] font-mono text-slate-500">
                      Worst ch: {linkReport.worstTotalRealizedGainDb.toFixed(2)} dB
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Combined Mismatch Loss
                  </div>
                  <div className="text-base font-bold font-mono text-sky-400 mt-0.5">
                    −{linkReport.avgTotalMismatchLossDb.toFixed(2)} dB
                  </div>
                  <div className="text-[10px] text-slate-500">TX + RX avg in band</div>
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Best Channel
                  </div>
                  {linkReport.bestChannel ? (
                    <button
                      type="button"
                      onClick={() => onSelectChannelFreq?.(linkReport.bestChannel!.freqHz)}
                      className="text-left cursor-pointer group"
                    >
                      <div className="text-base font-bold font-mono text-emerald-400 group-hover:underline mt-0.5">
                        {linkReport.bestChannel.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {formatChannelMhz(linkReport.bestChannel.freqHz)}
                      </div>
                    </button>
                  ) : (
                    <div className="text-sm text-slate-500 mt-1">—</div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Weakest Channel
                  </div>
                  {linkReport.worstChannel ? (
                    <button
                      type="button"
                      onClick={() => onSelectChannelFreq?.(linkReport.worstChannel!.freqHz)}
                      className="text-left cursor-pointer group"
                    >
                      <div className="text-base font-bold font-mono text-amber-400 group-hover:underline mt-0.5">
                        {linkReport.worstChannel.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        TX SWR {linkReport.worstChannel.txSwr.toFixed(2)} · RX SWR{' '}
                        {linkReport.worstChannel.rxSwr.toFixed(2)}
                      </div>
                    </button>
                  ) : (
                    <div className="text-sm text-slate-500 mt-1">—</div>
                  )}
                </div>
              </div>

              {/* Per-Channel Link Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse font-mono">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 font-sans">
                      <th className="py-1.5 pr-2">Channel</th>
                      <th className="py-1.5 px-2 text-right">TX SWR (ML)</th>
                      <th className="py-1.5 px-2 text-right">RX SWR (ML)</th>
                      <th className="py-1.5 px-2 text-right">TX Realized</th>
                      <th className="py-1.5 px-2 text-right">RX Realized</th>
                      <th className="py-1.5 pl-2 text-right">Total Link Gain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                    {linkReport.channels.map((ch) => {
                      const isBest =
                        linkReport.bestChannel && ch.label === linkReport.bestChannel.label;
                      return (
                        <tr
                          key={ch.label + ch.freqHz}
                          onClick={() => onSelectChannelFreq?.(ch.freqHz)}
                          className={`cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/40 ${
                            isBest ? 'bg-emerald-500/5' : ''
                          }`}
                        >
                          <td className="py-1.5 pr-2">
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {ch.label}
                            </span>{' '}
                            <span className="text-[10px] text-slate-500">
                              {formatChannelMhz(ch.freqHz)}
                            </span>
                          </td>
                          {ch.inRange ? (
                            <>
                              <td className="py-1.5 px-2 text-right">
                                <span className={swrColor(ch.txSwr)}>{ch.txSwr.toFixed(2)}</span>{' '}
                                <span className="text-[10px] text-slate-500">
                                  (−{ch.txMlDb.toFixed(2)}dB)
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-right">
                                <span className={swrColor(ch.rxSwr)}>{ch.rxSwr.toFixed(2)}</span>{' '}
                                <span className="text-[10px] text-slate-500">
                                  (−{ch.rxMlDb.toFixed(2)}dB)
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-right text-slate-300">
                                {ch.txRealizedGainDb != null
                                  ? `${ch.txRealizedGainDb.toFixed(2)} dB`
                                  : '—'}
                              </td>
                              <td className="py-1.5 px-2 text-right text-slate-300">
                                {ch.rxRealizedGainDb != null
                                  ? `${ch.rxRealizedGainDb.toFixed(2)} dB`
                                  : '—'}
                              </td>
                              <td className="py-1.5 pl-2 text-right font-bold">
                                {ch.totalRealizedGainDb != null ? (
                                  <span
                                    className={
                                      ch.totalRealizedGainDb < 0
                                        ? 'text-rose-400'
                                        : isBest
                                          ? 'text-emerald-400'
                                          : 'text-sky-300'
                                    }
                                  >
                                    {ch.totalRealizedGainDb >= 0 ? '+' : ''}
                                    {ch.totalRealizedGainDb.toFixed(2)} dB
                                  </span>
                                ) : (
                                  <span className="text-slate-500 font-sans font-normal">
                                    −{(ch.txMlDb + ch.rxMlDb).toFixed(2)} dB loss
                                  </span>
                                )}
                              </td>
                            </>
                          ) : (
                            <td colSpan={5} className="py-1.5 px-2 text-right text-slate-500 font-sans">
                              out of sweep
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
