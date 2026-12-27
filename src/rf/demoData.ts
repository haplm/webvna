import type { SweepPoint } from './math';

/**
 * Generates a realistic 4.5–6.0 GHz wideband DJI O4 antenna sweep for Demo / Offline preview
 * (modeled after a real LiteVNA-64 sweep: resonance around 5.20 GHz, SWR ~1.33 at 5.1G, ~1.85 at 5.8G).
 */
export function makeDemoSweep(startHz = 4_500_000_000, stopHz = 6_000_000_000, points = 301): SweepPoint[] {
  const out: SweepPoint[] = [];
  const step = (stopHz - startHz) / Math.max(1, points - 1);

  for (let i = 0; i < points; i++) {
    const freq = Math.round(startHz + i * step);
    const fG = freq / 1e9;
    // Smooth wideband resonance centered around 5.18 GHz
    const dLow = (fG - 5.18) / 0.52;
    const dHigh = (fG - 5.65) / 0.95;
    const mag = Math.min(
      0.72,
      Math.max(
        0.11,
        0.13 + 0.17 * dLow * dLow + 0.11 * Math.max(0, fG - 5.25) + 0.03 * dHigh * dHigh
      )
    );
    // Realistic Smith chart loop phase rotation (~2.1 rad/GHz)
    const phase = -2.4 - (fG - 4.5) * 2.35 + 0.12 * Math.sin((fG - 4.5) * 9);
    const jitter = 0.004 * Math.sin(i * 1.73) * Math.cos(i * 0.61);
    const r = mag + jitter;
    out.push({
      freq,
      s11: { re: r * Math.cos(phase), im: r * Math.sin(phase) },
      s21: { re: 0.0012 * Math.cos(phase * 1.5), im: 0.0012 * Math.sin(phase * 1.5) },
    });
  }
  return out;
}
