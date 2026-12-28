export interface Complex {
  re: number;
  im: number;
}

export interface SweepPoint {
  freq: number; // Hz
  s11: Complex;
  s21: Complex;
}

export interface ChannelMarker {
  label: string;
  freqHz: number;
  color: string;
  enabled: boolean;
}

export interface MarkerBand {
  id: string;
  sourceId: string;
  name: string;
  startHz: number;
  stopHz: number;
  color: string;
  enabled: boolean;
  channels: ChannelMarker[];
}

export interface StandaloneMarker {
  id: string;
  sourceId: string;
  name: string;
  freqHz: number;
  color: string;
}

export interface ChannelReading {
  label: string;
  targetFreqHz: number;
  measuredFreqHz: number;
  swr: number;
  rlDb: number;
  rOhm: number;
  xOhm: number;
  inRange: boolean;
}

export type BandGrade = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'OUT OF SWEEP';

export interface BandStats {
  band: MarkerBand;
  pointsCount: number;
  minSwr: number;
  minSwrFreq: number;
  maxSwr: number;
  maxSwrFreq: number;
  avgSwr: number;
  bestRlDb: number;
  worstRlDb: number;
  worstMismatchLossDb: number;
  worstReflectedPct: number;
  pctUnder15: number;
  pctUnder20: number;
  grade: BandGrade;
  channels: ChannelReading[];
}

export const Z0 = 50;

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

export function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom < 1e-18) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function cPhaseDeg(a: Complex): number {
  return (Math.atan2(a.im, a.re) * 180) / Math.PI;
}

export function s11ToSwr(s11: Complex): number {
  const mag = cAbs(s11);
  if (mag >= 0.9999) return 99.9;
  return Math.min(99.9, (1 + mag) / (1 - mag));
}

export function sToLogMagDb(s: Complex): number {
  const mag = cAbs(s);
  return 20 * Math.log10(Math.max(mag, 1e-6));
}

export function s11ToImpedance(s11: Complex, z0 = Z0): Complex {
  // Z = Z0 * (1 + Gamma) / (1 - Gamma)
  const num = { re: 1 + s11.re, im: s11.im };
  const den = { re: 1 - s11.re, im: -s11.im };
  const q = cDiv(num, den);
  return { re: q.re * z0, im: q.im * z0 };
}

export function formatFreqShort(hz: number): string {
  const a = Math.abs(hz);
  if (a >= 1e9) {
    const v = hz / 1e9;
    return `${Number(v.toFixed(3))} GHz`;
  }
  if (a >= 1e6) {
    const v = hz / 1e6;
    return `${Number(v.toFixed(3))} MHz`;
  }
  if (a >= 1e3) {
    const v = hz / 1e3;
    return `${Number(v.toFixed(2))} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export function formatFreqAxis(hz: number): string {
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(3)}G`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)}M`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(1)}k`;
  return `${Math.round(hz)}`;
}

export function formatChannelMhz(hz: number): string {
  const mhz = hz / 1e6;
  if (hz % 1_000_000 === 0) return `${mhz.toFixed(0)} MHz`;
  if (hz % 100_000 === 0) return `${mhz.toFixed(1)} MHz`;
  return `${mhz.toFixed(3)} MHz`;
}

export function formatImpedance(z: Complex): string {
  const sign = z.im >= 0 ? '+' : '';
  return `${z.re.toFixed(1)}${sign}${z.im.toFixed(1)}j Ω`;
}

export function formatReactanceEquiv(freqHz: number, xOhm: number): string {
  if (freqHz <= 0 || Math.abs(xOhm) < 1e-6) return '—';
  const w = 2 * Math.PI * freqHz;
  if (xOhm > 0) {
    const l = xOhm / w;
    if (l >= 1e-6) return `${(l * 1e6).toFixed(2)} µH`;
    if (l >= 1e-9) return `${(l * 1e9).toFixed(2)} nH`;
    return `${(l * 1e12).toFixed(1)} pH`;
  }
  const c = -1 / (w * xOhm);
  if (c >= 1e-9) return `${(c * 1e9).toFixed(2)} nF`;
  if (c >= 1e-12) return `${(c * 1e12).toFixed(2)} pF`;
  return `${(c * 1e15).toFixed(1)} fF`;
}

export function findNearestPoint(points: SweepPoint[], freqHz: number): SweepPoint | null {
  if (!points.length) return null;
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].freq < freqHz) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(points[lo - 1].freq - freqHz) < Math.abs(points[lo].freq - freqHz)) {
    return points[lo - 1];
  }
  return points[lo];
}

function gradeForSwr(maxSwr: number): BandGrade {
  if (maxSwr <= 1.5) return 'EXCELLENT';
  if (maxSwr <= 2.0) return 'GOOD';
  if (maxSwr <= 2.5) return 'FAIR';
  return 'POOR';
}

export function computeBandStats(bands: MarkerBand[], points: SweepPoint[]): BandStats[] {
  const fLo = points.length ? points[0].freq : 0;
  const fHi = points.length ? points[points.length - 1].freq : 0;
  const results: BandStats[] = [];

  for (const band of bands) {
    if (!band.enabled) continue;
    const inBand = points.filter((p) => p.freq >= band.startHz && p.freq <= band.stopHz);

    const channels: ChannelReading[] = [];
    for (const ch of band.channels) {
      if (!ch.enabled) continue;
      if (points.length && ch.freqHz >= fLo && ch.freqHz <= fHi) {
        const nearest = findNearestPoint(points, ch.freqHz)!;
        const z = s11ToImpedance(nearest.s11);
        channels.push({
          label: ch.label,
          targetFreqHz: ch.freqHz,
          measuredFreqHz: nearest.freq,
          swr: s11ToSwr(nearest.s11),
          rlDb: sToLogMagDb(nearest.s11),
          rOhm: z.re,
          xOhm: z.im,
          inRange: true,
        });
      } else {
        channels.push({
          label: ch.label,
          targetFreqHz: ch.freqHz,
          measuredFreqHz: 0,
          swr: 0,
          rlDb: 0,
          rOhm: 0,
          xOhm: 0,
          inRange: false,
        });
      }
    }

    if (!inBand.length) {
      results.push({
        band,
        pointsCount: 0,
        minSwr: 0,
        minSwrFreq: 0,
        maxSwr: 0,
        maxSwrFreq: 0,
        avgSwr: 0,
        bestRlDb: 0,
        worstRlDb: 0,
        worstMismatchLossDb: 0,
        worstReflectedPct: 0,
        pctUnder15: 0,
        pctUnder20: 0,
        grade: 'OUT OF SWEEP',
        channels,
      });
      continue;
    }

    let minSwr = Infinity;
    let minPt = inBand[0];
    let maxSwr = -Infinity;
    let maxPt = inBand[0];
    let sumSwr = 0;
    let under15 = 0;
    let under20 = 0;

    for (const pt of inBand) {
      const s = s11ToSwr(pt.s11);
      sumSwr += s;
      if (s < minSwr) {
        minSwr = s;
        minPt = pt;
      }
      if (s > maxSwr) {
        maxSwr = s;
        maxPt = pt;
      }
      if (s <= 1.5) under15++;
      if (s <= 2.0) under20++;
    }

    const worstGamma = Math.min(0.9999, cAbs(maxPt.s11));
    const worstReflPct = worstGamma * worstGamma * 100;
    const worstMismatchLossDb = -10 * Math.log10(Math.max(1e-6, 1 - worstGamma * worstGamma));

    results.push({
      band,
      pointsCount: inBand.length,
      minSwr,
      minSwrFreq: minPt.freq,
      maxSwr,
      maxSwrFreq: maxPt.freq,
      avgSwr: sumSwr / inBand.length,
      bestRlDb: sToLogMagDb(minPt.s11),
      worstRlDb: sToLogMagDb(maxPt.s11),
      worstMismatchLossDb,
      worstReflectedPct: worstReflPct,
      pctUnder15: (100 * under15) / inBand.length,
      pctUnder20: (100 * under20) / inBand.length,
      grade: gradeForSwr(maxSwr),
      channels,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Touchstone (.s1p / .s2p) parser & exporter
// ---------------------------------------------------------------------------
function pairToComplex(a: number, b: number, fmt: string): Complex {
  if (fmt === 'MA') {
    const rad = (b * Math.PI) / 180;
    return { re: a * Math.cos(rad), im: a * Math.sin(rad) };
  }
  if (fmt === 'DB') {
    const mag = Math.pow(10, a / 20);
    const rad = (b * Math.PI) / 180;
    return { re: mag * Math.cos(rad), im: mag * Math.sin(rad) };
  }
  return { re: a, im: b };
}

export function parseTouchstone(text: string): SweepPoint[] {
  let freqMult = 1;
  let fmt = 'RI';
  const points: SweepPoint[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split('!')[0].trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const toks = line.slice(1).trim().toUpperCase().split(/\s+/);
      for (const tok of toks) {
        if (tok === 'HZ') freqMult = 1;
        else if (tok === 'KHZ') freqMult = 1e3;
        else if (tok === 'MHZ') freqMult = 1e6;
        else if (tok === 'GHZ') freqMult = 1e9;
        else if (tok === 'RI' || tok === 'MA' || tok === 'DB') fmt = tok;
      }
      continue;
    }
    const nums = line.split(/\s+/).map(Number);
    if (nums.length < 3 || nums.some((n) => Number.isNaN(n))) continue;
    const freq = Math.round(nums[0] * freqMult);
    const s11 = pairToComplex(nums[1], nums[2], fmt);
    const s21 = nums.length >= 5 ? pairToComplex(nums[3], nums[4], fmt) : { re: 0, im: 0 };
    points.push({ freq, s11, s21 });
  }

  points.sort((a, b) => a.freq - b.freq);
  return points;
}

export function exportTouchstoneS1P(points: SweepPoint[], comment = 'WebVNA (https://webvna.app)'): string {
  const lines = [
    `! ${comment}`,
    `! Exported ${new Date().toISOString()}`,
    '# Hz S RI R 50',
  ];
  for (const p of points) {
    lines.push(`${p.freq} ${p.s11.re.toFixed(7)} ${p.s11.im.toFixed(7)}`);
  }
  return lines.join('\n') + '\n';
}

export function exportTouchstoneS2P(points: SweepPoint[], comment = 'WebVNA (https://webvna.app)'): string {
  const lines = [
    `! ${comment}`,
    `! Exported ${new Date().toISOString()}`,
    '# Hz S RI R 50',
  ];
  for (const p of points) {
    lines.push(
      `${p.freq} ${p.s11.re.toFixed(7)} ${p.s11.im.toFixed(7)} ${p.s21.re.toFixed(7)} ${p.s21.im.toFixed(7)} 0 0 0 0`
    );
  }
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Browser-side 1-Port SOL Calibration (e00, e11, deltaE error model)
// ---------------------------------------------------------------------------
export interface SolCalTerm {
  freq: number;
  e00: Complex;
  e11: Complex;
  e10e01: Complex;
}

export interface SolCalibration {
  createdAt: string;
  startHz: number;
  stopHz: number;
  terms: SolCalTerm[];
}

export function computeSolCalibration(
  openPts: SweepPoint[],
  shortPts: SweepPoint[],
  loadPts: SweepPoint[]
): SolCalibration | null {
  const n = Math.min(openPts.length, shortPts.length, loadPts.length);
  if (n < 2) return null;
  const terms: SolCalTerm[] = [];

  for (let i = 0; i < n; i++) {
    const gmL = loadPts[i].s11; // ideal = 0 -> e00 = gmL
    const gmO = openPts[i].s11; // ideal = +1
    const gmS = shortPts[i].s11; // ideal = -1
    const e00 = gmL;
    const dO = cSub(gmO, e00);
    const dS = cSub(gmS, e00);
    // dO = e10e01 / (1 - e11), dS = -e10e01 / (1 + e11)
    // => (dO + dS) / (dO - dS) = e11
    const e11 = cDiv(cAdd(dO, dS), cSub(dO, dS));
    const oneMinusE11 = { re: 1 - e11.re, im: -e11.im };
    const e10e01 = cMul(dO, oneMinusE11);
    terms.push({ freq: loadPts[i].freq, e00, e11, e10e01 });
  }

  return {
    createdAt: new Date().toISOString(),
    startHz: terms[0].freq,
    stopHz: terms[terms.length - 1].freq,
    terms,
  };
}

function lerpC(a: Complex, b: Complex, t: number): Complex {
  return { re: a.re + (b.re - a.re) * t, im: a.im + (b.im - a.im) * t };
}

export function applySolCalibration(points: SweepPoint[], cal: SolCalibration | null): SweepPoint[] {
  if (!cal || cal.terms.length < 2) return points;
  const terms = cal.terms;

  return points.map((p) => {
    let idx = 0;
    while (idx < terms.length - 2 && terms[idx + 1].freq < p.freq) idx++;
    const a = terms[idx];
    const b = terms[idx + 1];
    const span = b.freq - a.freq;
    const t = span > 0 ? Math.max(0, Math.min(1, (p.freq - a.freq) / span)) : 0;
    const e00 = lerpC(a.e00, b.e00, t);
    const e11 = lerpC(a.e11, b.e11, t);
    const e10e01 = lerpC(a.e10e01, b.e10e01, t);

    // Gamma = (Gm - e00) / (e10e01 + e11 * (Gm - e00))
    const d = cSub(p.s11, e00);
    const denom = cAdd(e10e01, cMul(e11, d));
    const s11 = cDiv(d, denom);
    return { ...p, s11 };
  });
}

/**
 * Port extension / electrical delay compensation on S11 (one-way delay in picoseconds).
 * Positive delay_ps moves the reference plane forward toward the antenna (de-embeds adapter/pigtail):
 *   S11_shifted = S11 * exp(+j * 4 * pi * f * delay_s)
 */
export function applyElectricalDelay(points: SweepPoint[], delayPs: number): SweepPoint[] {
  if (!delayPs || Math.abs(delayPs) < 1e-6) return points;
  const delaySec = delayPs * 1e-12;
  const fourPiDelay = 4 * Math.PI * delaySec;
  return points.map((p) => {
    const theta = fourPiDelay * p.freq;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    return {
      ...p,
      s11: {
        re: p.s11.re * cos - p.s11.im * sin,
        im: p.s11.re * sin + p.s11.im * cos,
      },
    };
  });
}

export const SMOOTH_OPTIONS = [
  { value: 0, label: 'Off', desc: 'Raw data' },
  { value: 5, label: 'Light', desc: '5-pt Gaussian' },
  { value: 11, label: 'Med', desc: '11-pt Gaussian' },
  { value: 21, label: 'Strong', desc: '21-pt Gaussian' },
  { value: 35, label: 'Max', desc: '35-pt Gaussian' },
] as const;

/**
 * Non-destructive Gaussian smoothing in the complex S11/S21 plane.
 * Preserves Smith chart geometry, phase, and narrow dips without SWR bias.
 */
export function smoothSweepPoints(points: SweepPoint[], windowSize: number): SweepPoint[] {
  const n = points.length;
  if (windowSize <= 1 || n < 3) return points;

  const half = Math.min(Math.floor(windowSize / 2), Math.floor((n - 1) / 2));
  if (half < 1) return points;

  const sigma = Math.max(0.8, half / 2.0);
  const weights = new Float64Array(half * 2 + 1);
  let wSum = 0;
  for (let k = -half; k <= half; k++) {
    const w = Math.exp(-0.5 * (k / sigma) * (k / sigma));
    weights[k + half] = w;
    wSum += w;
  }
  for (let k = 0; k < weights.length; k++) weights[k] /= wSum;

  const out: SweepPoint[] = new Array(n);
  for (let i = 0; i < n; i++) {
    let s11Re = 0;
    let s11Im = 0;
    let s21Re = 0;
    let s21Im = 0;
    for (let k = -half; k <= half; k++) {
      // Mirror boundary indices so endpoints never droop
      let idx = i + k;
      if (idx < 0) idx = -idx;
      if (idx >= n) idx = 2 * (n - 1) - idx;
      if (idx < 0) idx = 0;
      if (idx >= n) idx = n - 1;

      const w = weights[k + half];
      const p = points[idx];
      s11Re += p.s11.re * w;
      s11Im += p.s11.im * w;
      s21Re += p.s21.re * w;
      s21Im += p.s21.im * w;
    }
    out[i] = {
      freq: points[i].freq,
      s11: { re: s11Re, im: s11Im },
      s21: { re: s21Re, im: s21Im },
    };
  }
  return out;
}


