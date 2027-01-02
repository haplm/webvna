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

export interface VariantCurveSummary extends MedianCurveSummary {
  key: string;
  label: string;
  polarization: string | null;
  connector: string | null;
  lengthMm: number | null;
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
  variants?: VariantCurveSummary[];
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

export type SpecCheckStatus = 'in_spec' | 'marginal' | 'out_of_spec' | 'unknown';
export type QcWarningLevel = 'none' | 'info' | 'low' | 'watch' | 'high';

export interface QcSummary {
  healthyCount: number;
  defectCount: number;
  totalEvaluated: number;
  defectRatePct: number;
  warningLevel: QcWarningLevel;
  label: string | null;
}

export function computeQcSummary(healthyCount: number, defectCount: number): QcSummary {
  const healthy = Math.max(0, Math.round(healthyCount || 0));
  const defects = Math.max(0, Math.round(defectCount || 0));
  const total = healthy + defects;
  const defectRatePct = total > 0 ? Math.round((defects / total) * 1000) / 10 : 0;

  let warningLevel: QcWarningLevel = 'none';
  let label: string | null = null;

  if (defects > 0) {
    if (total < 3) {
      warningLevel = 'info';
      label = `${defects} out-of-spec unit${defects > 1 ? 's' : ''} reported (small sample)`;
    } else if (defectRatePct > 30 || defects >= 3) {
      warningLevel = 'high';
      label = `High Defect Rate: ${defectRatePct}% out-of-spec (${defects}/${total})`;
    } else if (defectRatePct >= 15) {
      warningLevel = 'watch';
      label = `QC Watch: ${defectRatePct}% out-of-spec (${defects}/${total})`;
    } else {
      warningLevel = 'low';
      label = `${defects}/${total} out-of-spec unit${defects > 1 ? 's' : ''} (${defectRatePct}%)`;
    }
  }

  return {
    healthyCount: healthy,
    defectCount: defects,
    totalEvaluated: total,
    defectRatePct,
    warningLevel,
    label,
  };
}

export interface SpecCheckInputSpec {
  bandwidth?: {
    minMhz?: number | null;
    maxMhz?: number | null;
    specMaxSwr?: number | null;
  } | null;
}

export interface SpecComplianceResult {
  status: SpecCheckStatus;
  notes: string[];
}

export function evaluateSpecCompliance(
  validated: ValidatedSweep,
  spec: SpecCheckInputSpec | null | undefined,
  existingMedian: MedianCurveSummary | null | undefined,
  nominalFreqMhz?: number | null
): SpecComplianceResult {
  const notes: string[] = [];
  let severity = 0; // 0 = unknown/in_spec, 1 = marginal, 2 = out_of_spec
  let evaluated = false;

  const bwMinMhz = spec?.bandwidth?.minMhz ?? null;
  const bwMaxMhz = spec?.bandwidth?.maxMhz ?? null;
  const specMaxSwr = spec?.bandwidth?.specMaxSwr ?? null;

  // 1. Manufacturer specification bandwidth & SWR check
  if (
    bwMinMhz != null &&
    bwMaxMhz != null &&
    Number.isFinite(bwMinMhz) &&
    Number.isFinite(bwMaxMhz) &&
    bwMaxMhz > bwMinMhz
  ) {
    const specStartHz = bwMinMhz * 1e6;
    const specStopHz = bwMaxMhz * 1e6;
    const inBandSwrs: number[] = [];
    for (const [f, re, im] of validated.points) {
      if (f >= specStartHz && f <= specStopHz) {
        inBandSwrs.push(gammaToSwr(re, im));
      }
    }

    if (inBandSwrs.length >= 5) {
      evaluated = true;
      const minInBand = Math.min(...inBandSwrs);
      const targetSwr = specMaxSwr && specMaxSwr > 1.05 ? specMaxSwr : 1.5;
      const pctUnderTarget = (inBandSwrs.filter((s) => s <= targetSwr).length / inBandSwrs.length) * 100;
      const pctUnder20 = (inBandSwrs.filter((s) => s <= 2.0).length / inBandSwrs.length) * 100;

      if (minInBand > targetSwr + 0.35) {
        severity = Math.max(severity, 2);
        notes.push(
          `Best in-band SWR ${minInBand.toFixed(2)} far exceeds spec ≤ ${targetSwr.toFixed(2)} (${bwMinMhz}–${bwMaxMhz} MHz)`
        );
      } else if (minInBand > targetSwr + 0.08 && pctUnderTarget === 0) {
        severity = Math.max(severity, 2);
        notes.push(
          `Never reaches spec SWR ≤ ${targetSwr.toFixed(2)} in ${bwMinMhz}–${bwMaxMhz} MHz (best ${minInBand.toFixed(2)})`
        );
      } else if (pctUnderTarget < 25) {
        severity = Math.max(severity, 1);
        notes.push(
          `Only ${Math.round(pctUnderTarget)}% of spec band (${bwMinMhz}–${bwMaxMhz} MHz) is ≤ ${targetSwr.toFixed(2)} SWR`
        );
      }

      if (pctUnder20 < 35) {
        severity = Math.max(severity, 2);
        notes.push(
          `Only ${Math.round(pctUnder20)}% of ${bwMinMhz}–${bwMaxMhz} MHz stays under 2.0:1 SWR`
        );
      } else if (pctUnder20 < 60) {
        severity = Math.max(severity, 1);
        notes.push(
          `Narrow usable coverage: ${Math.round(pctUnder20)}% of ${bwMinMhz}–${bwMaxMhz} MHz under 2.0:1 SWR`
        );
      }

      const marginHz = Math.max(40e6, (specStopHz - specStartHz) * 0.25);
      if (validated.minSwrHz < specStartHz - marginHz || validated.minSwrHz > specStopHz + marginHz) {
        severity = Math.max(severity, 2);
        notes.push(
          `Resonance dip at ${(validated.minSwrHz / 1e6).toFixed(1)} MHz is outside spec band (${bwMinMhz}–${bwMaxMhz} MHz)`
        );
      }
    }
  } else if (nominalFreqMhz && Number.isFinite(nominalFreqMhz)) {
    evaluated = true;
    if (validated.minSwr > 2.2) {
      severity = Math.max(severity, 2);
      notes.push(`Minimum SWR ${validated.minSwr.toFixed(2)} is above 2.2:1 (poor match)`);
    } else if (validated.minSwr > 1.7) {
      severity = Math.max(severity, 1);
      notes.push(`Minimum SWR ${validated.minSwr.toFixed(2)} is elevated (> 1.7:1)`);
    }
  }

  // 2. Healthy community baseline deviation check (when >= 2 healthy samples exist)
  if (existingMedian && existingMedian.sampleCount >= 2) {
    evaluated = true;
    if (validated.minSwr > Math.max(1.85, existingMedian.minSwr + 0.45)) {
      severity = Math.max(severity, 2);
      notes.push(
        `Min SWR ${validated.minSwr.toFixed(2)} deviates sharply from community median (${existingMedian.minSwr.toFixed(2)})`
      );
    }
    const shiftHz = Math.abs(validated.minSwrHz - existingMedian.minSwrHz);
    const shiftThreshHz = Math.max(80e6, existingMedian.minSwrHz * 0.04);
    if (shiftHz > shiftThreshHz && validated.bw20Mhz < existingMedian.bw20Mhz * 0.65) {
      severity = Math.max(severity, 2);
      notes.push(
        `Resonance shifted by ${(shiftHz / 1e6).toFixed(0)} MHz vs community median (${(existingMedian.minSwrHz / 1e6).toFixed(1)} MHz)`
      );
    }
  }

  // 3. Fallback global sanity check even without spec or baseline
  if (!evaluated && validated.minSwr > 2.5) {
    evaluated = true;
    severity = 2;
    notes.push(`Minimum SWR ${validated.minSwr.toFixed(2)} exceeds 2.5:1 across the entire sweep`);
  }

  const status: SpecCheckStatus = !evaluated
    ? 'unknown'
    : severity >= 2
      ? 'out_of_spec'
      : severity === 1
        ? 'marginal'
        : 'in_spec';

  return { status, notes };
}

export interface CompactDefectCurve {
  id: string;
  label: string;
  notes: string | null;
  moderationNote: string | null;
  qualityGrade: QualityGrade;
  contributor: string | null;
  minSwr: number;
  minSwrHz: number;
  bw15Mhz: number;
  bw20Mhz: number;
  createdAt: number;
  bins: MedianCurveBin[];
}

export function buildCompactDefectCurve(
  points: CompactPoint[],
  meta: Omit<CompactDefectCurve, 'bins'>
): CompactDefectCurve | null {
  if (points.length < 2) return null;
  const N = Math.min(161, points.length);
  const startHz = points[0][0];
  const stopHz = points[points.length - 1][0];
  const step = (stopHz - startHz) / (N - 1);
  const bins: MedianCurveBin[] = [];
  for (let i = 0; i < N; i++) {
    const f = Math.round(startHz + i * step);
    const interp = interpolateComplex(points, f);
    if (!interp) continue;
    const [re, im] = interp;
    const swr = round3(gammaToSwr(re, im));
    const rl = round3(gammaToRlDb(re, im));
    bins.push({
      f,
      swrMed: swr,
      swrP25: swr,
      swrP75: swr,
      rlMed: rl,
      rlP25: rl,
      rlP75: rl,
      reMed: round5(re),
      imMed: round5(im),
      n: 1,
    });
  }
  if (!bins.length) return null;
  return { ...meta, bins };
}

/** Downsample a raw sweep to ~81 [f, swr] points for fast Admin moderation preview sparklines. */
export function buildAdminPreviewPoints(points: CompactPoint[], maxPts = 81): Array<[number, number]> {
  if (points.length < 2) return [];
  const N = Math.min(maxPts, points.length);
  const out: Array<[number, number]> = [];
  for (let i = 0; i < N; i++) {
    const idx = Math.round((i / (N - 1)) * (points.length - 1));
    const [f, re, im] = points[idx];
    out.push([f, round3(gammaToSwr(re, im))]);
  }
  return out;
}
