import {
  Z0,
  cAbs,
  cDiv,
  cMul,
  findNearestPoint,
  formatFreqShort,
  s11ToImpedance,
  s11ToSwr,
  sToLogMagDb,
  type BandGrade,
  type Complex,
  type MarkerBand,
  type SweepPoint,
} from './math';

export const SPEED_OF_LIGHT = 299_792_458; // m/s

// ---------------------------------------------------------------------------
// 1. Antenna Check & Live Tune
// ---------------------------------------------------------------------------

export type TuneAction = 'ok' | 'shorten' | 'lengthen' | 'good' | 'check' | 'out_of_sweep';

export interface AntennaTuneResult {
  targetName: string;
  targetStartHz: number;
  targetStopHz: number;
  targetCenterHz: number;
  inBandCount: number;
  inBandMinSwr: number;
  inBandMinSwrHz: number;
  inBandAvgSwr: number;
  inBandMaxSwr: number;
  inBandBestRlDb: number;
  pctUnder15: number;
  pctUnder20: number;
  grade: BandGrade;
  // Global dip across full sweep
  globalMinSwr: number;
  globalMinSwrHz: number;
  globalMinZ: Complex | null;
  deltaHz: number; // globalMinSwrHz - targetCenterHz
  deltaPct: number; // % shift
  quarterWaveDeltaMm: number | null; // positive = shorten by mm, negative = lengthen
  action: TuneAction;
  headline: string;
  advice: string;
}

export function analyzeAntennaTune(
  points: SweepPoint[],
  targetStartHz: number,
  targetStopHz: number,
  targetName: string
): AntennaTuneResult {
  const targetCenterHz = Math.round((targetStartHz + targetStopHz) / 2);
  if (!points.length) {
    return {
      targetName,
      targetStartHz,
      targetStopHz,
      targetCenterHz,
      inBandCount: 0,
      inBandMinSwr: 99,
      inBandMinSwrHz: targetCenterHz,
      inBandAvgSwr: 99,
      inBandMaxSwr: 99,
      inBandBestRlDb: 0,
      pctUnder15: 0,
      pctUnder20: 0,
      grade: 'OUT OF SWEEP',
      globalMinSwr: 99,
      globalMinSwrHz: targetCenterHz,
      globalMinZ: null,
      deltaHz: 0,
      deltaPct: 0,
      quarterWaveDeltaMm: null,
      action: 'out_of_sweep',
      headline: 'No sweep data',
      advice: 'Connect LiteVNA-64 and run a sweep or Live mode.',
    };
  }

  let globalMinSwr = Infinity;
  let globalMinPt = points[0];
  for (const p of points) {
    const swr = s11ToSwr(p.s11);
    if (swr < globalMinSwr) {
      globalMinSwr = swr;
      globalMinPt = p;
    }
  }

  const inBand = points.filter((p) => p.freq >= targetStartHz && p.freq <= targetStopHz);
  // If single frequency target (start == stop), snap to nearest point if within sweep
  const sweepLo = points[0].freq;
  const sweepHi = points[points.length - 1].freq;
  if (inBand.length === 0 && targetStartHz >= sweepLo && targetStopHz <= sweepHi) {
    const nearest = findNearestPoint(points, targetCenterHz);
    if (nearest) inBand.push(nearest);
  }

  const deltaHz = globalMinPt.freq - targetCenterHz;
  const deltaPct = targetCenterHz > 0 ? (deltaHz / targetCenterHz) * 100 : 0;
  // Quarter-wave free-space length difference (m -> mm)
  const qwResMm = globalMinPt.freq > 0 ? ((SPEED_OF_LIGHT / (4 * globalMinPt.freq)) * 1000) : 0;
  const qwTgtMm = targetCenterHz > 0 ? ((SPEED_OF_LIGHT / (4 * targetCenterHz)) * 1000) : 0;
  const quarterWaveDeltaMm = qwResMm > 0 && qwTgtMm > 0 ? qwResMm - qwTgtMm : null;

  if (inBand.length === 0) {
    return {
      targetName,
      targetStartHz,
      targetStopHz,
      targetCenterHz,
      inBandCount: 0,
      inBandMinSwr: 99,
      inBandMinSwrHz: targetCenterHz,
      inBandAvgSwr: 99,
      inBandMaxSwr: 99,
      inBandBestRlDb: 0,
      pctUnder15: 0,
      pctUnder20: 0,
      grade: 'OUT OF SWEEP',
      globalMinSwr,
      globalMinSwrHz: globalMinPt.freq,
      globalMinZ: s11ToImpedance(globalMinPt.s11),
      deltaHz,
      deltaPct,
      quarterWaveDeltaMm,
      action: 'out_of_sweep',
      headline: 'Target band outside current sweep',
      advice: `Click "Fit Sweep to Target" to sweep around ${formatFreqShort(targetStartHz)} – ${formatFreqShort(targetStopHz)}.`,
    };
  }

  let minSwr = Infinity;
  let minSwrHz = inBand[0].freq;
  let maxSwr = 0;
  let sumSwr = 0;
  let bestRlDb = 0;
  let u15 = 0;
  let u20 = 0;

  for (const p of inBand) {
    const swr = s11ToSwr(p.s11);
    const rl = sToLogMagDb(p.s11);
    if (swr < minSwr) {
      minSwr = swr;
      minSwrHz = p.freq;
    }
    if (swr > maxSwr) maxSwr = swr;
    if (rl < bestRlDb) bestRlDb = rl;
    sumSwr += swr;
    if (swr <= 1.5) u15++;
    if (swr <= 2.0) u20++;
  }
  const avgSwr = sumSwr / inBand.length;
  const pctUnder15 = (u15 / inBand.length) * 100;
  const pctUnder20 = (u20 / inBand.length) * 100;

  let grade: BandGrade = 'POOR';
  if (maxSwr <= 1.5) grade = 'EXCELLENT';
  else if (maxSwr <= 2.0) grade = 'GOOD';
  else if (avgSwr <= 2.2 && maxSwr <= 3.0) grade = 'FAIR';

  let action: TuneAction = 'good';
  let headline = '';
  let advice = '';

  const absShiftPct = Math.abs(deltaPct);
  const qwHint =
    quarterWaveDeltaMm !== null && Math.abs(quarterWaveDeltaMm) >= 0.2
      ? ` (~${Math.abs(quarterWaveDeltaMm).toFixed(1)} mm on a λ/4 element)`
      : '';

  if (maxSwr <= 1.5) {
    action = 'ok';
    headline = 'Matched across band — no tuning needed';
    advice = `Peak SWR is ${maxSwr.toFixed(2)} (avg ${avgSwr.toFixed(2)}). Ready to fly / transmit.`;
  } else if (globalMinSwr >= 2.5) {
    action = 'check';
    headline = 'No clear resonance dip in sweep';
    advice = `Lowest SWR across sweep is ${globalMinSwr.toFixed(2)} @ ${formatFreqShort(globalMinPt.freq)}. Check SMA/uFL connector, coax pigtail, ground plane, or widen the sweep range.`;
  } else if (
    globalMinPt.freq < targetStartHz ||
    (deltaPct < -1.5 && globalMinSwr < avgSwr - 0.1)
  ) {
    action = 'shorten';
    headline = `Too long — shorten radiator by ~${absShiftPct.toFixed(1)}%`;
    advice = `Resonance dip (${globalMinSwr.toFixed(2)}) sits at ${formatFreqShort(globalMinPt.freq)}, which is ${formatFreqShort(Math.abs(deltaHz))} below ${formatFreqShort(targetCenterHz)}. Trim ~${absShiftPct.toFixed(1)}%${qwHint}.`;
  } else if (
    globalMinPt.freq > targetStopHz ||
    (deltaPct > 1.5 && globalMinSwr < avgSwr - 0.1)
  ) {
    action = 'lengthen';
    headline = `Too short — lengthen radiator by ~${absShiftPct.toFixed(1)}%`;
    advice = `Resonance dip (${globalMinSwr.toFixed(2)}) sits at ${formatFreqShort(globalMinPt.freq)}, which is ${formatFreqShort(Math.abs(deltaHz))} above ${formatFreqShort(targetCenterHz)}. Lengthen ~${absShiftPct.toFixed(1)}%${qwHint}.`;
  } else if (maxSwr <= 2.0) {
    action = 'good';
    headline = 'Centered & usable in band';
    advice = `Dip is near target (${minSwr.toFixed(2)} @ ${formatFreqShort(minSwrHz)}), band max SWR ${maxSwr.toFixed(2)}. Good match.`;
  } else {
    action = 'check';
    headline = 'Resonant near band, but high SWR';
    advice = `Dip is near ${formatFreqShort(globalMinPt.freq)} (${globalMinSwr.toFixed(2)}), but impedance differs from 50 Ω. Check feedpoint geometry, balun, or nearby metal.`;
  }

  return {
    targetName,
    targetStartHz,
    targetStopHz,
    targetCenterHz,
    inBandCount: inBand.length,
    inBandMinSwr: minSwr,
    inBandMinSwrHz: minSwrHz,
    inBandAvgSwr: avgSwr,
    inBandMaxSwr: maxSwr,
    inBandBestRlDb: bestRlDb,
    pctUnder15,
    pctUnder20,
    grade,
    globalMinSwr,
    globalMinSwrHz: globalMinPt.freq,
    globalMinZ: s11ToImpedance(globalMinPt.s11),
    deltaHz,
    deltaPct,
    quarterWaveDeltaMm,
    action,
    headline,
    advice,
  };
}

// ---------------------------------------------------------------------------
// 2. Cable Check (TDR via IFFT + Loss) & Coax Test (Z0 + VF)
// ---------------------------------------------------------------------------

export interface CoaxPreset {
  id: string;
  name: string;
  vf: number;
  z0: number;
  note: string;
}

export const COAX_PRESETS: CoaxPreset[] = [
  { id: 'ufl113', name: 'uFL 1.13 mm (FEP)', vf: 0.70, z0: 50, note: 'FPV VTX / O4 pigtails' },
  { id: 'ufl081', name: 'uFL 0.81 mm (FEP)', vf: 0.69, z0: 50, note: 'Micro RX / ELRS pigtails' },
  { id: 'rg316', name: 'RG-316 (PTFE)', vf: 0.695, z0: 50, note: 'SMA jumpers & FPV antennas' },
  { id: 'rg402', name: 'RG-402 Semi-Rigid', vf: 0.70, z0: 50, note: '5.8 GHz lollipop stalks' },
  { id: 'rg58', name: 'RG-58 (Solid PE)', vf: 0.66, z0: 50, note: 'Lab jumpers / HF-VHF' },
  { id: 'rg174', name: 'RG-174 (PE)', vf: 0.66, z0: 50, note: 'Thin SMA / GPS coax' },
  { id: 'rg213', name: 'RG-213 / RG-8 (PE)', vf: 0.66, z0: 50, note: 'HAM base feedlines' },
  { id: 'lmr400', name: 'LMR-400 (Foam)', vf: 0.85, z0: 50, note: 'Low-loss VHF/UHF runs' },
  { id: 'rg6', name: 'RG-6 (75 Ω Foam)', vf: 0.82, z0: 75, note: 'TV / SAT / ADS-B 75 Ω' },
];

export interface TdrSample {
  distanceM: number;
  timeNs: number;
  mag: number; // reflection magnitude (0..1+)
  signed: number; // carrier-restored real reflection (+ open, - short)
}

export type TdrTermination = 'OPEN' | 'SHORT' | 'LOAD / LOW REFLECTION' | 'DISCONTINUITY';

export interface TdrResult {
  samples: TdrSample[];
  maxDistanceM: number;
  resolutionM: number;
  peakDistanceM: number;
  peakTimeNs: number;
  peakMag: number;
  peakSigned: number;
  termination: TdrTermination;
  // Loss metrics at selected frequency
  lossFreqHz: number;
  oneWayLossDb: number;
  lossDbPerM: number | null;
  lossDbPer100m: number | null;
}

/** In-place iterative Radix-2 FFT / IFFT (inverse = true computes sum x_k e^{+j2pi kn/N} / N) */
function fftRadix2(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

export function computeTdr(
  points: SweepPoint[],
  vf: number,
  lossFreqHz?: number
): TdrResult | null {
  const m = points.length;
  if (m < 8) return null;

  const fStart = points[0].freq;
  const fStop = points[m - 1].freq;
  const span = fStop - fStart;
  if (span <= 0) return null;

  const df = span / (m - 1);
  // Zero-pad to at least 4x points (capped at 4096) for smooth distance interpolation
  let n = 512;
  while (n < m * 4 && n < 4096) n <<= 1;

  const re = new Float64Array(n);
  const im = new Float64Array(n);

  // Apply Hann window so sidelobes are suppressed (-31 dB)
  let winSum = 0;
  for (let k = 0; k < m; k++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * k) / (m - 1)));
    winSum += w;
    re[k] = points[k].s11.re * w;
    im[k] = points[k].s11.im * w;
  }

  fftRadix2(re, im, true);

  // Only first half (0..N/2) is unambiguous forward propagation time
  const half = n >> 1;
  const scale = n / Math.max(winSum, 1e-9); // normalize so |S11|=1 gives peak mag ≈ 1.0
  const dt = 1 / (n * df); // round-trip seconds per bin
  const safeVf = Math.max(0.2, Math.min(1.0, vf));

  const samples: TdrSample[] = new Array(half);
  for (let i = 0; i < half; i++) {
    const t = i * dt; // round-trip time in s
    const distanceM = (t * SPEED_OF_LIGHT * safeVf) / 2;
    const hRe = re[i] * scale;
    const hIm = im[i] * scale;
    // Restore carrier phase e^{+j 2 pi fStart t} to preserve open (+) vs short (-) polarity
    const phi = 2 * Math.PI * fStart * t;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const signed = hRe * c - hIm * s;
    const mag = Math.hypot(hRe, hIm);
    samples[i] = {
      distanceM,
      timeNs: t * 1e9,
      mag,
      signed,
    };
  }

  const maxDistanceM = samples[half - 1].distanceM;
  const resolutionM = (SPEED_OF_LIGHT * safeVf) / (2 * span);

  // Find dominant reflection peak (skip bin 0..1 connector plane only if a peak > 0.12 exists past 0.5*res)
  const skipMinM = Math.min(resolutionM * 0.4, 0.02);
  let peakIdx = 0;
  let peakMag = 0;
  for (let i = 0; i < half; i++) {
    if (samples[i].distanceM < skipMinM) continue;
    if (samples[i].mag > peakMag) {
      peakMag = samples[i].mag;
      peakIdx = i;
    }
  }
  if (peakMag < 0.08) {
    // Check from bin 0 as fallback (very short connector/open at port)
    for (let i = 0; i < half; i++) {
      if (samples[i].mag > peakMag) {
        peakMag = samples[i].mag;
        peakIdx = i;
      }
    }
  }

  const peak = samples[peakIdx];
  let termination: TdrTermination = 'LOAD / LOW REFLECTION';
  if (peak.mag >= 0.14) {
    if (peak.signed >= 0.05) termination = 'OPEN';
    else if (peak.signed <= -0.05) termination = 'SHORT';
    else termination = 'DISCONTINUITY';
  }

  // One-way cable loss at target frequency (valid when far end is open or shorted)
  const targetF = lossFreqHz ?? Math.round((fStart + fStop) / 2);
  const nearest = findNearestPoint(points, targetF) ?? points[Math.floor(m / 2)];
  const rlDb = -sToLogMagDb(nearest.s11); // positive dB
  const oneWayLossDb = Math.max(0, rlDb / 2);
  const lossDbPerM = peak.distanceM >= 0.02 ? oneWayLossDb / peak.distanceM : null;
  const lossDbPer100m = lossDbPerM !== null ? lossDbPerM * 100 : null;

  return {
    samples,
    maxDistanceM,
    resolutionM,
    peakDistanceM: peak.distanceM,
    peakTimeNs: peak.timeNs,
    peakMag: peak.mag,
    peakSigned: peak.signed,
    termination,
    lossFreqHz: nearest.freq,
    oneWayLossDb,
    lossDbPerM,
    lossDbPer100m,
  };
}

export interface CoaxTestResult {
  z0Ohm: number;
  z0SpreadOhm: number; // IQR spread
  validSamples: number;
  cableClass: string;
  electricalLengthM: number | null; // at VF = 1.0
  computedVf: number | null; // when knownLengthM > 0
  oneWayLossDbMid: number;
  midFreqHz: number;
}

function cSqrtPrincipal(z: Complex): Complex {
  const r = Math.hypot(z.re, z.im);
  const theta = Math.atan2(z.im, z.re);
  const sr = Math.sqrt(r);
  return { re: sr * Math.cos(theta / 2), im: sr * Math.sin(theta / 2) };
}

function median(vals: number[]): number {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function computeCoaxTest(
  openPoints: SweepPoint[],
  shortPoints: SweepPoint[],
  knownLengthM?: number | null
): CoaxTestResult | null {
  if (openPoints.length < 4 || shortPoints.length < 4) return null;

  const z0List: number[] = [];
  const lossList: number[] = [];

  for (const op of openPoints) {
    const sp = findNearestPoint(shortPoints, op.freq);
    if (!sp || Math.abs(sp.freq - op.freq) > Math.max(50_000, op.freq * 0.002)) continue;

    const zo = s11ToImpedance(op.s11);
    const zs = s11ToImpedance(sp.s11);
    const magO = cAbs(zo);
    const magS = cAbs(zs);

    // Filter out λ/4 & λ/2 resonant poles where Z approaches 0 or ∞
    if (magO < 8 || magO > 1500 || magS < 8 || magS > 1500) continue;

    const prod = cMul(zo, zs);
    const root = cSqrtPrincipal(prod);
    const z0Mag = Math.abs(root.re);
    if (Number.isFinite(z0Mag) && z0Mag > 15 && z0Mag < 250) {
      z0List.push(z0Mag);
    }

    const rlOpen = Math.max(0, -sToLogMagDb(op.s11) / 2);
    const rlShort = Math.max(0, -sToLogMagDb(sp.s11) / 2);
    lossList.push((rlOpen + rlShort) / 2);
  }

  if (z0List.length < 2) return null;
  const sorted = [...z0List].sort((a, b) => a - b);
  const z0Ohm = median(sorted);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const z0SpreadOhm = q3 - q1;

  let cableClass = 'Non-standard coax';
  if (z0Ohm >= 43 && z0Ohm <= 58) cableClass = '50 Ω RF Coax';
  else if (z0Ohm >= 66 && z0Ohm <= 85) cableClass = '75 Ω Video / CATV Coax';
  else if (z0Ohm >= 86 && z0Ohm <= 105) cableClass = '93 Ω Data Coax';

  // Estimate electrical length (VF = 1.0) from TDR of open & short sweeps
  const tdrOpen = computeTdr(openPoints, 1.0);
  const tdrShort = computeTdr(shortPoints, 1.0);
  let electricalLengthM: number | null = null;
  if (tdrOpen && tdrShort && tdrOpen.peakDistanceM > 0.01 && tdrShort.peakDistanceM > 0.01) {
    electricalLengthM = (tdrOpen.peakDistanceM + tdrShort.peakDistanceM) / 2;
  } else if (tdrOpen && tdrOpen.peakDistanceM > 0.01) {
    electricalLengthM = tdrOpen.peakDistanceM;
  }

  let computedVf: number | null = null;
  if (knownLengthM && knownLengthM > 0.02 && electricalLengthM && electricalLengthM > 0.02) {
    const vf = knownLengthM / electricalLengthM;
    if (vf >= 0.3 && vf <= 0.995) computedVf = vf;
  }

  const midIdx = Math.floor(openPoints.length / 2);
  const midFreqHz = openPoints[midIdx].freq;
  const oneWayLossDbMid = lossList.length ? median(lossList) : 0;

  return {
    z0Ohm,
    z0SpreadOhm,
    validSamples: z0List.length,
    cableClass,
    electricalLengthM,
    computedVf,
    oneWayLossDbMid,
    midFreqHz,
  };
}

// ---------------------------------------------------------------------------
// 3. Filter Check & Choke / Balun Check (S21)
// ---------------------------------------------------------------------------

export function applyThruNormalization(
  points: SweepPoint[],
  thruPoints: SweepPoint[] | null
): SweepPoint[] {
  if (!thruPoints || thruPoints.length < 2) return points;
  return points.map((p) => {
    const ref = findNearestPoint(thruPoints, p.freq);
    if (!ref || cAbs(ref.s21) < 1e-4) return p;
    return {
      ...p,
      s21: cDiv(p.s21, ref.s21),
    };
  });
}

export type FilterType = 'LPF' | 'HPF' | 'BPF' | 'NOTCH' | 'ALL-PASS';

export interface FilterAnalysisResult {
  type: FilterType;
  typeLabel: string;
  peakDb: number;
  peakFreqHz: number;
  minDb: number;
  minFreqHz: number;
  passbandLossDb: number; // positive dB insertion loss
  stopbandRejectionDb: number; // positive dB
  fcLowHz: number | null; // -3 dB lower cutoff
  fcHighHz: number | null; // -3 dB upper cutoff
  centerFreqHz: number | null;
  bandwidthHz: number | null;
  qFactor: number | null;
  cutoffThresholdDb: number;
}

function interpolateCrossing(
  points: SweepPoint[],
  dbs: number[],
  idxA: number,
  idxB: number,
  targetDb: number
): number {
  const fA = points[idxA].freq;
  const fB = points[idxB].freq;
  const dA = dbs[idxA];
  const dB = dbs[idxB];
  if (Math.abs(dB - dA) < 1e-6) return (fA + fB) / 2;
  const t = Math.max(0, Math.min(1, (targetDb - dA) / (dB - dA)));
  return Math.round(fA + t * (fB - fA));
}

export function analyzeFilter(points: SweepPoint[]): FilterAnalysisResult | null {
  const n = points.length;
  if (n < 5) return null;

  const dbs = points.map((p) => sToLogMagDb(p.s21));
  let peakIdx = 0;
  let minIdx = 0;
  for (let i = 1; i < n; i++) {
    if (dbs[i] > dbs[peakIdx]) peakIdx = i;
    if (dbs[i] < dbs[minIdx]) minIdx = i;
  }

  const peakDb = dbs[peakIdx];
  const minDb = dbs[minIdx];
  const spanDb = peakDb - minDb;

  const edgeN = Math.max(1, Math.floor(n * 0.06));
  const leftDb = median(dbs.slice(0, edgeN));
  const rightDb = median(dbs.slice(n - edgeN));
  const cutoffDb = peakDb - 3.0;

  if (spanDb < 3.0) {
    return {
      type: 'ALL-PASS',
      typeLabel: 'Flat / All-Pass (no filter roll-off in sweep)',
      peakDb,
      peakFreqHz: points[peakIdx].freq,
      minDb,
      minFreqHz: points[minIdx].freq,
      passbandLossDb: Math.max(0, -peakDb),
      stopbandRejectionDb: spanDb,
      fcLowHz: null,
      fcHighHz: null,
      centerFreqHz: null,
      bandwidthHz: null,
      qFactor: null,
      cutoffThresholdDb: cutoffDb,
    };
  }

  const leftHigh = leftDb >= cutoffDb - 1.0;
  const rightHigh = rightDb >= cutoffDb - 1.0;

  let type: FilterType = 'BPF';
  let typeLabel = 'Band-Pass Filter (BPF)';
  let fcLowHz: number | null = null;
  let fcHighHz: number | null = null;
  let centerFreqHz: number | null = null;
  let bandwidthHz: number | null = null;
  let qFactor: number | null = null;

  if (leftHigh && rightHigh && peakDb - minDb >= 6.0) {
    type = 'NOTCH';
    typeLabel = 'Band-Stop / Notch Filter';
    const passRef = (leftDb + rightDb) / 2;
    const notchThr = passRef - 3.0;
    // Search outward from minIdx for -3 dB crossings
    for (let i = minIdx; i > 0; i--) {
      if (dbs[i] <= notchThr && dbs[i - 1] > notchThr) {
        fcLowHz = interpolateCrossing(points, dbs, i - 1, i, notchThr);
        break;
      }
    }
    for (let i = minIdx; i < n - 1; i++) {
      if (dbs[i] <= notchThr && dbs[i + 1] > notchThr) {
        fcHighHz = interpolateCrossing(points, dbs, i, i + 1, notchThr);
        break;
      }
    }
    centerFreqHz = points[minIdx].freq;
    if (fcLowHz && fcHighHz && fcHighHz > fcLowHz) {
      bandwidthHz = fcHighHz - fcLowHz;
      qFactor = centerFreqHz / bandwidthHz;
    }
    return {
      type,
      typeLabel,
      peakDb: passRef,
      peakFreqHz: points[peakIdx].freq,
      minDb,
      minFreqHz: points[minIdx].freq,
      passbandLossDb: Math.max(0, -passRef),
      stopbandRejectionDb: Math.max(0, passRef - minDb),
      fcLowHz,
      fcHighHz,
      centerFreqHz,
      bandwidthHz,
      qFactor,
      cutoffThresholdDb: notchThr,
    };
  }

  if (leftHigh && !rightHigh) {
    type = 'LPF';
    typeLabel = 'Low-Pass Filter (LPF)';
    // Find first drop below cutoffDb moving right from peak (or from left)
    for (let i = Math.min(peakIdx, Math.floor(n * 0.8)); i < n - 1; i++) {
      if (dbs[i] >= cutoffDb && dbs[i + 1] < cutoffDb) {
        fcHighHz = interpolateCrossing(points, dbs, i, i + 1, cutoffDb);
        break;
      }
    }
  } else if (!leftHigh && rightHigh) {
    type = 'HPF';
    typeLabel = 'High-Pass Filter (HPF)';
    for (let i = Math.max(peakIdx, Math.floor(n * 0.2)); i > 0; i--) {
      if (dbs[i] >= cutoffDb && dbs[i - 1] < cutoffDb) {
        fcLowHz = interpolateCrossing(points, dbs, i - 1, i, cutoffDb);
        break;
      }
    }
  } else {
    type = 'BPF';
    typeLabel = 'Band-Pass Filter (BPF)';
    for (let i = peakIdx; i > 0; i--) {
      if (dbs[i] >= cutoffDb && dbs[i - 1] < cutoffDb) {
        fcLowHz = interpolateCrossing(points, dbs, i - 1, i, cutoffDb);
        break;
      }
    }
    for (let i = peakIdx; i < n - 1; i++) {
      if (dbs[i] >= cutoffDb && dbs[i + 1] < cutoffDb) {
        fcHighHz = interpolateCrossing(points, dbs, i, i + 1, cutoffDb);
        break;
      }
    }
    if (fcLowHz && fcHighHz && fcHighHz > fcLowHz) {
      centerFreqHz = Math.round(Math.sqrt(fcLowHz * fcHighHz));
      bandwidthHz = fcHighHz - fcLowHz;
      qFactor = centerFreqHz / bandwidthHz;
    } else {
      centerFreqHz = points[peakIdx].freq;
    }
  }

  return {
    type,
    typeLabel,
    peakDb,
    peakFreqHz: points[peakIdx].freq,
    minDb,
    minFreqHz: points[minIdx].freq,
    passbandLossDb: Math.max(0, -peakDb),
    stopbandRejectionDb: Math.max(0, peakDb - minDb),
    fcLowHz,
    fcHighHz,
    centerFreqHz,
    bandwidthHz,
    qFactor,
    cutoffThresholdDb: cutoffDb,
  };
}

export type ChokeRating = 'GOOD' | 'OKAY' | 'WEAK' | 'OUT OF SWEEP';

export interface ChokeBandStats {
  id: string;
  name: string;
  color: string;
  startHz: number;
  stopHz: number;
  pointsCount: number;
  minAttenDb: number;
  avgAttenDb: number;
  maxAttenDb: number;
  minImpedanceOhm: number;
  avgImpedanceOhm: number;
  rating: ChokeRating;
}

/** Series-through common-mode choking impedance |Z| ≈ 2*Z0*(1/|S21| - 1) */
export function s21ToChokeImpedanceOhm(s21: Complex): number {
  const mag = Math.max(1e-5, Math.min(0.9999, cAbs(s21)));
  return Math.max(0, 2 * Z0 * (1 / mag - 1));
}

export function analyzeChokeBands(
  points: SweepPoint[],
  bands: MarkerBand[]
): ChokeBandStats[] {
  const enabled = bands.filter((b) => b.enabled);
  const targets = enabled.length
    ? enabled.map((b) => ({
        id: b.id,
        name: b.name,
        color: b.color,
        startHz: b.startHz,
        stopHz: b.stopHz,
      }))
    : points.length >= 2
      ? [
          {
            id: '__full',
            name: 'Full Sweep',
            color: '#a78bfa',
            startHz: points[0].freq,
            stopHz: points[points.length - 1].freq,
          },
        ]
      : [];

  return targets.map((t) => {
    const sub = points.filter((p) => p.freq >= t.startHz && p.freq <= t.stopHz);
    if (!sub.length) {
      return {
        ...t,
        pointsCount: 0,
        minAttenDb: 0,
        avgAttenDb: 0,
        maxAttenDb: 0,
        minImpedanceOhm: 0,
        avgImpedanceOhm: 0,
        rating: 'OUT OF SWEEP' as ChokeRating,
      };
    }

    let minAtten = Infinity;
    let maxAtten = -Infinity;
    let sumAtten = 0;
    let minZ = Infinity;
    let sumZ = 0;

    for (const p of sub) {
      const atten = Math.max(0, -sToLogMagDb(p.s21));
      const z = s21ToChokeImpedanceOhm(p.s21);
      if (atten < minAtten) minAtten = atten;
      if (atten > maxAtten) maxAtten = atten;
      sumAtten += atten;
      if (z < minZ) minZ = z;
      sumZ += z;
    }

    const avgAttenDb = sumAtten / sub.length;
    const avgImpedanceOhm = sumZ / sub.length;

    let rating: ChokeRating = 'WEAK';
    if (minAtten >= 20) rating = 'GOOD';
    else if (minAtten >= 12) rating = 'OKAY';

    return {
      ...t,
      pointsCount: sub.length,
      minAttenDb: minAtten,
      avgAttenDb,
      maxAttenDb: maxAtten,
      minImpedanceOhm: minZ,
      avgImpedanceOhm,
      rating,
    };
  });
}

export function formatOhmsCompact(ohms: number): string {
  if (ohms >= 1000) return `${(ohms / 1000).toFixed(2)} kΩ`;
  return `${Math.round(ohms)} Ω`;
}
