/**
 * Server-side RF sanity validator, quality grader, and community median/P25/P75 aggregator.
 */

export type CompactPoint = [number, number, number]; // [freqHz, s11Re, s11Im]

export type CalQuality = 'sol_connector' | 'sol_vna' | 'uncalibrated';
export type MountEnv = 'free_space' | 'mounted' | 'handheld';
export type AdapterType = 'direct' | 'pigtail' | 'adapter';
export type QualityGrade = 'A' | 'B' | 'C';

export interface ValidatedSweep {
  points: CompactPoint[];
  startHz: number;
  stopHz: number;
  pointCount: number;
  minSwr: number;
  minSwrHz: number;
  bestRlDb: number;
  bw15Mhz: number;
  bw20Mhz: number;
  qualityGrade: QualityGrade;
  qualityNotes: string[];
}

export interface MedianCurveBin {
  f: number;       // freqHz
  swrMed: number;
  swrP25: number;
  swrP75: number;
  rlMed: number;
  rlP25: number;
  rlP75: number;
  reMed: number;
  imMed: number;
  n: number;
}

export interface MedianCurveSummary {
  sampleCount: number;
  gradeACount: number;
  usedHighGradeOnly: boolean;
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrHz: number;
  bw15Mhz: number;
  bw20Mhz: number;
  bins: MedianCurveBin[];
}

export function gammaToSwr(re: number, im: number): number {
  const mag = Math.min(0.9999, Math.hypot(re, im));
  return (1 + mag) / (1 - mag);
}

export function gammaToRlDb(re: number, im: number): number {
  const mag = Math.max(1e-6, Math.hypot(re, im));
  return 20 * Math.log10(mag);
}

function round5(n: number): number {
  return Math.round(n * 1e5) / 1e5;
}

function round3(n: number): number {
  return Math.round(n * 1e3) / 1e3;
}

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeContiguousBwMhz(freqs: number[], swrs: number[], minIdx: number, threshold: number): number {
  if (swrs[minIdx] > threshold) return 0;
  let lo = minIdx;
  while (lo > 0 && swrs[lo - 1] <= threshold) lo--;
  let hi = minIdx;
  while (hi < swrs.length - 1 && swrs[hi + 1] <= threshold) hi++;
  return round3((freqs[hi] - freqs[lo]) / 1e6);
}

export function validateAndGradeSweep(
  rawPoints: unknown,
  calQuality: CalQuality,
  mountEnv: MountEnv,
  adapterType: AdapterType
): { ok: true; data: ValidatedSweep } | { ok: false; error: string } {
  if (!Array.isArray(rawPoints)) {
    return { ok: false, error: 'Sweep points must be an array.' };
  }
  if (rawPoints.length < 51 || rawPoints.length > 1001) {
    return { ok: false, error: 'Sweep must contain between 51 and 1001 points.' };
  }

  const points: CompactPoint[] = [];
  let prevFreq = -1;
  let maxMag = 0;
  let minSwr = Infinity;
  let minSwrHz = 0;
  let minSwrIdx = 0;
  let maxSwr = 0;
  let bestRlDb = 0;

  const freqs: number[] = [];
  const swrs: number[] = [];

  for (let i = 0; i < rawPoints.length; i++) {
    const item = rawPoints[i];
    if (!Array.isArray(item) || item.length < 3) {
      return { ok: false, error: `Invalid point format at index ${i}.` };
    }
    const f = Number(item[0]);
    const re = Number(item[1]);
    const im = Number(item[2]);
    if (!Number.isFinite(f) || !Number.isFinite(re) || !Number.isFinite(im)) {
      return { ok: false, error: `Non-finite value at point index ${i}.` };
    }
    if (f < 50_000 || f > 6_500_000_000) {
      return { ok: false, error: 'Frequency must be between 50 kHz and 6.5 GHz.' };
    }
    if (f <= prevFreq) {
      return { ok: false, error: 'Sweep frequencies must be strictly increasing.' };
    }
    prevFreq = f;

    const mag = Math.hypot(re, im);
    if (mag > 1.15) {
      return {
        ok: false,
        error: `Unphysical S11 magnitude (|Γ| = ${mag.toFixed(2)} > 1.15). Please recalibrate your VNA before submitting.`,
      };
    }
    if (mag > maxMag) maxMag = mag;

    const swr = gammaToSwr(re, im);
    const rl = gammaToRlDb(re, im);
    if (swr < minSwr) {
      minSwr = swr;
      minSwrHz = f;
      minSwrIdx = i;
    }
    if (swr > maxSwr) maxSwr = swr;
    if (rl < bestRlDb) bestRlDb = rl;

    freqs.push(f);
    swrs.push(swr);
    points.push([Math.round(f), round5(re), round5(im)]);
  }

  const startHz = points[0][0];
  const stopHz = points[points.length - 1][0];
  if (stopHz - startHz < 100_000) {
    return { ok: false, error: 'Frequency span must be at least 100 kHz.' };
  }

  // Sanity rejection: 50 Ohm calibration load
  if (maxSwr < 1.04) {
    return {
      ok: false,
      error: 'SWR is < 1.04 across the entire sweep — this looks like a 50 Ω calibration load rather than an antenna.',
    };
  }

  // Sanity rejection: disconnected / open port
  if (minSwr > 18) {
    return {
      ok: false,
      error: 'Minimum SWR exceeds 18 across the entire sweep — this looks like an open/disconnected port or wrong frequency range.',
    };
  }

  // Sanity rejection: completely flat synthetic line
  if (maxSwr - minSwr < 0.005) {
    return { ok: false, error: 'Sweep trace has near-zero variance and does not look like a real VNA measurement.' };
  }

  const qualityNotes: string[] = [];
  if (maxMag > 1.02) {
    qualityNotes.push(`Minor calibration ripple (max |Γ| = ${maxMag.toFixed(3)})`);
  }
  if (calQuality === 'uncalibrated') qualityNotes.push('Uncalibrated VNA');
  if (mountEnv === 'handheld') qualityNotes.push('Handheld measurement');
  if (adapterType === 'pigtail') qualityNotes.push('Measured through pigtail');
  if (points.length < 101) qualityNotes.push(`Low resolution (${points.length} pts)`);

  let qualityGrade: QualityGrade;
  if (
    calQuality === 'sol_connector' &&
    mountEnv !== 'handheld' &&
    adapterType !== 'pigtail' &&
    maxMag <= 1.02 &&
    points.length >= 101
  ) {
    qualityGrade = 'A';
  } else if (calQuality !== 'uncalibrated' && mountEnv !== 'handheld' && maxMag <= 1.05) {
    qualityGrade = 'B';
  } else {
    qualityGrade = 'C';
  }

  const bw15Mhz = computeContiguousBwMhz(freqs, swrs, minSwrIdx, 1.5);
  const bw20Mhz = computeContiguousBwMhz(freqs, swrs, minSwrIdx, 2.0);

  return {
    ok: true,
    data: {
      points,
      startHz,
      stopHz,
      pointCount: points.length,
      minSwr: round3(minSwr),
      minSwrHz,
      bestRlDb: round3(bestRlDb),
      bw15Mhz,
      bw20Mhz,
      qualityGrade,
      qualityNotes,
    },
  };
}

function interpolateComplex(pts: CompactPoint[], freqHz: number): [number, number] | null {
  if (!pts.length) return null;
  if (freqHz < pts[0][0] || freqHz > pts[pts.length - 1][0]) return null;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid][0] <= freqHz) lo = mid;
    else hi = mid;
  }
  const p0 = pts[lo];
  const p1 = pts[hi];
  const span = p1[0] - p0[0];
  const t = span > 0 ? (freqHz - p0[0]) / span : 0;
  return [p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t];
}

export function buildMedianCurve(
  sweeps: Array<{ grade: QualityGrade; points: CompactPoint[] }>
): MedianCurveSummary | null {
  if (!sweeps.length) return null;

  const gradeACount = sweeps.filter((s) => s.grade === 'A').length;
  const highGrade = sweeps.filter((s) => s.grade === 'A' || s.grade === 'B');
  const usedHighGradeOnly = highGrade.length >= 3;
  const pool = usedHighGradeOnly ? highGrade : sweeps;

  const starts = pool.map((s) => s.points[0][0]).sort((a, b) => a - b);
  const stops = pool.map((s) => s.points[s.points.length - 1][0]).sort((a, b) => a - b);
  // Use P25 of starts and P75 of stops so one weird wide/narrow sweep doesn't ruin grid resolution
  let gridStart = percentile(starts, 0.25);
  let gridStop = percentile(stops, 0.75);
  if (gridStop <= gridStart) {
    gridStart = starts[0];
    gridStop = stops[stops.length - 1];
  }

  const N = 201;
  const step = (gridStop - gridStart) / (N - 1);
  const bins: MedianCurveBin[] = [];

  for (let i = 0; i < N; i++) {
    const f = Math.round(gridStart + i * step);
    const swrs: number[] = [];
    const rls: number[] = [];
    const res: number[] = [];
    const ims: number[] = [];

    for (const s of pool) {
      const interp = interpolateComplex(s.points, f);
      if (!interp) continue;
      const [re, im] = interp;
      res.push(re);
      ims.push(im);
      swrs.push(gammaToSwr(re, im));
      rls.push(gammaToRlDb(re, im));
    }

    if (!swrs.length) continue;
    swrs.sort((a, b) => a - b);
    rls.sort((a, b) => a - b);
    res.sort((a, b) => a - b);
    ims.sort((a, b) => a - b);

    bins.push({
      f,
      swrMed: round3(percentile(swrs, 0.5)),
      swrP25: round3(percentile(swrs, 0.25)),
      swrP75: round3(percentile(swrs, 0.75)),
      rlMed: round3(percentile(rls, 0.5)),
      rlP25: round3(percentile(rls, 0.25)),
      rlP75: round3(percentile(rls, 0.75)),
      reMed: round5(percentile(res, 0.5)),
      imMed: round5(percentile(ims, 0.5)),
      n: swrs.length,
    });
  }

  if (!bins.length) return null;

  let minSwr = Infinity;
  let minSwrHz = bins[0].f;
  let minIdx = 0;
  for (let i = 0; i < bins.length; i++) {
    if (bins[i].swrMed < minSwr) {
      minSwr = bins[i].swrMed;
      minSwrHz = bins[i].f;
      minIdx = i;
    }
  }

  const freqs = bins.map((b) => b.f);
  const swrMeds = bins.map((b) => b.swrMed);
  const bw15Mhz = computeContiguousBwMhz(freqs, swrMeds, minIdx, 1.5);
  const bw20Mhz = computeContiguousBwMhz(freqs, swrMeds, minIdx, 2.0);

  return {
    sampleCount: sweeps.length,
    gradeACount,
    usedHighGradeOnly,
    startHz: bins[0].f,
    stopHz: bins[bins.length - 1].f,
    minSwr: round3(minSwr),
    minSwrHz,
    bw15Mhz,
    bw20Mhz,
    bins,
  };
}
