import type { ConnectorOption, PolarizationOption, SavedAntenna } from '../storage/antennaDb';
import { RF_CATALOG, getRfSet, bandFromRfSet } from './catalog';
import type { MarkerBand } from './math';

// ---------------------------------------------------------------------------
// 4-Axis Canonical Antenna Taxonomy (Domain -> Application -> Band Profiles -> Form Factor)
// ---------------------------------------------------------------------------

export type AntennaDomainId = 'rc' | 'ham' | 'free' | 'iot' | 'wifi' | 'rf';

export type AntennaApplicationId =
  | 'fpv_video'
  | 'rc_control'
  | 'ham_ht'
  | 'ham_portable'
  | 'ham_mobile'
  | 'ham_base'
  | 'ham_sat'
  | 'free_ht'
  | 'free_mobile_base'
  | 'iot_node'
  | 'iot_gateway'
  | 'wifi_client'
  | 'wifi_ap_ptp'
  | 'rf_rx'
  | 'rf_txrx';

export type BandProfileId =
  // FPV Video
  | 'fpv_58'
  | 'fpv_54_low'
  | 'fpv_24_vid'
  | 'fpv_13_vid'
  // RC Control
  | 'rc_24_elrs'
  | 'rc_868_eu'
  | 'rc_915_us'
  | 'rc_433'
  | 'rc_dual_900_24'
  // HAM
  | 'ham_hf'
  | 'ham_6m'
  | 'ham_2m'
  | 'ham_125m'
  | 'ham_70cm'
  | 'ham_23cm'
  | 'ham_shf'
  // PMR / CB / License-Free
  | 'pmr446'
  | 'cb_27'
  | 'cz_vor16'
  | 'lpd433'
  | 'gmrs_frs'
  // IoT / LoRa
  | 'lora_868'
  | 'lora_915'
  | 'ism_433'
  | 'ble_24'
  // Wi-Fi / RF
  | 'wifi_24'
  | 'wifi_5'
  | 'adsb_1090'
  | 'airband'
  | 'gnss'
  | 'cell';

export type AntennaFormFactorId =
  // RC / FPV
  | 'omni_cp'
  | 'patch'
  | 'helical'
  | 'dipole_t'
  | 'linear_stub'
  // HAM / PMR / IoT / General
  | 'whip_ht'
  | 'telescopic'
  | 'foldable'
  | 'stubby'
  | 'jpole_rollup'
  | 'collinear_base'
  | 'yagi'
  | 'wire_efhw'
  | 'pcb_chip'
  | 'other';

export interface AntennaTaxonomy {
  domain: AntennaDomainId;
  application: AntennaApplicationId;
  bandProfiles: BandProfileId[];
  formFactor: AntennaFormFactorId;
}

export interface DomainDef {
  id: AntennaDomainId;
  label: string;
  shortLabel: string;
  color: string;
}

export interface ApplicationDef {
  id: AntennaApplicationId;
  domain: AntennaDomainId;
  label: string;
  shortLabel: string;
  primaryConnectors: Exclude<ConnectorOption, ''>[];
  defaultPolarization: PolarizationOption;
}

export interface BandProfileDef {
  id: BandProfileId;
  domains: AntennaDomainId[];
  applications?: AntennaApplicationId[];
  label: string;
  shortLabel: string;
  /** Mapped IDs from RF_CATALOG (EU preferred, falls back if US/BOTH). */
  rfCatalogIds: string[];
}

export interface FormFactorDef {
  id: AntennaFormFactorId;
  label: string;
  shortLabel: string;
  domains: AntennaDomainId[];
  defaultRadiationType: 'omni' | 'directional';
}

export const ANTENNA_DOMAINS: DomainDef[] = [
  { id: 'rc', label: 'RC / FPV', shortLabel: 'RC', color: '#38bdf8' },
  { id: 'ham', label: 'HAM Radio', shortLabel: 'HAM', color: '#22c55e' },
  { id: 'free', label: 'PMR / CB / Free', shortLabel: 'PMR/CB', color: '#f59e0b' },
  { id: 'iot', label: 'IoT / LoRa', shortLabel: 'IoT', color: '#a78bfa' },
  { id: 'wifi', label: 'Wi-Fi / BLE', shortLabel: 'Wi-Fi', color: '#14b8a6' },
  { id: 'rf', label: 'GNSS / Air / RF', shortLabel: 'RF', color: '#fb7185' },
];

export const ANTENNA_APPLICATIONS: ApplicationDef[] = [
  // RC / FPV
  {
    id: 'fpv_video',
    domain: 'rc',
    label: 'FPV Video (VTX / VRX)',
    shortLabel: 'FPV Video',
    primaryConnectors: ['SMA', 'RP-SMA', 'uFL', 'MMCX'],
    defaultPolarization: 'RHCP',
  },
  {
    id: 'rc_control',
    domain: 'rc',
    label: 'RC Control / Telemetry (LRS)',
    shortLabel: 'RC Control',
    primaryConnectors: ['uFL', 'SMA', 'RP-SMA', 'MMCX'],
    defaultPolarization: 'Linear',
  },
  // HAM
  {
    id: 'ham_ht',
    domain: 'ham',
    label: 'Handheld (HT)',
    shortLabel: 'HT',
    primaryConnectors: ['SMA-M', 'SMA-F', 'BNC', 'SMA'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'ham_portable',
    domain: 'ham',
    label: 'Portable / SOTA / POTA',
    shortLabel: 'Portable',
    primaryConnectors: ['BNC', 'SMA-M', 'SMA-F', 'PL-259', 'SMA'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'ham_mobile',
    domain: 'ham',
    label: 'Mobile / Mag-Mount',
    shortLabel: 'Mobile',
    primaryConnectors: ['PL-259', 'N-Type', 'SMA-M', 'SMA-F', 'BNC'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'ham_base',
    domain: 'ham',
    label: 'Base Station',
    shortLabel: 'Base',
    primaryConnectors: ['N-Type', 'PL-259', 'BNC'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'ham_sat',
    domain: 'ham',
    label: 'Satellite / Directional',
    shortLabel: 'Sat',
    primaryConnectors: ['BNC', 'SMA-M', 'N-Type', 'SMA'],
    defaultPolarization: 'Linear',
  },
  // PMR / CB
  {
    id: 'free_ht',
    domain: 'free',
    label: 'Handheld (PMR / Shared / CB)',
    shortLabel: 'HT',
    primaryConnectors: ['SMA-F', 'SMA-M', 'BNC', 'SMA', 'TNC'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'free_mobile_base',
    domain: 'free',
    label: 'Mobile / Base (CB / GMRS)',
    shortLabel: 'Mobile/Base',
    primaryConnectors: ['PL-259', 'N-Type', 'BNC'],
    defaultPolarization: 'Linear',
  },
  // IoT
  {
    id: 'iot_node',
    domain: 'iot',
    label: 'Node / Tracker (Meshtastic / LoRa)',
    shortLabel: 'Node',
    primaryConnectors: ['SMA', 'RP-SMA', 'uFL'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'iot_gateway',
    domain: 'iot',
    label: 'Gateway / Base',
    shortLabel: 'Gateway',
    primaryConnectors: ['N-Type', 'SMA', 'RP-SMA'],
    defaultPolarization: 'Linear',
  },
  // Wi-Fi
  {
    id: 'wifi_client',
    domain: 'wifi',
    label: 'Client / Dongle / Module',
    shortLabel: 'Client',
    primaryConnectors: ['RP-SMA', 'uFL', 'SMA'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'wifi_ap_ptp',
    domain: 'wifi',
    label: 'AP / Point-to-Point',
    shortLabel: 'AP / PtP',
    primaryConnectors: ['N-Type', 'RP-SMA', 'SMA'],
    defaultPolarization: 'Linear',
  },
  // General RF
  {
    id: 'rf_rx',
    domain: 'rf',
    label: 'Receive (ADS-B / GNSS / Airband / Scanner)',
    shortLabel: 'RX',
    primaryConnectors: ['SMA', 'BNC', 'N-Type', 'uFL', 'TNC'],
    defaultPolarization: 'Linear',
  },
  {
    id: 'rf_txrx',
    domain: 'rf',
    label: 'Transceiver (Marine / Cellular)',
    shortLabel: 'TX/RX',
    primaryConnectors: ['N-Type', 'PL-259', 'SMA', 'BNC', 'TNC'],
    defaultPolarization: 'Linear',
  },
];

export const BAND_PROFILES: BandProfileDef[] = [
  // FPV Video
  {
    id: 'fpv_58',
    domains: ['rc'],
    applications: ['fpv_video'],
    label: '5.8 GHz (Analog / Digital HD)',
    shortLabel: '5.8G',
    rfCatalogIds: [
      'fpv_raceband',
      'o4_58g',
      'fpv_fatshark',
      'fpv_boscam_a',
      'fpv_boscam_b',
      'fpv_boscam_e',
    ],
  },
  {
    id: 'fpv_54_low',
    domains: ['rc'],
    applications: ['fpv_video'],
    label: '4.9–5.6 GHz Lowband / Wide',
    shortLabel: '4.9–5.6G',
    rfCatalogIds: ['fpv_lowband', 'o4_51g'],
  },
  {
    id: 'fpv_24_vid',
    domains: ['rc'],
    applications: ['fpv_video'],
    label: '2.4 GHz Video',
    shortLabel: '2.4G Vid',
    rfCatalogIds: ['elrs_24g'],
  },
  {
    id: 'fpv_13_vid',
    domains: ['rc'],
    applications: ['fpv_video'],
    label: '1.2 / 1.3 GHz Video',
    shortLabel: '1.3G Vid',
    rfCatalogIds: ['fpv_13g'],
  },

  // RC Control
  {
    id: 'rc_24_elrs',
    domains: ['rc'],
    applications: ['rc_control'],
    label: '2.4 GHz (ELRS / Tracer / FrSky)',
    shortLabel: '2.4G RC',
    rfCatalogIds: ['elrs_24g'],
  },
  {
    id: 'rc_868_eu',
    domains: ['rc'],
    applications: ['rc_control'],
    label: '868 MHz EU (ELRS / Crossfire)',
    shortLabel: '868M',
    rfCatalogIds: ['elrs_868_eu'],
  },
  {
    id: 'rc_915_us',
    domains: ['rc'],
    applications: ['rc_control'],
    label: '915 MHz US (ELRS / Crossfire)',
    shortLabel: '915M',
    rfCatalogIds: ['elrs_915_us'],
  },
  {
    id: 'rc_433',
    domains: ['rc'],
    applications: ['rc_control'],
    label: '433 MHz LRS',
    shortLabel: '433M',
    rfCatalogIds: ['ism_433_eu'],
  },
  {
    id: 'rc_dual_900_24',
    domains: ['rc'],
    applications: ['rc_control'],
    label: 'Dual-Band 900M + 2.4G (Gemini)',
    shortLabel: '900M+2.4G',
    rfCatalogIds: ['elrs_868_eu', 'elrs_24g'],
  },

  // HAM
  {
    id: 'ham_2m',
    domains: ['ham'],
    label: '2m VHF (144–148 MHz)',
    shortLabel: '2m',
    rfCatalogIds: ['ham_2m_eu'],
  },
  {
    id: 'ham_70cm',
    domains: ['ham'],
    label: '70cm UHF (430–450 MHz)',
    shortLabel: '70cm',
    rfCatalogIds: ['ham_70cm_eu'],
  },
  {
    id: 'ham_6m',
    domains: ['ham'],
    label: '6m VHF (50–54 MHz)',
    shortLabel: '6m',
    rfCatalogIds: ['ham_6m_eu'],
  },
  {
    id: 'ham_125m',
    domains: ['ham'],
    label: '1.25m (220 MHz US)',
    shortLabel: '1.25m',
    rfCatalogIds: [],
  },
  {
    id: 'ham_23cm',
    domains: ['ham'],
    label: '23cm SHF (1.24–1.30 GHz)',
    shortLabel: '23cm',
    rfCatalogIds: ['ham_23cm'],
  },
  {
    id: 'ham_hf',
    domains: ['ham'],
    label: 'HF (160m–10m)',
    shortLabel: 'HF',
    rfCatalogIds: ['ham_40m_eu', 'ham_20m', 'ham_10m'],
  },
  {
    id: 'ham_shf',
    domains: ['ham'],
    label: '13cm / 6cm SHF (2.4 / 5.8G)',
    shortLabel: 'SHF',
    rfCatalogIds: ['ham_13cm', 'ham_6cm_eu'],
  },

  // PMR / CB / License-Free (also usable on HAM HTs!)
  {
    id: 'pmr446',
    domains: ['free', 'ham'],
    label: 'PMR446 (446 MHz)',
    shortLabel: 'PMR446',
    rfCatalogIds: ['pmr446_eu'],
  },
  {
    id: 'cz_vor16',
    domains: ['free', 'ham'],
    label: 'CZ Shared VHF/UHF (VO-R/16)',
    shortLabel: 'Shared CZ',
    rfCatalogIds: ['cz_vor16_vhf', 'cz_vor16_uhf'],
  },
  {
    id: 'cb_27',
    domains: ['free'],
    label: 'CB 27 MHz',
    shortLabel: 'CB 27M',
    rfCatalogIds: ['cb_27'],
  },
  {
    id: 'lpd433',
    domains: ['free'],
    label: 'LPD433 (433 MHz)',
    shortLabel: 'LPD433',
    rfCatalogIds: ['lpd433_eu'],
  },
  {
    id: 'gmrs_frs',
    domains: ['free'],
    label: 'FRS / GMRS (462/467 MHz)',
    shortLabel: 'GMRS',
    rfCatalogIds: ['frs_gmrs_us'],
  },

  // IoT / LoRa
  {
    id: 'lora_868',
    domains: ['iot'],
    label: 'LoRa / Meshtastic 868 MHz (EU)',
    shortLabel: 'LoRa 868',
    rfCatalogIds: ['lora_868_eu'],
  },
  {
    id: 'lora_915',
    domains: ['iot'],
    label: 'LoRa / Meshtastic 915 MHz (US)',
    shortLabel: 'LoRa 915',
    rfCatalogIds: ['lora_915_us'],
  },
  {
    id: 'ism_433',
    domains: ['iot'],
    label: 'ISM / LoRa 433 MHz',
    shortLabel: 'ISM 433',
    rfCatalogIds: ['ism_433_eu'],
  },
  {
    id: 'ble_24',
    domains: ['iot', 'wifi'],
    label: 'BLE / Zigbee / Thread 2.4G',
    shortLabel: 'BLE/2.4G',
    rfCatalogIds: ['ble_zigbee_24g'],
  },

  // Wi-Fi / RF
  {
    id: 'wifi_24',
    domains: ['wifi'],
    label: 'Wi-Fi 2.4 GHz',
    shortLabel: 'Wi-Fi 2.4G',
    rfCatalogIds: ['wifi_24g'],
  },
  {
    id: 'wifi_5',
    domains: ['wifi'],
    label: 'Wi-Fi 5 / 6E GHz',
    shortLabel: 'Wi-Fi 5G',
    rfCatalogIds: ['wifi_5g_unii1', 'wifi_5g_unii3'],
  },
  {
    id: 'adsb_1090',
    domains: ['rf'],
    label: 'ADS-B (1090 MHz)',
    shortLabel: 'ADS-B',
    rfCatalogIds: ['adsb_1090'],
  },
  {
    id: 'airband',
    domains: ['rf', 'ham'],
    label: 'Aviation VHF Airband',
    shortLabel: 'Airband',
    rfCatalogIds: ['airband_vhf'],
  },
  {
    id: 'gnss',
    domains: ['rf'],
    label: 'GNSS (GPS / Galileo)',
    shortLabel: 'GNSS',
    rfCatalogIds: ['gnss'],
  },
  {
    id: 'cell',
    domains: ['rf'],
    label: '4G / 5G Cellular',
    shortLabel: 'Cellular',
    rfCatalogIds: ['cell_eu'],
  },
];

export const FORM_FACTORS: FormFactorDef[] = [
  // RC / FPV
  {
    id: 'omni_cp',
    label: 'Omni CP (Lollipop / Cloverleaf / Pagoda)',
    shortLabel: 'Omni CP',
    domains: ['rc'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'patch',
    label: 'Patch / Crosshair (Directional)',
    shortLabel: 'Patch',
    domains: ['rc', 'wifi', 'iot'],
    defaultRadiationType: 'directional',
  },
  {
    id: 'helical',
    label: 'Helical (Directional)',
    shortLabel: 'Helical',
    domains: ['rc', 'ham'],
    defaultRadiationType: 'directional',
  },
  {
    id: 'dipole_t',
    label: 'T-Antenna / Dipole (Immortal-T)',
    shortLabel: 'T-Dipole',
    domains: ['rc', 'iot'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'linear_stub',
    label: 'Linear Dipole / Stub',
    shortLabel: 'Linear Stub',
    domains: ['rc', 'wifi', 'iot'],
    defaultRadiationType: 'omni',
  },
  // HAM / PMR / IoT / RF
  {
    id: 'whip_ht',
    label: 'HT Whip (Rubber Duck / 771 / Signal Stick)',
    shortLabel: 'HT Whip',
    domains: ['ham', 'free', 'iot', 'rf'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'telescopic',
    label: 'Telescopic Whip (1/4λ / 1/2λ / 5/8λ)',
    shortLabel: 'Telescopic',
    domains: ['ham', 'free', 'rf'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'foldable',
    label: 'Tactical Foldable Blade',
    shortLabel: 'Foldable',
    domains: ['ham', 'free'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'stubby',
    label: 'Micro Stubby',
    shortLabel: 'Stubby',
    domains: ['ham', 'free', 'iot', 'rc'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'jpole_rollup',
    label: 'J-Pole / Roll-Up Slim Jim',
    shortLabel: 'J-Pole',
    domains: ['ham', 'free'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'collinear_base',
    label: 'Base Collinear / Fiberglass (X50/X200)',
    shortLabel: 'Base Omni',
    domains: ['ham', 'free', 'iot', 'rf'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'yagi',
    label: 'Yagi / Log-Periodic / Moxon',
    shortLabel: 'Yagi',
    domains: ['ham', 'rc', 'iot', 'wifi', 'rf'],
    defaultRadiationType: 'directional',
  },
  {
    id: 'wire_efhw',
    label: 'Wire / EFHW / Inverted-V',
    shortLabel: 'Wire / HF',
    domains: ['ham'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'pcb_chip',
    label: 'PCB / Ceramic Patch / Chip',
    shortLabel: 'PCB',
    domains: ['iot', 'wifi', 'rf', 'rc'],
    defaultRadiationType: 'omni',
  },
  {
    id: 'other',
    label: 'Other',
    shortLabel: 'Other',
    domains: ['rc', 'ham', 'free', 'iot', 'wifi', 'rf'],
    defaultRadiationType: 'omni',
  },
];

// Quick lookup helpers
export function getDomainDef(id: AntennaDomainId): DomainDef {
  return ANTENNA_DOMAINS.find((d) => d.id === id) ?? ANTENNA_DOMAINS[0];
}

export function getApplicationDef(id: AntennaApplicationId): ApplicationDef {
  return ANTENNA_APPLICATIONS.find((a) => a.id === id) ?? ANTENNA_APPLICATIONS[0];
}

export function getApplicationsForDomain(domain: AntennaDomainId): ApplicationDef[] {
  return ANTENNA_APPLICATIONS.filter((a) => a.domain === domain);
}

export function getBandProfilesFor(
  domain: AntennaDomainId,
  application?: AntennaApplicationId
): BandProfileDef[] {
  return BAND_PROFILES.filter((bp) => {
    if (!bp.domains.includes(domain)) return false;
    if (application && bp.applications && !bp.applications.includes(application)) return false;
    return true;
  });
}

export function getBandProfileDef(id: BandProfileId): BandProfileDef | undefined {
  return BAND_PROFILES.find((b) => b.id === id);
}

export function getFormFactorsForDomain(domain: AntennaDomainId): FormFactorDef[] {
  return FORM_FACTORS.filter((f) => f.domains.includes(domain));
}

export function getFormFactorDef(id: AntennaFormFactorId): FormFactorDef | undefined {
  return FORM_FACTORS.find((f) => f.id === id);
}

export function getConnectorsForApplication(
  application?: AntennaApplicationId
): {
  primary: Exclude<ConnectorOption, ''>[];
  secondary: Exclude<ConnectorOption, ''>[];
} {
  const all: Exclude<ConnectorOption, ''>[] = [
    'SMA',
    'SMA-M',
    'SMA-F',
    'RP-SMA',
    'uFL',
    'MMCX',
    'BNC',
    'N-Type',
    'PL-259',
    'TNC',
    'Other',
  ];
  if (!application) return { primary: all, secondary: [] };
  const appDef = getApplicationDef(application);
  const primary = appDef.primaryConnectors;
  const secondary = all.filter((c) => !primary.includes(c));
  return { primary, secondary };
}

/**
 * Convert an antenna's BandProfileIds into concrete MarkerBands from RF_CATALOG,
 * deduplicated and ordered. Used by Antenna Detail page and Compare "Fit Bands".
 */
export function buildBandsFromProfiles(profiles: BandProfileId[]): MarkerBand[] {
  const seen = new Set<string>();
  const bands: MarkerBand[] = [];
  for (const pid of profiles) {
    const def = getBandProfileDef(pid);
    if (!def) continue;
    for (const cid of def.rfCatalogIds) {
      if (seen.has(cid)) continue;
      const rf = getRfSet(cid);
      if (!rf) continue;
      seen.add(cid);
      bands.push(bandFromRfSet(rf));
    }
  }
  return bands;
}

// ---------------------------------------------------------------------------
// Global Per-Application Band Preferences (shared across Taxonomy, Library, Compare & VNA Sweep)
// ---------------------------------------------------------------------------
export type AppBandPrefs = Record<string, string[]>;
export const APP_BAND_PREFS_STORAGE_KEY = 'lv_app_band_prefs_v1';

export const APP_CANDIDATE_CATALOG_IDS: Record<AntennaApplicationId, string[]> = {
  fpv_video: [
    'fpv_raceband',
    'o4_58g',
    'fpv_fatshark',
    'fpv_boscam_a',
    'fpv_boscam_b',
    'fpv_boscam_e',
    'fpv_lowband',
    'o4_51g',
    'fpv_13g',
  ],
  rc_control: ['elrs_24g', 'elrs_868_eu', 'elrs_915_us', 'ism_433_eu'],
  ham_ht: [
    'ham_2m_eu',
    'ham_70cm_eu',
    'pmr446_eu',
    'cz_vor16_vhf',
    'cz_vor16_uhf',
    'ham_6m_eu',
    'ham_23cm',
  ],
  ham_portable: ['ham_40m_eu', 'ham_20m', 'ham_15m', 'ham_10m', 'ham_2m_eu', 'ham_70cm_eu'],
  ham_mobile: ['ham_2m_eu', 'ham_70cm_eu', 'ham_6m_eu', 'ham_10m'],
  ham_base: ['ham_2m_eu', 'ham_70cm_eu', 'ham_23cm', 'ham_6m_eu'],
  ham_sat: ['ham_2m_eu', 'ham_70cm_eu', 'ham_13cm'],
  free_ht: ['pmr446_eu', 'cz_vor16_vhf', 'cz_vor16_uhf', 'lpd433_eu', 'cb_27'],
  free_mobile_base: ['cb_27', 'frs_gmrs_us', 'pmr446_eu'],
  iot_node: ['lora_868_eu', 'lora_915_us', 'ism_433_eu', 'ble_zigbee_24g'],
  iot_gateway: ['lora_868_eu', 'lora_915_us', 'ism_433_eu'],
  wifi_client: ['wifi_24g', 'wifi_5g_unii1', 'wifi_5g_unii2', 'wifi_5g_unii3', 'wifi_6e_low'],
  wifi_ap_ptp: ['wifi_24g', 'wifi_5g_unii1', 'wifi_5g_unii2', 'wifi_5g_unii3'],
  rf_rx: ['adsb_1090', 'airband_vhf', 'gnss', 'marine_vhf', 'dab_eu'],
  rf_txrx: ['marine_vhf', 'cell_eu'],
};

export const APP_DEFAULT_CATALOG_IDS: Record<AntennaApplicationId, string[]> = {
  fpv_video: [
    'fpv_raceband',
    'o4_58g',
    'fpv_fatshark',
    'fpv_boscam_a',
    'fpv_boscam_b',
    'fpv_boscam_e',
  ],
  rc_control: ['elrs_24g', 'elrs_868_eu'],
  ham_ht: ['ham_2m_eu', 'ham_70cm_eu'],
  ham_portable: ['ham_40m_eu', 'ham_20m', 'ham_2m_eu', 'ham_70cm_eu'],
  ham_mobile: ['ham_2m_eu', 'ham_70cm_eu'],
  ham_base: ['ham_2m_eu', 'ham_70cm_eu'],
  ham_sat: ['ham_2m_eu', 'ham_70cm_eu'],
  free_ht: ['pmr446_eu'],
  free_mobile_base: ['cb_27'],
  iot_node: ['lora_868_eu'],
  iot_gateway: ['lora_868_eu'],
  wifi_client: ['wifi_24g', 'wifi_5g_unii1', 'wifi_5g_unii3'],
  wifi_ap_ptp: ['wifi_24g', 'wifi_5g_unii3'],
  rf_rx: ['adsb_1090'],
  rf_txrx: ['marine_vhf'],
};

export function getCandidateCatalogIdsForApp(
  domain: AntennaDomainId,
  application: AntennaApplicationId,
  profileBands: MarkerBand[] = []
): string[] {
  const base = profileBands.map((b) => b.sourceId).filter((x): x is string => Boolean(x));
  const list = [...base, ...(APP_CANDIDATE_CATALOG_IDS[application] ?? [])];
  if (list.length === 0) {
    const domFallback = RF_CATALOG.filter((rf) =>
      domain === 'rc' ? rf.domain === 'fpv' : rf.domain === domain
    ).map((rf) => rf.id);
    list.push(...domFallback);
  }
  return Array.from(new Set(list));
}

export function resolveConfiguredCatalogIdsForApp(
  application: AntennaApplicationId,
  prefs: AppBandPrefs
): string[] {
  const custom = prefs[application];
  if (custom && custom.length > 0) return custom;
  return APP_DEFAULT_CATALOG_IDS[application] ?? [];
}

export function buildBandsFromCatalogIds(ids: string[]): MarkerBand[] {
  const seen = new Set<string>();
  const out: MarkerBand[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const rf = getRfSet(id);
    if (!rf) continue;
    seen.add(id);
    out.push(bandFromRfSet(rf));
  }
  return out;
}

/**
 * Smart non-destructive inference of 4-axis taxonomy from existing SavedAntenna
 * metadata (name, polarization, connector, sweep range, notes, spec).
 */
export function inferAntennaTaxonomy(
  a: Pick<SavedAntenna, 'name' | 'polarization' | 'connector' | 'notes' | 'startHz' | 'stopHz' | 'spec' | 'taxonomy'>
): AntennaTaxonomy {
  if (a.taxonomy) return a.taxonomy;

  const text = `${a.name} ${a.notes || ''}`.toLowerCase();
  const startMhz = (a.startHz || 0) / 1e6;
  const stopMhz = (a.stopHz || 0) / 1e6;
  const isCp = a.polarization === 'RHCP' || a.polarization === 'LHCP';

  // Form factor guess
  const guessFormFactor = (domain: AntennaDomainId): AntennaFormFactorId => {
    if (/crosshair|patch|x-?air|echo\s*2/i.test(text)) return 'patch';
    if (/helical/i.test(text)) return 'helical';
    if (/yagi|arrow|moxon|log.?per/i.test(text)) return 'yagi';
    if (/immortal|t-?antenna|dipole/i.test(text)) return 'dipole_t';
    if (/telescop|rh770|rh205|mfj-?1714|long\s*ranger/i.test(text)) return 'telescopic';
    if (/tactical|foldable|abbree.*\d+cm/i.test(text)) return 'foldable';
    if (/j-?pole|slim\s*jim|dbj|roll-?up/i.test(text)) return 'jpole_rollup';
    if (/efhw|end.?fed|wire|inv.?v/i.test(text)) return 'wire_efhw';
    if (/x50|x30|x200|base\s*station|collinear/i.test(text)) return 'collinear_base';
    if (/stubby|805s|501/i.test(text)) return 'stubby';
    if (domain === 'rc') {
      if (a.spec?.radiationType === 'directional') return 'patch';
      return isCp ? 'omni_cp' : 'dipole_t';
    }
    if (domain === 'ham' || domain === 'free') return 'whip_ht';
    return 'other';
  };

  // 1. FPV 5.8 GHz / 4.9-6.0 GHz
  if (
    isCp ||
    /lollipop|pagoda|triumph|singularity|mad\s*mushroom|crosshair|triple\s*feed|momoda|flywoo\s*lds|vas\s*ion|x-?air|axii|cherry|osprey|albatross|dji\s*o[34]|walksnail|fpv/i.test(text) ||
    (startMhz >= 4000 && stopMhz <= 6500 && !/wifi|wi-fi/i.test(text))
  ) {
    const profiles: BandProfileId[] = [];
    if (stopMhz >= 5600 || startMhz === 0) profiles.push('fpv_58');
    if (startMhz > 0 && startMhz <= 5350 && stopMhz >= 5500) profiles.push('fpv_54_low');
    if (/4\.?9g|lowband/i.test(text) && !profiles.includes('fpv_54_low')) {
      profiles.push('fpv_54_low');
    }
    if (profiles.length === 0) profiles.push('fpv_58');
    return {
      domain: 'rc',
      application: 'fpv_video',
      bandProfiles: profiles,
      formFactor: guessFormFactor('rc'),
    };
  }

  // 2. RC Control (ELRS / Crossfire / Tracer)
  if (/elrs|crossfire|crsf|immortal|tracer|ghost|radiomaster|happymodel|betafpv/i.test(text)) {
    const profiles: BandProfileId[] = [];
    if (/2\.?4|2400/i.test(text) || (startMhz >= 2200 && stopMhz <= 2650)) profiles.push('rc_24_elrs');
    if (/868/i.test(text) || (startMhz <= 870 && stopMhz >= 865)) profiles.push('rc_868_eu');
    if (/915/i.test(text) || (startMhz <= 915 && stopMhz >= 920)) profiles.push('rc_915_us');
    if (profiles.length === 0) profiles.push('rc_24_elrs');
    return {
      domain: 'rc',
      application: 'rc_control',
      bandProfiles: profiles,
      formFactor: guessFormFactor('rc'),
    };
  }

  // 3. IoT / LoRa / Meshtastic
  if (/lora|meshtastic|rak|muzi|gizont|helium/i.test(text)) {
    const profiles: BandProfileId[] = [];
    if (/868/i.test(text) || (startMhz <= 870 && stopMhz >= 865)) profiles.push('lora_868');
    if (/915/i.test(text) || (startMhz <= 915 && stopMhz >= 920)) profiles.push('lora_915');
    if (/433/i.test(text)) profiles.push('ism_433');
    if (profiles.length === 0) profiles.push('lora_868');
    return {
      domain: 'iot',
      application: /gateway|base|fiberglass|collinear/i.test(text) ? 'iot_gateway' : 'iot_node',
      bandProfiles: profiles,
      formFactor: guessFormFactor('iot'),
    };
  }

  // 4. PMR / CB / GMRS
  if (/\bpmr\b|pmr446|\bcb\b|27\s*mhz|sirio|president|firestik|gmrs|frs|vor16/i.test(text) || (startMhz >= 25 && stopMhz <= 30)) {
    const profiles: BandProfileId[] = [];
    if (/cb|27/i.test(text) || (startMhz >= 25 && stopMhz <= 30)) profiles.push('cb_27');
    if (/pmr/i.test(text)) profiles.push('pmr446');
    if (/gmrs|frs/i.test(text)) profiles.push('gmrs_frs');
    if (profiles.length === 0) profiles.push('pmr446');
    return {
      domain: 'free',
      application: /mobile|base|mag|sirio|wilson/i.test(text) ? 'free_mobile_base' : 'free_ht',
      bandProfiles: profiles,
      formFactor: guessFormFactor('free'),
    };
  }

  // 5. Wi-Fi
  if (/wi-?fi|alfa|2\.4g.*5g/i.test(text)) {
    return {
      domain: 'wifi',
      application: /ap|panel|sector|yagi/i.test(text) ? 'wifi_ap_ptp' : 'wifi_client',
      bandProfiles: stopMhz > 4500 ? ['wifi_5'] : ['wifi_24'],
      formFactor: guessFormFactor('wifi'),
    };
  }

  // 6. ADS-B / GNSS / Airband
  if (/ads-?b|1090|flightaware|gnss|gps|airband/i.test(text)) {
    const profiles: BandProfileId[] = [];
    if (/ads-?b|1090|flightaware/i.test(text)) profiles.push('adsb_1090');
    if (/gnss|gps/i.test(text)) profiles.push('gnss');
    if (/airband/i.test(text)) profiles.push('airband');
    return {
      domain: 'rf',
      application: 'rf_rx',
      bandProfiles: profiles.length ? profiles : ['adsb_1090'],
      formFactor: guessFormFactor('rf'),
    };
  }

  // 7. HAM Radio (HT / Portable / Base / Sat) — also fallback for VHF/UHF/HF sweeps
  if (
    /diamond|nagoya|comet|signal\s*stick|abbree|smiley|baofeng|quansheng|yaesu|icom|kenwood|retevis|tidradio|srh|rh77|na-?771|na-?701|2m|70cm|vhf|uhf|ham|arrow|ed\s*fong/i.test(text) ||
    (stopMhz > 0 && stopMhz <= 1400)
  ) {
    const profiles: BandProfileId[] = [];
    if (/2m|144|145|vhf/i.test(text) || (startMhz <= 145 && stopMhz >= 145)) profiles.push('ham_2m');
    if (/70cm|430|435|uhf/i.test(text) || (startMhz <= 435 && stopMhz >= 435)) profiles.push('ham_70cm');
    if (/pmr|446/i.test(text)) profiles.push('pmr446');
    if (/6m|50\s*mhz/i.test(text)) profiles.push('ham_6m');
    if (/23cm|1\.2\s*g/i.test(text)) profiles.push('ham_23cm');
    if (stopMhz > 0 && stopMhz <= 32) profiles.push('ham_hf');
    if (profiles.length === 0) profiles.push('ham_2m', 'ham_70cm');

    let app: AntennaApplicationId = 'ham_ht';
    if (/sat|arrow|iss/i.test(text)) app = 'ham_sat';
    else if (/base|x50|x30|x200|dbj-?1/i.test(text)) app = 'ham_base';
    else if (/mag|mobile|ut-?72/i.test(text)) app = 'ham_mobile';
    else if (/roll-?up|sota|pota|efhw|wire/i.test(text)) app = 'ham_portable';

    return {
      domain: 'ham',
      application: app,
      bandProfiles: profiles,
      formFactor: guessFormFactor('ham'),
    };
  }

  // Generic default
  return {
    domain: 'rc',
    application: 'fpv_video',
    bandProfiles: ['fpv_58'],
    formFactor: guessFormFactor('rc'),
  };
}
