/**
 * Manufacturer / laboratory antenna specification schema, Axial Ratio normalization,
 * built-in FPV presets, AI Research Prompt generator, and strict JSON importer.
 */

export type RadiationType = 'omni' | 'directional';
export type GainUnit = 'dBic' | 'dBi';
export type GainBasis = 'boresight' | 'horizon_avg' | 'peak' | 'unknown';
export type EfficiencyBasis = 'anechoic_lab' | 'simulated' | 'datasheet_claim' | 'unknown';
export type SpecSourceTier =
  | 'anechoic_lab'
  | 'manufacturer_detailed'
  | 'retail_spec'
  | 'estimated';

export interface GainCurvePoint {
  freqMhz: number;
  gain: number;
}

export interface PolarPatternPoint {
  /** Angle in degrees (0..360; 0 = boresight / front or top). */
  deg: number;
  /** Relative gain in dB (0 = peak, negative values = attenuation, e.g. -3, -10, -25). */
  db: number;
}

export interface AntennaSpec {
  schemaVersion: 1;
  radiationType: RadiationType;
  gain: {
    value: number | null;
    unit: GainUnit;
    atFreqMhz: number | null;
    basis: GainBasis;
    curve: GainCurvePoint[] | null;
  };
  bandwidth: {
    minMhz: number | null;
    maxMhz: number | null;
    specMaxSwr: number | null;
  };
  circularity: {
    /** Normalized to dB where 0 dB = ideal circular polarization (< 1.5 dB excellent, <= 3 dB good). */
    axialRatioDb: number | null;
    /** Original manufacturer notation for auditability, e.g. "0.99 (VAS ratio)" or "<= 3 dB". */
    axialRatioRaw: string | null;
    /** Cross-polarization rejection in positive dB, e.g. 20 means -20 dB cross-pol suppression. */
    xpolRejectionDb: number | null;
  };
  pattern: {
    beamwidthH_deg: number | null;
    beamwidthV_deg: number | null;
    frontToBackDb: number | null;
    /** Optional measured/digitized horizontal (azimuth) polar pattern points in relative dB (0 = max). */
    polarH?: PolarPatternPoint[] | null;
    /** Optional measured/digitized vertical (elevation) polar pattern points in relative dB (0 = max). */
    polarV?: PolarPatternPoint[] | null;
    /** Optional pasted/uploaded datasheet or chamber pattern image (data URL or HTTPS URL). */
    imageDataUrl?: string | null;
  };
  efficiency: {
    pct: number | null;
    basis: EfficiencyBasis;
  };
  provenance: {
    sourceTier: SpecSourceTier;
    sources: string[];
    notes: string;
  };
}

export interface AntennaSpecPreset {
  id: string;
  label: string;
  /** Regexes matched against normalized antenna name (case-insensitive). */
  matchers: RegExp[];
  spec: AntennaSpec;
}

export function createEmptyAntennaSpec(radiationType: RadiationType = 'omni'): AntennaSpec {
  return {
    schemaVersion: 1,
    radiationType,
    gain: {
      value: null,
      unit: 'dBic',
      atFreqMhz: null,
      basis: 'unknown',
      curve: null,
    },
    bandwidth: {
      minMhz: null,
      maxMhz: null,
      specMaxSwr: null,
    },
    circularity: {
      axialRatioDb: null,
      axialRatioRaw: null,
      xpolRejectionDb: null,
    },
    pattern: {
      beamwidthH_deg: null,
      beamwidthV_deg: null,
      frontToBackDb: null,
      polarH: null,
      polarV: null,
      imageDataUrl: null,
    },
    efficiency: {
      pct: null,
      basis: 'unknown',
    },
    provenance: {
      sourceTier: 'retail_spec',
      sources: [],
      notes: '',
    },
  };
}

/**
 * Convert various Axial Ratio notations to normalized dB (>= 0 dB, 0 = ideal circular).
 * - 'vas_inverse': 0 < r <= 1 (e.g. 0.99 -> 0.09 dB, 0.92 -> 0.72 dB)
 * - 'linear_ratio': r >= 1 (e.g. 1.15 -> 1.21 dB, 1.3 -> 2.28 dB)
 * - 'db': already in dB (>= 0)
 */
export function normalizeAxialRatioToDb(
  value: number,
  notation: 'vas_inverse' | 'linear_ratio' | 'db'
): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  if (notation === 'db') return Number(value.toFixed(2));
  if (notation === 'vas_inverse') {
    if (value <= 0 || value > 1) return null;
    return Number((20 * Math.log10(1 / value)).toFixed(2));
  }
  if (value < 1) return null;
  return Number((20 * Math.log10(value)).toFixed(2));
}

export function formatSourceTierLabel(tier: SpecSourceTier): string {
  switch (tier) {
    case 'anechoic_lab':
      return 'Anechoic Lab';
    case 'manufacturer_detailed':
      return 'Manufacturer';
    case 'retail_spec':
      return 'Retail Spec';
    case 'estimated':
      return 'Estimated';
  }
}

// ---------------------------------------------------------------------------
// Built-in FPV / RF Antenna Spec Presets (grounded in published datasheets & labs)
// ---------------------------------------------------------------------------
export const ANTENNA_SPEC_PRESETS: AntennaSpecPreset[] = [
  {
    id: 'vas_crosshair_xtreme_58',
    label: 'VAS Crosshair Xtreme 5.8 GHz',
    matchers: [/crosshair\s*xtreme/i, /vas.*crosshair/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'directional',
      gain: { value: 10.25, unit: 'dBic', atFreqMhz: 5800, basis: 'boresight', curve: null },
      bandwidth: { minMhz: 5300, maxMhz: 6400, specMaxSwr: 1.6 },
      circularity: {
        axialRatioDb: 0.09,
        axialRatioRaw: '0.99 (VAS ratio)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: 60, beamwidthV_deg: 60, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.videoaerialsystems.com'],
        notes: 'Vector-phased directional; -3 dB beam +/-30 deg (120 deg flight beam).',
      },
    },
  },
  {
    id: 'triple_feed_patch_1',
    label: 'Triple Feed Patch (Single, 5.8 GHz)',
    matchers: [/triple\s*feed\s*patch(?!.*array)/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'directional',
      gain: { value: 9.35, unit: 'dBic', atFreqMhz: 5800, basis: 'boresight', curve: null },
      bandwidth: { minMhz: 5470, maxMhz: 6130, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 1.21,
        axialRatioRaw: '1.15 linear (1.21 dB measured)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: 55, beamwidthV_deg: 55, frontToBackDb: null },
      efficiency: { pct: 83.5, basis: 'anechoic_lab' },
      provenance: {
        sourceTier: 'anechoic_lab',
        sources: ['https://www.maartenbaert.be/quadcopters/antennas/triple-feed-patch-antenna/'],
        notes: 'Open-source Maarten Baert / Robin Theunis design; strong off-axis AR.',
      },
    },
  },
  {
    id: 'pagoda_2_58',
    label: 'Pagoda 2 (5.8 GHz)',
    matchers: [/pagoda\s*2/i, /actuna.*pagoda/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 0.6, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5550, maxMhz: 6050, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 2.0,
        axialRatioRaw: '~2.0 dB (Antenna Test Lab)',
        xpolRejectionDb: 20,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 78, basis: 'anechoic_lab' },
      provenance: {
        sourceTier: 'anechoic_lab',
        sources: [
          'https://www.maartenbaert.be/quadcopters/antennas/pagoda-antenna/',
          'https://antennatestlab.com',
        ],
        notes: 'Anechoic chamber: ~0 dBi horizon (1.2 dBi peak), 78% realized eff. on FR4.',
      },
    },
  },
  {
    id: 'tbs_triumph_pro_58',
    label: 'TBS Triumph Pro 5.8 GHz',
    matchers: [/triumph\s*pro/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 1.6, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5500, maxMhz: 6000, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 0.09,
        axialRatioRaw: '0.99 (VAS/IBCrazy ratio)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.team-blacksheep.com'],
        notes: 'IBCrazy multi-phase microstrip; resists pattern distortion near carbon frames.',
      },
    },
  },
  {
    id: 'vas_madmushroom_v2_58',
    label: 'VAS MadMushroom V2 5.8 GHz',
    matchers: [/mad\s*mushroom/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 1.35, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5100, maxMhz: 6500, specMaxSwr: 1.6 },
      circularity: {
        axialRatioDb: 0.72,
        axialRatioRaw: '0.92 (VAS ratio)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.videoaerialsystems.com'],
        notes: 'Ultra-wideband (4.6-6.5 GHz) spherical omni with strong multipath rejection.',
      },
    },
  },
  {
    id: 'vas_ion_v2_58',
    label: 'VAS ION V2 5.8 GHz',
    matchers: [/vas.*ion\s*v?2/i, /\bion\s*v2\b/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.5, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5500, maxMhz: 6000, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 0.54,
        axialRatioRaw: '0.94 (VAS ratio)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.videoaerialsystems.com'],
        notes: 'Compact 2.5 dBic omni; tight tuning makes VNA health check important.',
      },
    },
  },
  {
    id: 'truerc_singularity_58',
    label: 'TrueRC Singularity 5.8 GHz',
    matchers: [/singularity\s*5\.?8/i, /truerc.*singularity/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 1.9, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5600, maxMhz: 6000, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 0.5,
        axialRatioRaw: 'Near 1.0 (X-pol -15 to -30 dB)',
        xpolRejectionDb: 22,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 99, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.truerc.ca'],
        notes: 'Ultra-compact omni; claimed 99% eff. excludes coax/connector loss.',
      },
    },
  },
  {
    id: 'foxeer_lollipop_4_plus',
    label: 'Foxeer Lollipop 4 / 4 Plus',
    matchers: [/lollipop\s*4/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.6, unit: 'dBi', atFreqMhz: 5750, basis: 'peak', curve: null },
      bandwidth: { minMhz: 5500, maxMhz: 6000, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 1.2,
        axialRatioRaw: 'Close to 1 (datasheet)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 98, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://www.foxeer.com'],
        notes: '2.6 dBi & 98% eff. are optimistic retail figures; real omni is ~1.5-2.0 dBic.',
      },
    },
  },
  {
    id: 'flywoo_lds_58',
    label: 'Flywoo LDS 5.8 GHz',
    matchers: [/flywoo.*lds/i, /\blds\s*5\.?8/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 1.8, unit: 'dBic', atFreqMhz: 5800, basis: 'peak', curve: null },
      bandwidth: { minMhz: 5300, maxMhz: 6000, specMaxSwr: 1.35 },
      circularity: {
        axialRatioDb: 0.8,
        axialRatioRaw: '~1.0 (X-pol -30 dB claim)',
        xpolRejectionDb: 30,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 85, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://flywoo.net'],
        notes: 'Laser Direct Structuring (LDS) shell; some variants listed up to 2.2 dBic.',
      },
    },
  },
  {
    id: 'geprc_momoda2_49_6g',
    label: 'GEPRC Momoda2 4.9G-6G (Wideband)',
    matchers: [/momoda\s*2.*4\.?9/i, /momoda2.*4\.?9/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 3.55, unit: 'dBi', atFreqMhz: 5150, basis: 'peak', curve: null },
      bandwidth: { minMhz: 4900, maxMhz: 6000, specMaxSwr: 1.46 },
      circularity: {
        axialRatioDb: 3.0,
        axialRatioRaw: '<= 3 dB (datasheet)',
        xpolRejectionDb: 25,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 88, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://geprc.com'],
        notes: 'Center 5450 MHz; 3.55 dBi peak is stated at 5150 MHz (lower around 5.8 GHz).',
      },
    },
  },
  {
    id: 'geprc_momoda2_58g',
    label: 'GEPRC Momoda2 5.8G',
    matchers: [/momoda\s*2(?!.*4\.?9)/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.8, unit: 'dBi', atFreqMhz: 5800, basis: 'peak', curve: null },
      bandwidth: { minMhz: 5600, maxMhz: 5950, specMaxSwr: 1.4 },
      circularity: {
        axialRatioDb: 3.0,
        axialRatioRaw: '<= 3 dB',
        xpolRejectionDb: 25,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 85, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://geprc.com'],
        notes: 'Standard 5.8 GHz Momoda 2 variant.',
      },
    },
  },
  {
    id: 'truerc_xair_mk2',
    label: 'TrueRC X-AIR 5.8 MK II',
    matchers: [/x-?air\s*5\.?8/i, /truerc.*x-?air/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'directional',
      gain: { value: 10.0, unit: 'dBic', atFreqMhz: 5800, basis: 'boresight', curve: null },
      bandwidth: { minMhz: 5100, maxMhz: 6700, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 1.0,
        axialRatioRaw: 'High CP purity (X-pol > -15 dB)',
        xpolRejectionDb: 15,
      },
      pattern: { beamwidthH_deg: 120, beamwidthV_deg: 120, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.truerc.ca'],
        notes: 'Wide 120 deg flight beamwidth, 5.1-6.7 GHz wideband directional patch.',
      },
    },
  },
  {
    id: 'lumenier_axii_2',
    label: 'Lumenier AXII 2 5.8 GHz',
    matchers: [/axii\s*2/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.2, unit: 'dBic', atFreqMhz: 5800, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 5300, maxMhz: 6200, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 0.0,
        axialRatioRaw: '1.0 (near-perfect)',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 98, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.lumenier.com'],
        notes: 'Co-engineered with TrueRC; clean omni pattern and wide bandwidth.',
      },
    },
  },
  {
    id: 'rushfpv_cherry_2',
    label: 'RushFPV Cherry 2 5.8 GHz',
    matchers: [/cherry\s*2/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 1.8, unit: 'dBi', atFreqMhz: 5800, basis: 'peak', curve: null },
      bandwidth: { minMhz: 5600, maxMhz: 6000, specMaxSwr: 1.4 },
      circularity: {
        axialRatioDb: 1.2,
        axialRatioRaw: 'Near 1.0',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: 98, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://www.rushfpv.com'],
        notes: 'Durable everyday FPV omni.',
      },
    },
  },
  {
    id: 'foxeer_echo_2_patch',
    label: 'Foxeer Echo 2 Patch 5.8 GHz',
    matchers: [/echo\s*2/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'directional',
      gain: { value: 9.0, unit: 'dBi', atFreqMhz: 5800, basis: 'boresight', curve: null },
      bandwidth: { minMhz: 5500, maxMhz: 6000, specMaxSwr: 1.5 },
      circularity: {
        axialRatioDb: 1.5,
        axialRatioRaw: '< 1.5 dB',
        xpolRejectionDb: null,
      },
      pattern: { beamwidthH_deg: 84, beamwidthV_deg: 76, frontToBackDb: null },
      efficiency: { pct: 95, basis: 'datasheet_claim' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://www.foxeer.com'],
        notes: 'Compact 9 dBi directional patch.',
      },
    },
  },
  // Iconic HAM HT Antenna Presets (2m / 70cm)
  {
    id: 'diamond_srh77ca',
    label: 'Diamond SRH77CA / RH77CA (2m/70cm)',
    matchers: [/s?r[hj]77ca/i, /diamond.*771/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.15, unit: 'dBi', atFreqMhz: 435, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 144, maxMhz: 450, specMaxSwr: 1.5 },
      circularity: { axialRatioDb: null, axialRatioRaw: null, xpolRejectionDb: null },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://www.diamondantenna.net'],
        notes: '1/4 wave on 2m (~0 dBi), 1/2 wave on 70cm (~2.15 dBi). Requires HT/hand counterpoise.',
      },
    },
  },
  {
    id: 'nagoya_na771',
    label: 'Nagoya NA-771 (2m/70cm)',
    matchers: [/na-?771(?!g)/i, /rhd-?771/i, /td-?771/i, /ar-?771/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.15, unit: 'dBi', atFreqMhz: 435, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 144, maxMhz: 450, specMaxSwr: 1.5 },
      circularity: { axialRatioDb: null, axialRatioRaw: null, xpolRejectionDb: null },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'retail_spec',
        sources: ['https://www.nagoya.com.tw'],
        notes: 'Popular 39cm dual-band HT whip; beware counterfeits (VNA check catches bad clones).',
      },
    },
  },
  {
    id: 'signal_stick_2m70cm',
    label: 'Signal Stuff Signal Stick (2m/70cm)',
    matchers: [/signal\s*stick/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.15, unit: 'dBi', atFreqMhz: 146, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 144, maxMhz: 450, specMaxSwr: 1.5 },
      circularity: { axialRatioDb: null, axialRatioRaw: null, xpolRejectionDb: null },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://signalstuff.com'],
        notes: 'Nitinol super-elastic 1/4 wave 2m + 3/4 wave 70cm HT whip; hand-tuned.',
      },
    },
  },
  {
    id: 'comet_sma24',
    label: 'Comet SMA-24 / SMA-24J (2m/70cm)',
    matchers: [/comet.*sma-?24/i, /\bsma-?24j?\b/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: 2.15, unit: 'dBi', atFreqMhz: 446, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 144, maxMhz: 450, specMaxSwr: 1.5 },
      circularity: { axialRatioDb: null, axialRatioRaw: null, xpolRejectionDb: null },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'manufacturer_detailed',
        sources: ['https://cometantenna.com'],
        notes: '40cm flexible dual-band HT whip (2.15 dBi @ 2m, 3.5 dBi claimed @ 70cm).',
      },
    },
  },
  {
    id: 'diamond_srh805s',
    label: 'Diamond SRH805S Micro Stubby',
    matchers: [/srh805s/i, /805s\b/i],
    spec: {
      schemaVersion: 1,
      radiationType: 'omni',
      gain: { value: -6.0, unit: 'dBi', atFreqMhz: 145, basis: 'horizon_avg', curve: null },
      bandwidth: { minMhz: 144, maxMhz: 450, specMaxSwr: 2.0 },
      circularity: { axialRatioDb: null, axialRatioRaw: null, xpolRejectionDb: null },
      pattern: { beamwidthH_deg: null, beamwidthV_deg: null, frontToBackDb: null },
      efficiency: { pct: null, basis: 'unknown' },
      provenance: {
        sourceTier: 'estimated',
        sources: ['https://www.diamondantenna.net'],
        notes: '4.5cm ultra-short stubby; convenient for nearby repeaters, significant compromise on 2m.',
      },
    },
  },
];

export function matchAntennaSpecPreset(name: string): AntennaSpecPreset | null {
  const clean = name.trim();
  if (!clean) return null;
  for (const preset of ANTENNA_SPEC_PRESETS) {
    if (preset.matchers.some((rx) => rx.test(clean))) {
      return preset;
    }
  }
  return null;
}

export function cloneSpec(spec: AntennaSpec): AntennaSpec {
  return {
    ...spec,
    gain: {
      ...spec.gain,
      curve: spec.gain.curve ? spec.gain.curve.map((pt) => ({ ...pt })) : null,
    },
    bandwidth: { ...spec.bandwidth },
    circularity: { ...spec.circularity },
    pattern: {
      ...spec.pattern,
      polarH: spec.pattern.polarH ? spec.pattern.polarH.map((pt) => ({ ...pt })) : null,
      polarV: spec.pattern.polarV ? spec.pattern.polarV.map((pt) => ({ ...pt })) : null,
    },
    efficiency: { ...spec.efficiency },
    provenance: { ...spec.provenance, sources: [...spec.provenance.sources] },
  };
}

// ---------------------------------------------------------------------------
// AI Research Prompt Generator
// ---------------------------------------------------------------------------
export function buildAntennaResearchPrompt(info: {
  name: string;
  polarization?: string;
  connector?: string;
  lengthMm?: number | null;
  notes?: string;
  measuredMinSwr?: number | null;
  measuredMinSwrMhz?: number | null;
}): string {
  const pol = info.polarization || 'unspecified';
  const conn = info.connector || 'unspecified';
  const len = info.lengthMm ? `${info.lengthMm} mm` : 'unspecified';
  const extra = info.notes?.trim() ? `\n- Notes: ${info.notes.trim()}` : '';
  const measLine =
    info.measuredMinSwr != null && Number.isFinite(info.measuredMinSwr)
      ? `\n- User's VNA measurement to cross-check: min SWR ${info.measuredMinSwr.toFixed(2)}${
          info.measuredMinSwrMhz != null ? ` @ ${info.measuredMinSwrMhz.toFixed(1)} MHz` : ''
        }`
      : '';

  return `Research official RF specifications, independent anechoic chamber measurements, and known QC/batch variance for this antenna:
- Model: ${info.name.trim() || '(enter antenna model)'}
- Polarization: ${pol} | Connector: ${conn} | Length: ${len}${extra}${measLine}

Rules:
1. Return ONLY a single valid JSON object matching the schema below (no prose outside JSON).
2. NEVER guess or fabricate numbers. If a value is not found in a reliable source, set it to null.
3. Prefer independent anechoic chamber tests (e.g. Antenna Test Lab, Maarten Baert) over manufacturer specs, and manufacturer specs over retailer listings.
4. Bandwidth & Spec VSWR (CRITICAL for automatic QC defect detection):
   - Always extract bandwidth.minMhz, bandwidth.maxMhz, and bandwidth.specMaxSwr (e.g. 1.5 or 2.0) whenever published so WebVNA can automatically flag out-of-spec / factory-defective units before publishing.
   - If the user provided a VNA measurement above that clearly violates the published spec, mention that brief verdict inside provenance.notes along with any known batch variance or common factory QC issues for this model.
5. Axial Ratio normalization (CRITICAL):
   - Always convert to dB in circularity.axialRatioDb (0 dB = ideal circular):
     * If source uses VAS/IBCrazy inverse ratio (0 < r <= 1, e.g. 0.94): dB = 20 * log10(1 / r).
     * If source uses linear ratio (r >= 1, e.g. 1.15): dB = 20 * log10(r).
     * If source uses dB (e.g. <= 3 dB): keep as dB.
   - Always preserve the exact original notation in circularity.axialRatioRaw.
6. Keep gain.unit exact ("dBic" vs "dBi"). If gain is stated at a specific frequency (e.g. 5150 MHz), set gain.atFreqMhz.
7. Only populate gain.curve (4-8 points) or pattern.polarH / pattern.polarV (12-36 points in relative dB, 0 = peak) if a real published chart/table exists (or if I attached a chart screenshot); otherwise set them to null.
8. For linear antennas (e.g. HAM whips, dipoles), set all circularity fields to null.
9. Mark manufacturer-claimed efficiency >92% on small 5.8 GHz antennas as basis: "datasheet_claim" unless backed by an anechoic chamber report.

JSON Schema:
{
  "schemaVersion": 1,
  "radiationType": "omni | directional",
  "gain": {
    "value": number | null,
    "unit": "dBic | dBi",
    "atFreqMhz": number | null,
    "basis": "boresight | horizon_avg | peak | unknown",
    "curve": [{ "freqMhz": number, "gain": number }] | null
  },
  "bandwidth": {
    "minMhz": number | null,
    "maxMhz": number | null,
    "specMaxSwr": number | null
  },
  "circularity": {
    "axialRatioDb": number | null,
    "axialRatioRaw": string | null,
    "xpolRejectionDb": number | null
  },
  "pattern": {
    "beamwidthH_deg": number | null,
    "beamwidthV_deg": number | null,
    "frontToBackDb": number | null,
    "polarH": [{ "deg": number, "db": number }] | null,
    "polarV": [{ "deg": number, "db": number }] | null
  },
  "efficiency": {
    "pct": number | null,
    "basis": "anechoic_lab | simulated | datasheet_claim | unknown"
  },
  "provenance": {
    "sourceTier": "anechoic_lab | manufacturer_detailed | retail_spec | estimated",
    "sources": ["https://..."],
    "notes": "short factual caveats (max 180 chars)"
  }
}`;
}

// ---------------------------------------------------------------------------
// Strict Parser & Normalizer for AI / User Pasted JSON
// ---------------------------------------------------------------------------
function toFiniteNum(v: unknown, min: number, max: number): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

export function parseAntennaSpecJson(rawText: string): {
  spec: AntennaSpec | null;
  warnings: string[];
  error: string | null;
} {
  const warnings: string[] = [];
  let text = rawText.trim();
  if (!text) {
    return { spec: null, warnings, error: 'Paste JSON output from AI first.' };
  }

  // Strip optional markdown code fences (```json ... ```)
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  } else {
    // Extract first {...} object if wrapped in stray text
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      text = text.slice(firstBrace, lastBrace + 1);
    }
  }

  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { spec: null, warnings, error: 'JSON root must be an object.' };
    }
    raw = parsed as Record<string, unknown>;
  } catch (err) {
    return {
      spec: null,
      warnings,
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const radTypeRaw = String(raw.radiationType ?? 'omni').toLowerCase();
  const radiationType: RadiationType =
    radTypeRaw === 'directional' || radTypeRaw === 'patch' || radTypeRaw === 'yagi'
      ? 'directional'
      : 'omni';

  const gObj = (raw.gain && typeof raw.gain === 'object' ? raw.gain : {}) as Record<
    string,
    unknown
  >;
  const gainValue = toFiniteNum(gObj.value, -20, 45);
  const gainUnit: GainUnit = String(gObj.unit ?? '').toLowerCase() === 'dbi' ? 'dBi' : 'dBic';
  const atFreqMhz = toFiniteNum(gObj.atFreqMhz, 1, 100000);
  const basisRaw = String(gObj.basis ?? 'unknown');
  const gainBasis: GainBasis = (
    ['boresight', 'horizon_avg', 'peak', 'unknown'] as const
  ).includes(basisRaw as GainBasis)
    ? (basisRaw as GainBasis)
    : 'unknown';

  let curve: GainCurvePoint[] | null = null;
  if (Array.isArray(gObj.curve)) {
    const pts: GainCurvePoint[] = [];
    for (const item of gObj.curve) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const f = toFiniteNum(rec.freqMhz, 1, 100000);
      const gv = toFiniteNum(rec.gain, -20, 45);
      if (f != null && gv != null) pts.push({ freqMhz: f, gain: gv });
    }
    if (pts.length >= 2) {
      pts.sort((a, b) => a.freqMhz - b.freqMhz);
      curve = pts;
    } else if (pts.length === 1) {
      warnings.push('Ignored gain.curve with fewer than 2 valid points.');
    }
  }

  const bwObj = (raw.bandwidth && typeof raw.bandwidth === 'object' ? raw.bandwidth : {}) as Record<
    string,
    unknown
  >;
  const minMhz = toFiniteNum(bwObj.minMhz, 0.1, 100000);
  const maxMhz = toFiniteNum(bwObj.maxMhz, 0.1, 100000);
  const specMaxSwr = toFiniteNum(bwObj.specMaxSwr, 1.0, 10.0);

  const cObj = (
    raw.circularity && typeof raw.circularity === 'object' ? raw.circularity : {}
  ) as Record<string, unknown>;
  let axialRatioDb = toFiniteNum(cObj.axialRatioDb, 0, 30);
  const axialRatioRaw =
    typeof cObj.axialRatioRaw === 'string' && cObj.axialRatioRaw.trim()
      ? cObj.axialRatioRaw.trim().slice(0, 80)
      : null;
  let xpolRejectionDb = toFiniteNum(cObj.xpolRejectionDb, -60, 60);
  if (xpolRejectionDb != null && xpolRejectionDb < 0) {
    xpolRejectionDb = Math.abs(xpolRejectionDb);
  }

  // Sanity guard: if axialRatioRaw looks like VAS ratio (0.9x) and axialRatioDb was accidentally copied as 0.9x
  if (
    axialRatioDb != null &&
    axialRatioDb > 0.7 &&
    axialRatioDb <= 1.0 &&
    axialRatioRaw &&
    /vas|ibcrazy|ratio/i.test(axialRatioRaw)
  ) {
    const rawNum = parseFloat(axialRatioRaw);
    if (Number.isFinite(rawNum) && Math.abs(rawNum - axialRatioDb) < 0.01) {
      const converted = normalizeAxialRatioToDb(rawNum, 'vas_inverse');
      if (converted != null) {
        warnings.push(
          `Auto-converted VAS axial ratio ${rawNum} -> ${converted} dB (normalized dB scale).`
        );
        axialRatioDb = converted;
      }
    }
  }

  const pObj = (raw.pattern && typeof raw.pattern === 'object' ? raw.pattern : {}) as Record<
    string,
    unknown
  >;
  const beamwidthH_deg = toFiniteNum(pObj.beamwidthH_deg, 1, 360);
  const beamwidthV_deg = toFiniteNum(pObj.beamwidthV_deg, 1, 360);
  const frontToBackDb = toFiniteNum(pObj.frontToBackDb, 0, 60);

  const parsePolar = (arr: unknown): PolarPatternPoint[] | null => {
    if (!Array.isArray(arr)) return null;
    const pts: PolarPatternPoint[] = [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const deg = toFiniteNum(rec.deg, -360, 360);
      const db = toFiniteNum(rec.db, -60, 10);
      if (deg != null && db != null) {
        pts.push({ deg: ((deg % 360) + 360) % 360, db: Math.min(0, db) });
      }
    }
    if (pts.length < 4) return null;
    pts.sort((a, b) => a.deg - b.deg);
    return pts;
  };
  const polarH = parsePolar(pObj.polarH);
  const polarV = parsePolar(pObj.polarV);
  const imageDataUrl =
    typeof pObj.imageDataUrl === 'string' &&
    /^(?:data:image\/(?:png|jpeg|webp|svg\+xml);base64,|https?:\/\/)/i.test(pObj.imageDataUrl.trim())
      ? pObj.imageDataUrl.trim()
      : null;

  const eObj = (
    raw.efficiency && typeof raw.efficiency === 'object' ? raw.efficiency : {}
  ) as Record<string, unknown>;
  const effPct = toFiniteNum(eObj.pct, 1, 100);
  const effBasisRaw = String(eObj.basis ?? 'unknown');
  let effBasis: EfficiencyBasis = (
    ['anechoic_lab', 'simulated', 'datasheet_claim', 'unknown'] as const
  ).includes(effBasisRaw as EfficiencyBasis)
    ? (effBasisRaw as EfficiencyBasis)
    : 'unknown';
  if (effPct != null && effPct > 92 && effBasis === 'unknown') {
    effBasis = 'datasheet_claim';
    warnings.push('Marked >92% efficiency as datasheet_claim (verify if lab-measured).');
  }

  const provObj = (
    raw.provenance && typeof raw.provenance === 'object' ? raw.provenance : {}
  ) as Record<string, unknown>;
  const tierRaw = String(provObj.sourceTier ?? 'retail_spec');
  const sourceTier: SpecSourceTier = (
    ['anechoic_lab', 'manufacturer_detailed', 'retail_spec', 'estimated'] as const
  ).includes(tierRaw as SpecSourceTier)
    ? (tierRaw as SpecSourceTier)
    : 'retail_spec';
  const sources = Array.isArray(provObj.sources)
    ? provObj.sources
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 6)
    : [];
  const notes =
    typeof provObj.notes === 'string' ? provObj.notes.trim().slice(0, 240) : '';

  const spec: AntennaSpec = {
    schemaVersion: 1,
    radiationType,
    gain: {
      value: gainValue,
      unit: gainUnit,
      atFreqMhz,
      basis: gainBasis,
      curve,
    },
    bandwidth: {
      minMhz,
      maxMhz,
      specMaxSwr,
    },
    circularity: {
      axialRatioDb,
      axialRatioRaw,
      xpolRejectionDb,
    },
    pattern: {
      beamwidthH_deg,
      beamwidthV_deg,
      frontToBackDb,
      polarH,
      polarV,
      imageDataUrl,
    },
    efficiency: {
      pct: effPct,
      basis: effBasis,
    },
    provenance: {
      sourceTier,
      sources,
      notes,
    },
  };

  return { spec, warnings, error: null };
}
