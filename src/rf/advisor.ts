import {
  cAbs,
  computeBandStats,
  findNearestPoint,
  s11ToSwr,
  type Complex,
  type MarkerBand,
  type SweepPoint,
} from './math';
import {
  matchAntennaSpecPreset,
  type AntennaSpec,
  type GainUnit,
  type RadiationType,
  type SpecSourceTier,
} from './antennaSpec';
import { formatAntennaLabel, type PolarizationOption, type SavedAntenna } from '../storage/antennaDb';
import { inferAntennaTaxonomy } from './taxonomy';

export function s11ToMismatchLossDb(s11: Complex): number {
  const gamma = Math.min(0.9999, cAbs(s11));
  return -10 * Math.log10(Math.max(1e-6, 1 - gamma * gamma));
}

export interface ResolvedSpec {
  spec: AntennaSpec | null;
  origin: 'custom' | 'preset' | 'none';
  presetLabel?: string;
}

export function resolveEffectiveSpec(
  antenna: Pick<SavedAntenna, 'name' | 'spec'>
): ResolvedSpec {
  if (antenna.spec) {
    return { spec: antenna.spec, origin: 'custom' };
  }
  const preset = matchAntennaSpecPreset(antenna.name);
  if (preset) {
    return { spec: preset.spec, origin: 'preset', presetLabel: preset.label };
  }
  return { spec: null, origin: 'none' };
}

/**
 * Evaluate nominal spec gain at a given frequency (Hz).
 * Uses linear interpolation on `spec.gain.curve` when available, otherwise `spec.gain.value`.
 */
export function getSpecGainAtFreq(
  spec: AntennaSpec | null,
  freqHz: number
): {
  gain: number | null;
  unit: GainUnit;
  fromCurve: boolean;
  freqOffsetMhz: number | null;
} {
  if (!spec) {
    return { gain: null, unit: 'dBic', fromCurve: false, freqOffsetMhz: null };
  }
  const freqMhz = freqHz / 1e6;
  const curve = spec.gain.curve;
  if (curve && curve.length >= 2) {
    if (freqMhz <= curve[0].freqMhz) {
      return {
        gain: curve[0].gain,
        unit: spec.gain.unit,
        fromCurve: true,
        freqOffsetMhz: Math.round(curve[0].freqMhz - freqMhz),
      };
    }
    const last = curve[curve.length - 1];
    if (freqMhz >= last.freqMhz) {
      return {
        gain: last.gain,
        unit: spec.gain.unit,
        fromCurve: true,
        freqOffsetMhz: Math.round(freqMhz - last.freqMhz),
      };
    }
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i];
      const b = curve[i + 1];
      if (freqMhz >= a.freqMhz && freqMhz <= b.freqMhz) {
        const span = b.freqMhz - a.freqMhz;
        const t = span > 0 ? (freqMhz - a.freqMhz) / span : 0;
        return {
          gain: a.gain + t * (b.gain - a.gain),
          unit: spec.gain.unit,
          fromCurve: true,
          freqOffsetMhz: 0,
        };
      }
    }
  }

  const offset =
    spec.gain.atFreqMhz != null ? Math.round(Math.abs(freqMhz - spec.gain.atFreqMhz)) : null;
  return {
    gain: spec.gain.value,
    unit: spec.gain.unit,
    fromCurve: false,
    freqOffsetMhz: offset,
  };
}

export type UnitHealthStatus = 'in_spec' | 'marginal' | 'out_of_spec' | 'shifted' | 'no_spec';

export interface UnitHealthReport {
  status: UnitHealthStatus;
  label: string;
  detail: string;
  measuredAvgSwrInSpecBand: number | null;
  measuredMaxSwrInSpecBand: number | null;
  specMaxSwr: number | null;
}

/**
 * Compares measured S11 sweep against manufacturer bandwidth & max SWR spec
 * to detect damaged, detuned, or frequency-shifted individual antenna units.
 */
export function evaluateUnitHealth(
  points: SweepPoint[],
  spec: AntennaSpec | null,
  focusBand?: MarkerBand | null
): UnitHealthReport {
  if (!points.length || !spec) {
    return {
      status: 'no_spec',
      label: 'No Spec',
      detail: 'Add manufacturer specs to verify unit health.',
      measuredAvgSwrInSpecBand: null,
      measuredMaxSwrInSpecBand: null,
      specMaxSwr: null,
    };
  }

  const specMaxSwr = spec.bandwidth.specMaxSwr ?? 1.8;
  const targetStartHz =
    focusBand != null
      ? focusBand.startHz
      : spec.bandwidth.minMhz != null
        ? spec.bandwidth.minMhz * 1e6
        : points[0].freq;
  const targetStopHz =
    focusBand != null
      ? focusBand.stopHz
      : spec.bandwidth.maxMhz != null
        ? spec.bandwidth.maxMhz * 1e6
        : points[points.length - 1].freq;

  // Intersect spec bandwidth (when available) with target band & sweep range
  const effStart = Math.max(
    points[0].freq,
    targetStartHz,
    spec.bandwidth.minMhz != null ? spec.bandwidth.minMhz * 1e6 : 0
  );
  const effStop = Math.min(
    points[points.length - 1].freq,
    targetStopHz,
    spec.bandwidth.maxMhz != null ? spec.bandwidth.maxMhz * 1e6 : Infinity
  );

  const inRange = points.filter((p) => p.freq >= effStart && p.freq <= effStop);
  if (!inRange.length) {
    return {
      status: 'no_spec',
      label: 'Out of Range',
      detail: 'Sweep does not overlap the specified operating band.',
      measuredAvgSwrInSpecBand: null,
      measuredMaxSwrInSpecBand: null,
      specMaxSwr,
    };
  }

  let sum = 0;
  let maxSwr = 0;
  let minSwr = Infinity;
  let minFreq = inRange[0].freq;
  for (const p of inRange) {
    const s = s11ToSwr(p.s11);
    sum += s;
    if (s > maxSwr) maxSwr = s;
    if (s < minSwr) {
      minSwr = s;
      minFreq = p.freq;
    }
  }
  const avgSwr = sum / inRange.length;

  // Also check global best across entire sweep to spot frequency-shifted units
  let globalMinSwr = Infinity;
  let globalMinFreq = points[0].freq;
  for (const p of points) {
    const s = s11ToSwr(p.s11);
    if (s < globalMinSwr) {
      globalMinSwr = s;
      globalMinFreq = p.freq;
    }
  }

  const bandCenterHz = (effStart + effStop) / 2;
  const bandHalfSpanHz = Math.max(50e6, (effStop - effStart) / 2);

  // Clean in-spec
  if (avgSwr <= specMaxSwr && maxSwr <= Math.max(specMaxSwr + 0.35, 2.0)) {
    return {
      status: 'in_spec',
      label: 'In Spec',
      detail: `Avg SWR ${avgSwr.toFixed(2)} (max ${maxSwr.toFixed(2)}) meets spec <= ${specMaxSwr.toFixed(2)}.`,
      measuredAvgSwrInSpecBand: avgSwr,
      measuredMaxSwrInSpecBand: maxSwr,
      specMaxSwr,
    };
  }

  // Frequency shifted: good dip exists elsewhere in sweep, but band center is poor
  if (
    globalMinSwr <= 1.45 &&
    Math.abs(globalMinFreq - bandCenterHz) > bandHalfSpanHz * 0.9 &&
    avgSwr > Math.max(specMaxSwr + 0.25, 1.85)
  ) {
    return {
      status: 'shifted',
      label: 'Freq Shifted',
      detail: `Resonates at ${(globalMinFreq / 1e6).toFixed(0)} MHz (SWR ${globalMinSwr.toFixed(2)}), but avg SWR in band is ${avgSwr.toFixed(2)} (max ${maxSwr.toFixed(2)}).`,
      measuredAvgSwrInSpecBand: avgSwr,
      measuredMaxSwrInSpecBand: maxSwr,
      specMaxSwr,
    };
  }

  // Out of spec (likely damaged, poor coax/connector, or severely detuned)
  if (avgSwr > Math.max(specMaxSwr + 0.5, 2.0) || maxSwr >= 3.0) {
    return {
      status: 'out_of_spec',
      label: 'Out of Spec',
      detail: `Measured avg SWR ${avgSwr.toFixed(2)} / max ${maxSwr.toFixed(2)} far exceeds spec <= ${specMaxSwr.toFixed(2)} (min ${minSwr.toFixed(2)} @ ${(minFreq / 1e6).toFixed(0)} MHz).`,
      measuredAvgSwrInSpecBand: avgSwr,
      measuredMaxSwrInSpecBand: maxSwr,
      specMaxSwr,
    };
  }

  return {
    status: 'marginal',
    label: 'Marginal',
    detail: `Avg SWR ${avgSwr.toFixed(2)} / max ${maxSwr.toFixed(2)} slightly above spec <= ${specMaxSwr.toFixed(2)}.`,
    measuredAvgSwrInSpecBand: avgSwr,
    measuredMaxSwrInSpecBand: maxSwr,
    specMaxSwr,
  };
}

export interface BandAntennaEval {
  antenna: SavedAntenna;
  label: string;
  polarization: PolarizationOption;
  radiationType: RadiationType;
  spec: AntennaSpec | null;
  specOrigin: 'custom' | 'preset' | 'none';
  specPresetLabel?: string;
  sourceTier: SpecSourceTier | null;
  inBand: boolean;

  // Measured S11 metrics in target band
  minSwr: number;
  avgSwr: number;
  maxSwr: number;
  pctUnder15: number;
  pctUnder20: number;
  avgMismatchLossDb: number;
  maxMismatchLossDb: number;

  // Combined Spec + S11 metrics
  nominalGain: number | null;
  gainUnit: GainUnit;
  gainFreqOffsetMhz: number | null;
  realizedGainAvgDb: number | null;
  realizedGainWorstDb: number | null;
  axialRatioDb: number | null;
  beamwidthDeg: number | null;

  health: UnitHealthReport;

  // Role recommendations
  vtxSafe: boolean;
  vtxScore: number; // 0..100
  vtxVerdict: string;
  vtxWarnings: string[];

  vrxScore: number; // 0..100
  vrxSlot: 'directional' | 'omni';
  vrxVerdict: string;
  vrxNotes: string[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Evaluate a single saved antenna across a chosen MarkerBand for both VTX (drone TX)
 * and VRX (goggles RX) roles, combining measured S11 mismatch loss with manufacturer/lab specs.
 */
export function evaluateAntennaInBand(
  antenna: SavedAntenna,
  band: MarkerBand
): BandAntennaEval {
  const resolved = resolveEffectiveSpec(antenna);
  const spec = resolved.spec;
  const radiationType: RadiationType =
    spec?.radiationType ??
    (/patch|crosshair|yagi|helical|moxon|x-?air/i.test(antenna.name) ? 'directional' : 'omni');

  const inBandPts = antenna.points.filter(
    (p) => p.freq >= band.startHz && p.freq <= band.stopHz
  );
  const health = evaluateUnitHealth(antenna.points, spec, band);

  if (!inBandPts.length) {
    return {
      antenna,
      label: formatAntennaLabel(antenna),
      polarization: antenna.polarization ?? '',
      radiationType,
      spec,
      specOrigin: resolved.origin,
      specPresetLabel: resolved.presetLabel,
      sourceTier: spec?.provenance.sourceTier ?? null,
      inBand: false,
      minSwr: 0,
      avgSwr: 0,
      maxSwr: 0,
      pctUnder15: 0,
      pctUnder20: 0,
      avgMismatchLossDb: 0,
      maxMismatchLossDb: 0,
      nominalGain: spec?.gain.value ?? null,
      gainUnit: spec?.gain.unit ?? 'dBic',
      gainFreqOffsetMhz: null,
      realizedGainAvgDb: null,
      realizedGainWorstDb: null,
      axialRatioDb: spec?.circularity.axialRatioDb ?? null,
      beamwidthDeg: spec?.pattern.beamwidthH_deg ?? null,
      health,
      vtxSafe: false,
      vtxScore: 0,
      vtxVerdict: 'Out of sweep range',
      vtxWarnings: ['Sweep does not cover this band.'],
      vrxScore: 0,
      vrxSlot: radiationType,
      vrxVerdict: 'Out of sweep range',
      vrxNotes: [],
    };
  }

  const [bandSt] = computeBandStats([band], antenna.points);
  let sumMl = 0;
  let maxMl = 0;
  let sumRealized = 0;
  let minRealized = Infinity;
  let hasGain = false;

  for (const pt of inBandPts) {
    const ml = s11ToMismatchLossDb(pt.s11);
    sumMl += ml;
    if (ml > maxMl) maxMl = ml;
    const gInfo = getSpecGainAtFreq(spec, pt.freq);
    if (gInfo.gain != null) {
      hasGain = true;
      const rg = gInfo.gain - ml;
      sumRealized += rg;
      if (rg < minRealized) minRealized = rg;
    }
  }

  const avgMl = sumMl / inBandPts.length;
  const centerHz = (band.startHz + band.stopHz) / 2;
  const centerGainInfo = getSpecGainAtFreq(spec, centerHz);
  const realizedAvg = hasGain ? sumRealized / inBandPts.length : null;
  const realizedWorst = hasGain ? minRealized : null;
  const arDb = spec?.circularity.axialRatioDb ?? null;
  const bwDeg = spec?.pattern.beamwidthH_deg ?? null;

  // Slightly discount unverified retail dBi claims in comparative ranking so marketing "3.55 dBi"
  // doesn't unfairly crush lab-measured "1.6 dBic" (never modifies displayed realized gain!).
  const effectiveRankingGain = (() => {
    if (realizedAvg == null) return 1.5; // neutral omni default
    let g = realizedAvg;
    if (spec?.gain.unit === 'dBi' && antenna.polarization !== 'Linear') {
      g -= 0.6;
    }
    if (spec?.provenance.sourceTier === 'retail_spec' && radiationType === 'omni' && g > 2.2) {
      g = 2.2 + (g - 2.2) * 0.25;
    }
    if (centerGainInfo.freqOffsetMhz != null && centerGainInfo.freqOffsetMhz > 200) {
      g -= 0.8;
    }
    return g;
  })();

  // ---------------- VTX (Drone Transmitter) Score ----------------
  const vtxWarnings: string[] = [];
  let vtxSafe = true;

  if (radiationType === 'directional') {
    vtxSafe = false;
    vtxWarnings.push('Directional antenna — intended for goggles/ground station, not a drone VTX.');
  }
  if (bandSt.maxSwr >= 3.0) {
    vtxSafe = false;
    vtxWarnings.push(
      `High peak SWR (${bandSt.maxSwr.toFixed(2)}) reflects >25% power back into VTX PA.`
    );
  } else if (bandSt.maxSwr > 2.2) {
    vtxWarnings.push(`Elevated edge SWR (${bandSt.maxSwr.toFixed(2)}) — avoid worst channels on VTX.`);
  }
  if (health.status === 'out_of_spec' || health.status === 'shifted') {
    vtxWarnings.push(`Unit health: ${health.label} — verify connector/coax before flying.`);
  }
  if (centerGainInfo.freqOffsetMhz != null && centerGainInfo.freqOffsetMhz > 200) {
    vtxWarnings.push(
      `Spec gain is rated at ${spec?.gain.atFreqMhz} MHz (~${centerGainInfo.freqOffsetMhz} MHz away from this band).`
    );
  }

  // VTX scoring components (omni only; directional capped low)
  // 1. Avg SWR match (0..45 pts): 1.0 -> 45, 1.5 -> 35, 2.0 -> 18, 3.0 -> 0
  const swrAvgPts = clamp(45 - (bandSt.avgSwr - 1.0) * 26, 0, 45);
  // 2. Worst-case SWR safety (0..25 pts): 1.2 -> 25, 2.0 -> 15, 3.0 -> 0
  const swrMaxPts = clamp(25 - Math.max(0, bandSt.maxSwr - 1.15) * 13.5, 0, 25);
  // 3. Circular polarization purity (0..18 pts): AR 0 dB -> 18, 1 dB -> 15, 2 dB -> 10, 3+ dB -> 5
  const arPts =
    antenna.polarization === 'Linear'
      ? 10
      : arDb != null
        ? clamp(18 - arDb * 4.2, 3, 18)
        : 10;
  // 4. Realized gain / efficiency (0..12 pts): 0 dBic -> 4, 1.6 dBic -> 9, 2.5 dBic -> 12
  const gainVtxPts = clamp(4 + effectiveRankingGain * 3.2, 0, 12);

  let vtxScore = Math.round(swrAvgPts + swrMaxPts + arPts + gainVtxPts);
  if (radiationType === 'directional') vtxScore = Math.min(vtxScore, 20);
  if (bandSt.maxSwr >= 3.0) vtxScore = Math.min(vtxScore, 35);
  vtxScore = clamp(vtxScore, 0, 100);

  const vtxVerdict =
    radiationType === 'directional'
      ? 'VRX only (directional)'
      : !vtxSafe
        ? 'Avoid on VTX (high SWR)'
        : vtxScore >= 82
          ? 'Top VTX pick'
          : vtxScore >= 68
            ? 'Good for VTX'
            : vtxScore >= 50
              ? 'Usable (check channels)'
              : 'Poor VTX match';

  // ---------------- VRX (Goggles Receiver) Score ----------------
  const vrxNotes: string[] = [];
  if (arDb != null && arDb <= 1.0) {
    vrxNotes.push(`Clean CP (AR ${arDb.toFixed(2)} dB) — strong multipath rejection.`);
  } else if (arDb != null && arDb >= 2.5) {
    vrxNotes.push(`Wider AR (${arDb.toFixed(1)} dB) — weaker multipath rejection.`);
  }
  if (radiationType === 'directional' && bwDeg != null) {
    vrxNotes.push(`-3 dB beamwidth ~${bwDeg}°.`);
  }
  if (avgMl >= 0.5) {
    vrxNotes.push(`Loses ~${avgMl.toFixed(2)} dB from impedance mismatch.`);
  }

  let vrxScore = 0;
  if (radiationType === 'directional') {
    // Directional VRX: realized gain dominates (0..55), AR (0..22), beamwidth usability (0..13), SWR/ML (0..10)
    const dirGainPts = clamp(((realizedAvg ?? 8.0) - 4.0) * 7.5, 5, 55);
    const dirArPts = arDb != null ? clamp(22 - arDb * 5.5, 4, 22) : 12;
    const dirBwPts = bwDeg != null ? clamp(6 + Math.min(bwDeg, 100) * 0.08, 6, 13) : 9;
    const dirMlPts = clamp(10 - avgMl * 6, 0, 10);
    vrxScore = Math.round(clamp(dirGainPts + dirArPts + dirBwPts + dirMlPts, 0, 100));
  } else {
    // Omni VRX (diversity companion): realized gain (0..38), AR (0..30), mismatch loss (0..22), band coverage (0..10)
    const omniGainPts = clamp(12 + effectiveRankingGain * 11, 4, 38);
    const omniArPts =
      antenna.polarization === 'Linear'
        ? 14
        : arDb != null
          ? clamp(30 - arDb * 7, 6, 30)
          : 16;
    const omniMlPts = clamp(22 - avgMl * 14, 0, 22);
    const omniCovPts = clamp((bandSt.pctUnder20 / 100) * 10, 0, 10);
    vrxScore = Math.round(clamp(omniGainPts + omniArPts + omniMlPts + omniCovPts, 0, 100));
  }

  const vrxVerdict =
    radiationType === 'directional'
      ? vrxScore >= 82
        ? 'Top Directional VRX'
        : vrxScore >= 65
          ? 'Strong Directional VRX'
          : 'Usable Directional'
      : vrxScore >= 78
        ? 'Top Omni VRX'
        : vrxScore >= 62
          ? 'Good Omni VRX'
          : 'Secondary / Backup';

  return {
    antenna,
    label: formatAntennaLabel(antenna),
    polarization: antenna.polarization ?? '',
    radiationType,
    spec,
    specOrigin: resolved.origin,
    specPresetLabel: resolved.presetLabel,
    sourceTier: spec?.provenance.sourceTier ?? null,
    inBand: true,
    minSwr: bandSt.minSwr,
    avgSwr: bandSt.avgSwr,
    maxSwr: bandSt.maxSwr,
    pctUnder15: bandSt.pctUnder15,
    pctUnder20: bandSt.pctUnder20,
    avgMismatchLossDb: avgMl,
    maxMismatchLossDb: maxMl,
    nominalGain: centerGainInfo.gain,
    gainUnit: centerGainInfo.unit,
    gainFreqOffsetMhz: centerGainInfo.freqOffsetMhz,
    realizedGainAvgDb: realizedAvg,
    realizedGainWorstDb: realizedWorst,
    axialRatioDb: arDb,
    beamwidthDeg: bwDeg,
    health,
    vtxSafe,
    vtxScore,
    vtxVerdict,
    vtxWarnings,
    vrxScore,
    vrxSlot: radiationType,
    vrxVerdict,
    vrxNotes,
  };
}

// ---------------------------------------------------------------------------
// TX + RX Link Budget Pairer
// ---------------------------------------------------------------------------
export interface LinkChannelRow {
  label: string;
  freqHz: number;
  inRange: boolean;
  txSwr: number;
  rxSwr: number;
  txMlDb: number;
  rxMlDb: number;
  txRealizedGainDb: number | null;
  rxRealizedGainDb: number | null;
  totalRealizedGainDb: number | null;
}

export interface LinkBudgetReport {
  txLabel: string;
  rxLabel: string;
  polarizationStatus: 'matched' | 'linear_circular' | 'cross_polar' | 'unknown';
  polarizationPenaltyDb: number;
  polarizationNote: string;
  avgTotalRealizedGainDb: number | null;
  worstTotalRealizedGainDb: number | null;
  avgTotalMismatchLossDb: number;
  bestChannel: LinkChannelRow | null;
  worstChannel: LinkChannelRow | null;
  warnings: string[];
  channels: LinkChannelRow[];
}

export function computeLinkBudget(
  txAntenna: SavedAntenna,
  rxAntenna: SavedAntenna,
  band: MarkerBand
): LinkBudgetReport {
  const txSpec = resolveEffectiveSpec(txAntenna).spec;
  const rxSpec = resolveEffectiveSpec(rxAntenna).spec;
  const txPol = txAntenna.polarization || '';
  const rxPol = rxAntenna.polarization || '';

  let polarizationStatus: LinkBudgetReport['polarizationStatus'] = 'unknown';
  let polarizationPenaltyDb = 0;
  let polarizationNote = 'Polarization unspecified on one or both antennas.';
  const warnings: string[] = [];

  if (txPol && rxPol) {
    if (txPol === rxPol) {
      polarizationStatus = 'matched';
      polarizationPenaltyDb = 0;
      polarizationNote = `Matched ${txPol} ↔ ${rxPol} (0 dB polarization loss).`;
    } else if (
      (txPol === 'RHCP' && rxPol === 'LHCP') ||
      (txPol === 'LHCP' && rxPol === 'RHCP')
    ) {
      polarizationStatus = 'cross_polar';
      polarizationPenaltyDb = 20;
      polarizationNote = `CROSS-POLARIZED MISMATCH (${txPol} ↔ ${rxPol}): ~15–25 dB signal loss!`;
      warnings.push('Do NOT pair RHCP with LHCP — severe ~20 dB polarization loss.');
    } else if (txPol === 'Linear' || rxPol === 'Linear') {
      polarizationStatus = 'linear_circular';
      polarizationPenaltyDb = 3.0;
      polarizationNote = `Linear ↔ Circular (${txPol} ↔ ${rxPol}): fixed -3.0 dB loss & reduced multipath rejection.`;
      warnings.push('Linear ↔ Circular pairing costs 3 dB of link margin.');
    }
  }

  if (txSpec?.radiationType === 'directional') {
    warnings.push('Selected TX antenna is directional — normally mounted on RX goggles.');
  }

  const activeChannels = band.channels.filter((c) => c.enabled);
  const sampleFreqs: { label: string; freqHz: number }[] = activeChannels.length
    ? activeChannels.map((c) => ({ label: c.label, freqHz: c.freqHz }))
    : [
        { label: 'Low', freqHz: band.startHz },
        { label: 'Mid', freqHz: (band.startHz + band.stopHz) / 2 },
        { label: 'High', freqHz: band.stopHz },
      ];

  const txLo = txAntenna.points.length ? txAntenna.points[0].freq : 0;
  const txHi = txAntenna.points.length ? txAntenna.points[txAntenna.points.length - 1].freq : 0;
  const rxLo = rxAntenna.points.length ? rxAntenna.points[0].freq : 0;
  const rxHi = rxAntenna.points.length ? rxAntenna.points[rxAntenna.points.length - 1].freq : 0;

  const channels: LinkChannelRow[] = sampleFreqs.map((ch) => {
    const ok =
      txAntenna.points.length > 0 &&
      rxAntenna.points.length > 0 &&
      ch.freqHz >= txLo &&
      ch.freqHz <= txHi &&
      ch.freqHz >= rxLo &&
      ch.freqHz <= rxHi;
    if (!ok) {
      return {
        label: ch.label,
        freqHz: ch.freqHz,
        inRange: false,
        txSwr: 0,
        rxSwr: 0,
        txMlDb: 0,
        rxMlDb: 0,
        txRealizedGainDb: null,
        rxRealizedGainDb: null,
        totalRealizedGainDb: null,
      };
    }

    const txPt = findNearestPoint(txAntenna.points, ch.freqHz)!;
    const rxPt = findNearestPoint(rxAntenna.points, ch.freqHz)!;
    const txSwr = s11ToSwr(txPt.s11);
    const rxSwr = s11ToSwr(rxPt.s11);
    const txMlDb = s11ToMismatchLossDb(txPt.s11);
    const rxMlDb = s11ToMismatchLossDb(rxPt.s11);
    const txG = getSpecGainAtFreq(txSpec, ch.freqHz).gain;
    const rxG = getSpecGainAtFreq(rxSpec, ch.freqHz).gain;
    const txReal = txG != null ? txG - txMlDb : null;
    const rxReal = rxG != null ? rxG - rxMlDb : null;
    const total =
      txReal != null && rxReal != null ? txReal + rxReal - polarizationPenaltyDb : null;

    return {
      label: ch.label,
      freqHz: ch.freqHz,
      inRange: true,
      txSwr,
      rxSwr,
      txMlDb,
      rxMlDb,
      txRealizedGainDb: txReal,
      rxRealizedGainDb: rxReal,
      totalRealizedGainDb: total,
    };
  });

  const valid = channels.filter((c) => c.inRange);
  const maxTxSwr = valid.reduce((m, c) => Math.max(m, c.txSwr), 0);
  if (maxTxSwr >= 3.0) {
    warnings.push(`TX antenna reaches SWR ${maxTxSwr.toFixed(2)} on some channels — risky for VTX PA.`);
  }

  const avgTotalMl = valid.length
    ? valid.reduce((s, c) => s + c.txMlDb + c.rxMlDb, 0) / valid.length
    : 0;

  const withGain = valid.filter((c) => c.totalRealizedGainDb != null);
  const avgTotalGain = withGain.length
    ? withGain.reduce((s, c) => s + (c.totalRealizedGainDb ?? 0), 0) / withGain.length
    : null;
  const worstTotalGain = withGain.length
    ? Math.min(...withGain.map((c) => c.totalRealizedGainDb!))
    : null;

  let bestChannel: LinkChannelRow | null = null;
  let worstChannel: LinkChannelRow | null = null;
  if (withGain.length) {
    bestChannel = withGain.reduce((a, b) =>
      (b.totalRealizedGainDb ?? -999) > (a.totalRealizedGainDb ?? -999) ? b : a
    );
    worstChannel = withGain.reduce((a, b) =>
      (b.totalRealizedGainDb ?? 999) < (a.totalRealizedGainDb ?? 999) ? b : a
    );
  } else if (valid.length) {
    bestChannel = valid.reduce((a, b) =>
      b.txMlDb + b.rxMlDb < a.txMlDb + a.rxMlDb ? b : a
    );
    worstChannel = valid.reduce((a, b) =>
      b.txMlDb + b.rxMlDb > a.txMlDb + a.rxMlDb ? b : a
    );
  }

  return {
    txLabel: formatAntennaLabel(txAntenna),
    rxLabel: formatAntennaLabel(rxAntenna),
    polarizationStatus,
    polarizationPenaltyDb,
    polarizationNote,
    avgTotalRealizedGainDb: avgTotalGain,
    worstTotalRealizedGainDb: worstTotalGain,
    avgTotalMismatchLossDb: avgTotalMl,
    bestChannel,
    worstChannel,
    warnings,
    channels,
  };
}

// ---------------------------------------------------------------------------
// Compact AI Summary Generator (token-efficient JSON for pasting into LLMs)
// ---------------------------------------------------------------------------
export function buildAiLibrarySummary(
  antennas: SavedAntenna[],
  bands: MarkerBand[]
): Record<string, unknown> {
  const enabledBands = bands.filter((b) => b.enabled);
  const primaryBand = enabledBands[0] ?? null;

  return {
    format: 'webvna-ai-summary',
    version: 1,
    generatedAt: new Date().toISOString(),
    activeBands: enabledBands.map((b) => ({
      id: b.id,
      name: b.name,
      startMhz: Number((b.startHz / 1e6).toFixed(3)),
      stopMhz: Number((b.stopHz / 1e6).toFixed(3)),
    })),
    antennas: antennas.map((a) => {
      const resolved = resolveEffectiveSpec(a);
      const taxonomy = inferAntennaTaxonomy(a);
      const evalPrimary = primaryBand ? evaluateAntennaInBand(a, primaryBand) : null;
      const bandStats = computeBandStats(enabledBands, a.points).map((st) => ({
        band: st.band.name,
        inRange: st.pointsCount > 0,
        minSwr: st.pointsCount ? Number(st.minSwr.toFixed(2)) : null,
        avgSwr: st.pointsCount ? Number(st.avgSwr.toFixed(2)) : null,
        maxSwr: st.pointsCount ? Number(st.maxSwr.toFixed(2)) : null,
        worstMismatchLossDb: st.pointsCount ? Number(st.worstMismatchLossDb.toFixed(2)) : null,
        pctUnder15: st.pointsCount ? Math.round(st.pctUnder15) : 0,
        pctUnder20: st.pointsCount ? Math.round(st.pctUnder20) : 0,
        grade: st.grade,
        channels: Object.fromEntries(
          st.channels
            .filter((c) => c.inRange)
            .map((c) => [c.label, Number(c.swr.toFixed(2))])
        ),
      }));

      return {
        id: a.id,
        label: formatAntennaLabel(a),
        name: a.name,
        unitNumber: a.unitNumber,
        polarization: a.polarization || null,
        connector: a.connector || null,
        lengthMm: a.lengthMm ?? null,
        taxonomy,
        notes: a.notes || null,
        sweepMhz: [
          Number((a.startHz / 1e6).toFixed(1)),
          Number((a.stopHz / 1e6).toFixed(1)),
        ],
        globalMinSwr: Number(a.minSwr.toFixed(2)),
        globalMinSwrMhz: Number((a.minSwrFreq / 1e6).toFixed(2)),
        specOrigin: resolved.origin,
        spec: resolved.spec
          ? {
              radiationType: resolved.spec.radiationType,
              gain: resolved.spec.gain.value,
              gainUnit: resolved.spec.gain.unit,
              gainAtFreqMhz: resolved.spec.gain.atFreqMhz,
              axialRatioDb: resolved.spec.circularity.axialRatioDb,
              beamwidthH_deg: resolved.spec.pattern.beamwidthH_deg,
              specBandwidthMhz: [
                resolved.spec.bandwidth.minMhz,
                resolved.spec.bandwidth.maxMhz,
              ],
              specMaxSwr: resolved.spec.bandwidth.specMaxSwr,
              sourceTier: resolved.spec.provenance.sourceTier,
            }
          : null,
        primaryBandEval: evalPrimary?.inBand
          ? {
              band: primaryBand!.name,
              health: evalPrimary.health.status,
              realizedGainAvgDb:
                evalPrimary.realizedGainAvgDb != null
                  ? Number(evalPrimary.realizedGainAvgDb.toFixed(2))
                  : null,
              avgMismatchLossDb: Number(evalPrimary.avgMismatchLossDb.toFixed(2)),
              vtxScore: evalPrimary.vtxScore,
              vtxSafe: evalPrimary.vtxSafe,
              vtxVerdict: evalPrimary.vtxVerdict,
              vrxScore: evalPrimary.vrxScore,
              vrxSlot: evalPrimary.vrxSlot,
              vrxVerdict: evalPrimary.vrxVerdict,
            }
          : null,
        bands: bandStats,
      };
    }),
  };
}
