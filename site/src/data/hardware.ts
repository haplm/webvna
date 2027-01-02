/**
 * Single source of truth for every statement the site and the manual make about
 * supported analyzers. The landing page, the Quick Start and Hardware & USB
 * manual sections, and the Antenna DB page all read from here, so a new model or
 * a promotion to bench-tested is one edit.
 *
 * The numbers mirror the driver (src/vna/protocol.ts): frequency limits and
 * per-segment point counts are what the app actually enforces after it
 * identifies the device.
 *
 * Kept by hand in step with this file, because they cannot import it:
 * the <meta> descriptions in site/index.html and the table in README.md.
 */

export type HardwareStatus = 'bench' | 'beta';

// A type alias, not an interface: Table rows must be assignable to Record<string, unknown>.
export type HardwareRow = {
  /** Stable row id. */
  id: string;
  /** Model family with the firmware it was written against. */
  model: string;
  protocol: 'V2 binary' | 'ASCII shell';
  range: string;
  /** Points per hardware segment; anything below 1001 is stitched up to 1001. */
  points: string;
  status: HardwareStatus;
  notes: string;
};

export const HARDWARE_MATRIX: HardwareRow[] = [
  {
    id: 'litevna-64',
    model: 'LiteVNA-64 (stock v1.4+, DipStick PC-Link)',
    protocol: 'V2 binary',
    range: '50 kHz – 6.3 GHz',
    points: '1001, native',
    status: 'bench',
    notes: 'Full S11 + S21, battery telemetry, TX power, hardware averaging, on-device calibration',
  },
  {
    id: 'litevna-62',
    model: 'LiteVNA-62',
    protocol: 'V2 binary',
    range: '50 kHz – 6.3 GHz',
    points: '1001, native',
    status: 'beta',
    notes: 'Same V2 binary protocol as the LiteVNA-64',
  },
  {
    id: 'nanovna-v2',
    model: 'NanoVNA-V2 / S-A-A-2 / SAA-2N / V2 Plus / V2 Plus4',
    protocol: 'V2 binary',
    range: '50 kHz – 4.4 GHz',
    points: '1001, native',
    status: 'beta',
    notes: 'Standard V2 binary protocol (VID 0x04B4 / PID 0x0008); 3.0 GHz on hardware before the V2 Plus4',
  },
  {
    id: 'nanovna-h',
    model: 'NanoVNA-H (DiSlord 1.2.x, DipStick Lite)',
    protocol: 'ASCII shell',
    range: '50 kHz – 1.5 GHz',
    points: '101 per segment',
    status: 'beta',
    notes: 'Fast scan mask (S11 + S21 in one command), battery readout, clean resume on disconnect',
  },
  {
    id: 'nanovna-h4',
    model: 'NanoVNA-H4 (DiSlord 1.2.x, DipStick)',
    protocol: 'ASCII shell',
    range: '50 kHz – 1.5 GHz',
    points: '401 per segment (201 on DipStick)',
    status: 'beta',
    notes: 'Fast scan mask, battery readout, on-device calibration applied by scan',
  },
  {
    id: 'nanovna-f-v2',
    model: 'NanoVNA-F V2 (SYSJOINT 0.2–0.6.x)',
    protocol: 'ASCII shell',
    range: '50 kHz – 3.0 GHz',
    points: '301 per segment (firmware 0.5+)',
    status: 'beta',
    notes: 'Automatic scan + data 0/1 pipeline with a firmware-aware segment size',
  },
  {
    id: 'nanovna-f-v3',
    model: 'NanoVNA-F V3 (SYSJOINT)',
    protocol: 'ASCII shell',
    range: '1 MHz – 6.3 GHz',
    points: '801 per segment',
    status: 'beta',
    notes: 'Wideband ChibiOS shell with high-density segments',
  },
  {
    id: 'nanovna-classic',
    model: 'NanoVNA-D / original 2019 NanoVNA / NanoVNA-F',
    protocol: 'ASCII shell',
    range: '50 kHz – 1.5 GHz',
    points: '101 per segment',
    status: 'beta',
    notes: 'DiSlord firmware recommended; classic sweep/data fallback for edy555 0.x (900 MHz before firmware 0.7)',
  },
  {
    id: 'sysjoint-sv',
    model: 'SYSJOINT SV4401A / SV6301A, JNCRadio VNA 3G',
    protocol: 'ASCII shell',
    range: 'Up to 6.3 GHz',
    points: '201 per segment',
    status: 'beta',
    notes: 'SV6301A 1 MHz – 6.3 GHz, SV4401A 50 kHz – 4.4 GHz, VNA 3G 50 kHz – 3.0 GHz; detected from the ChibiOS info/version reply',
  },
];

export const HARDWARE_STATUS_LABEL: Record<HardwareStatus, string> = {
  bench: 'Bench-tested',
  beta: 'Community beta',
};

/** What the two status words mean, in one sentence each. */
export const HARDWARE_STATUS_MEANING: Record<HardwareStatus, string> = {
  bench: 'Bench-tested means verified on physical hardware on our desk.',
  beta: 'Community beta means implemented against official firmware specs and NanoVNA-Saver wire protocols with automated mock tests, and waiting for an owner to confirm.',
};

/** Shortest accurate name for the whole set. Use where one phrase has to do. */
export const HARDWARE_SHORT = 'LiteVNA and NanoVNA analyzers';

/** The supported families, as one list. */
export const HARDWARE_FAMILIES =
  'LiteVNA-64 / 62, NanoVNA-V2 (S-A-A-2), NanoVNA-H / H4, NanoVNA-F / F V2 / F V3 and the SYSJOINT SV series';

/** Models that currently hold each status, for sentences that name them. */
export const HARDWARE_BENCH_TESTED = 'LiteVNA-64';
export const HARDWARE_COMMUNITY_BETA =
  'LiteVNA-62, NanoVNA-V2 / S-A-A-2, NanoVNA-H / H4, NanoVNA-F / F V2 / F V3 and the SYSJOINT SV series';

/** How the app talks to them. */
export const HARDWARE_PROTOCOLS =
  'the V2 binary protocol (LiteVNA and NanoVNA-V2) and the ChibiOS ASCII shell (NanoVNA-H, H4, F, F V2, F V3 and the SYSJOINT SV series)';
