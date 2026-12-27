import { formatFreqShort, type MarkerBand, type StandaloneMarker } from './math';

export type RFRegion = 'EU' | 'US' | 'ALL';
export type RFDomainId = 'fpv' | 'ham' | 'free' | 'iot' | 'wifi' | 'rf' | 'custom';

export interface RFDomain {
  id: RFDomainId;
  label: string;
}

export interface RFSet {
  id: string;
  domain: Exclude<RFDomainId, 'custom'>;
  regions: ('EU' | 'US')[];
  name: string;
  startHz: number;
  stopHz: number;
  color: string;
  channels: [string, number][];
}

export const REGIONS: { code: RFRegion; label: string }[] = [
  { code: 'EU', label: 'EU / CZ (CE, IARU R1)' },
  { code: 'US', label: 'US (FCC, IARU R2)' },
  { code: 'ALL', label: 'All regions' },
];

export const DOMAINS: RFDomain[] = [
  { id: 'fpv', label: 'FPV / RC' },
  { id: 'ham', label: 'HAM' },
  { id: 'free', label: 'PMR / CB / Free' },
  { id: 'iot', label: 'IoT / ISM' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'rf', label: 'GNSS / Cell / RF' },
  { id: 'custom', label: 'Custom' },
];

const BOTH: ('EU' | 'US')[] = ['EU', 'US'];
const EU: ('EU' | 'US')[] = ['EU'];
const US: ('EU' | 'US')[] = ['US'];

export const MARKER_PALETTE = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#22c55e',
  '#14b8a6',
  '#38bdf8',
  '#818cf8',
  '#e879f9',
];

export const RF_CATALOG: RFSet[] = [
  // FPV / RC
  {
    id: 'o4_51g', domain: 'fpv', regions: BOTH, name: 'DJI O4 5.1 GHz',
    startHz: 5_170_000_000, stopHz: 5_250_000_000, color: '#38bdf8',
    channels: [['Ch36', 5_180e6], ['Ch40', 5_200e6], ['Ch44', 5_220e6], ['Ch48', 5_240e6]],
  },
  {
    id: 'o4_58g', domain: 'fpv', regions: BOTH, name: 'DJI O4 5.8 GHz',
    startHz: 5_725_000_000, stopHz: 5_850_000_000, color: '#f59e0b',
    channels: [['Ch1', 5_768.5e6], ['Ch2', 5_789.5e6], ['40/60', 5_794.5e6], ['Ch3', 5_814.5e6]],
  },
  {
    id: 'fpv_raceband', domain: 'fpv', regions: BOTH, name: 'FPV 5.8G Raceband (R1-R8)',
    startHz: 5_645_000_000, stopHz: 5_945_000_000, color: '#22c55e',
    channels: [
      ['R1', 5_658e6], ['R2', 5_695e6], ['R3', 5_732e6], ['R4', 5_769e6],
      ['R5', 5_806e6], ['R6', 5_843e6], ['R7', 5_880e6], ['R8', 5_917e6],
    ],
  },
  {
    id: 'fpv_fatshark', domain: 'fpv', regions: BOTH, name: 'FPV 5.8G FatShark (F1-F8)',
    startHz: 5_730_000_000, stopHz: 5_890_000_000, color: '#a78bfa',
    channels: [
      ['F1', 5_740e6], ['F2', 5_760e6], ['F3', 5_780e6], ['F4', 5_800e6],
      ['F5', 5_820e6], ['F6', 5_840e6], ['F7', 5_860e6], ['F8', 5_880e6],
    ],
  },
  {
    id: 'fpv_boscam_a', domain: 'fpv', regions: BOTH, name: 'FPV 5.8G Boscam A (A1-A8)',
    startHz: 5_715_000_000, stopHz: 5_875_000_000, color: '#fb7185',
    channels: [
      ['A8', 5_725e6], ['A7', 5_745e6], ['A6', 5_765e6], ['A5', 5_785e6],
      ['A4', 5_805e6], ['A3', 5_825e6], ['A2', 5_845e6], ['A1', 5_865e6],
    ],
  },
  {
    id: 'fpv_boscam_b', domain: 'fpv', regions: BOTH, name: 'FPV 5.8G Boscam B (B1-B8)',
    startHz: 5_723_000_000, stopHz: 5_876_000_000, color: '#14b8a6',
    channels: [
      ['B1', 5_733e6], ['B2', 5_752e6], ['B3', 5_771e6], ['B4', 5_790e6],
      ['B5', 5_809e6], ['B6', 5_828e6], ['B7', 5_847e6], ['B8', 5_866e6],
    ],
  },
  {
    id: 'fpv_boscam_e', domain: 'fpv', regions: BOTH, name: 'FPV 5.8G Boscam E (E1-E8)',
    startHz: 5_635_000_000, stopHz: 5_955_000_000, color: '#38bdf8',
    channels: [
      ['E4', 5_645e6], ['E3', 5_665e6], ['E2', 5_685e6], ['E1', 5_705e6],
      ['E5', 5_885e6], ['E6', 5_905e6], ['E7', 5_925e6], ['E8', 5_945e6],
    ],
  },
  {
    id: 'fpv_lowband', domain: 'fpv', regions: BOTH, name: 'FPV 5.4G Lowband (L1-L8)',
    startHz: 5_350_000_000, stopHz: 5_635_000_000, color: '#f59e0b',
    channels: [
      ['L1', 5_362e6], ['L2', 5_399e6], ['L3', 5_436e6], ['L4', 5_473e6],
      ['L5', 5_510e6], ['L6', 5_547e6], ['L7', 5_584e6], ['L8', 5_621e6],
    ],
  },
  {
    id: 'fpv_13g', domain: 'fpv', regions: BOTH, name: 'FPV 1.3 GHz Video',
    startHz: 1_200_000_000, stopHz: 1_360_000_000, color: '#fb7185',
    channels: [['1240', 1_240e6], ['1258', 1_258e6], ['1280', 1_280e6], ['1320', 1_320e6], ['1360', 1_360e6]],
  },
  {
    id: 'elrs_24g', domain: 'fpv', regions: BOTH, name: 'ELRS / RC 2.4 GHz',
    startHz: 2_400_000_000, stopHz: 2_483_500_000, color: '#14b8a6',
    channels: [['Lo', 2_405e6], ['Mid', 2_442e6], ['Hi', 2_479e6]],
  },
  {
    id: 'elrs_868_eu', domain: 'fpv', regions: EU, name: 'ELRS / Crossfire 868 MHz (EU)',
    startHz: 863_000_000, stopHz: 870_000_000, color: '#38bdf8',
    channels: [['866', 866e6], ['868', 868e6], ['869.5', 869.5e6]],
  },
  {
    id: 'elrs_915_us', domain: 'fpv', regions: US, name: 'ELRS / Crossfire 915 MHz (US)',
    startHz: 902_000_000, stopHz: 928_000_000, color: '#38bdf8',
    channels: [['905', 905e6], ['915', 915e6], ['925', 925e6]],
  },

  // HAM (IARU R1 EU & R2 US)
  { id: 'ham_160m_eu', domain: 'ham', regions: EU, name: '160m HF (EU 1.81-2.00 MHz)', startHz: 1_810_000, stopHz: 2_000_000, color: '#38bdf8', channels: [['CW', 1_830e3], ['FT8', 1_840e3], ['SSB', 1_900e3]] },
  { id: 'ham_160m_us', domain: 'ham', regions: US, name: '160m HF (US 1.80-2.00 MHz)', startHz: 1_800_000, stopHz: 2_000_000, color: '#38bdf8', channels: [['CW', 1_825e3], ['FT8', 1_840e3], ['SSB', 1_900e3]] },
  { id: 'ham_80m_eu', domain: 'ham', regions: EU, name: '80m HF (EU 3.50-3.80 MHz)', startHz: 3_500_000, stopHz: 3_800_000, color: '#22c55e', channels: [['CW', 3_530e3], ['FT8', 3_573e3], ['SSB', 3_700e3]] },
  { id: 'ham_80m_us', domain: 'ham', regions: US, name: '80m HF (US 3.50-4.00 MHz)', startHz: 3_500_000, stopHz: 4_000_000, color: '#22c55e', channels: [['CW', 3_530e3], ['FT8', 3_573e3], ['SSB', 3_850e3]] },
  { id: 'ham_60m_eu', domain: 'ham', regions: EU, name: '60m HF (EU WRC-15)', startHz: 5_351_500, stopHz: 5_366_500, color: '#14b8a6', channels: [['CW', 5_353e3], ['FT8', 5_357e3], ['SSB', 5_362e3]] },
  { id: 'ham_60m_us', domain: 'ham', regions: US, name: '60m HF (US 5 Channels)', startHz: 5_330_500, stopHz: 5_406_500, color: '#14b8a6', channels: [['Ch1', 5_332e3], ['Ch2', 5_348e3], ['Ch3', 5_358.5e3], ['Ch4', 5_373e3], ['Ch5', 5_405e3]] },
  { id: 'ham_40m_eu', domain: 'ham', regions: EU, name: '40m HF (EU 7.00-7.20 MHz)', startHz: 7_000_000, stopHz: 7_200_000, color: '#f59e0b', channels: [['CW', 7_030e3], ['FT8', 7_074e3], ['SSB', 7_150e3]] },
  { id: 'ham_40m_us', domain: 'ham', regions: US, name: '40m HF (US 7.00-7.30 MHz)', startHz: 7_000_000, stopHz: 7_300_000, color: '#f59e0b', channels: [['CW', 7_030e3], ['FT8', 7_074e3], ['SSB', 7_200e3]] },
  { id: 'ham_30m', domain: 'ham', regions: BOTH, name: '30m HF (10.10-10.15 MHz)', startHz: 10_100_000, stopHz: 10_150_000, color: '#a78bfa', channels: [['CW', 10_116e3], ['FT8', 10_136e3]] },
  { id: 'ham_20m', domain: 'ham', regions: BOTH, name: '20m HF (14.00-14.35 MHz)', startHz: 14_000_000, stopHz: 14_350_000, color: '#22c55e', channels: [['CW', 14_060e3], ['FT8', 14_074e3], ['SSB', 14_200e3], ['SSB Hi', 14_300e3]] },
  { id: 'ham_17m', domain: 'ham', regions: BOTH, name: '17m HF (18.068-18.168 MHz)', startHz: 18_068_000, stopHz: 18_168_000, color: '#38bdf8', channels: [['CW', 18_080e3], ['FT8', 18_100e3], ['SSB', 18_130e3]] },
  { id: 'ham_15m', domain: 'ham', regions: BOTH, name: '15m HF (21.00-21.45 MHz)', startHz: 21_000_000, stopHz: 21_450_000, color: '#fb7185', channels: [['CW', 21_060e3], ['FT8', 21_074e3], ['SSB', 21_250e3]] },
  { id: 'ham_12m', domain: 'ham', regions: BOTH, name: '12m HF (24.89-24.99 MHz)', startHz: 24_890_000, stopHz: 24_990_000, color: '#14b8a6', channels: [['CW', 24_906e3], ['FT8', 24_915e3], ['SSB', 24_950e3]] },
  { id: 'ham_10m', domain: 'ham', regions: BOTH, name: '10m HF (28.00-29.70 MHz)', startHz: 28_000_000, stopHz: 29_700_000, color: '#f59e0b', channels: [['CW', 28_060e3], ['FT8', 28_074e3], ['SSB', 28_400e3], ['FM', 29_600e3]] },
  { id: 'ham_6m_eu', domain: 'ham', regions: EU, name: '6m VHF (EU 50-52 MHz)', startHz: 50_000_000, stopHz: 52_000_000, color: '#38bdf8', channels: [['CW', 50_090e3], ['SSB', 50_150e3], ['FT8', 50_313e3], ['FM', 51_510e3]] },
  { id: 'ham_6m_us', domain: 'ham', regions: US, name: '6m VHF (US 50-54 MHz)', startHz: 50_000_000, stopHz: 54_000_000, color: '#38bdf8', channels: [['CW', 50_090e3], ['SSB', 50_125e3], ['FT8', 50_313e3], ['FM', 52_525e3]] },
  { id: 'ham_2m_eu', domain: 'ham', regions: EU, name: '2m VHF (EU 144-146 MHz)', startHz: 144_000_000, stopHz: 146_000_000, color: '#a78bfa', channels: [['CW', 144_050e3], ['SSB', 144_300e3], ['APRS', 144_800e3], ['FM', 145_500e3]] },
  { id: 'ham_2m_us', domain: 'ham', regions: US, name: '2m VHF (US 144-148 MHz)', startHz: 144_000_000, stopHz: 148_000_000, color: '#a78bfa', channels: [['CW', 144_100e3], ['SSB', 144_200e3], ['APRS', 144_390e3], ['FM', 146_520e3]] },
  { id: 'ham_70cm_eu', domain: 'ham', regions: EU, name: '70cm UHF (EU 430-440 MHz)', startHz: 430_000_000, stopHz: 440_000_000, color: '#fb7185', channels: [['SSB', 432_200e3], ['FM', 433_500e3], ['Sat', 435_500e3], ['Rpt', 438_500e3]] },
  { id: 'ham_70cm_us', domain: 'ham', regions: US, name: '70cm UHF (US 420-450 MHz)', startHz: 420_000_000, stopHz: 450_000_000, color: '#fb7185', channels: [['SSB', 432_100e3], ['Sat', 435_500e3], ['FM', 446_000e3]] },
  { id: 'ham_23cm', domain: 'ham', regions: BOTH, name: '23cm SHF (1.24-1.30 GHz)', startHz: 1_240_000_000, stopHz: 1_300_000_000, color: '#14b8a6', channels: [['SSB', 1_296.2e6], ['FM', 1_297.5e6]] },
  { id: 'ham_13cm', domain: 'ham', regions: BOTH, name: '13cm SHF (2.30-2.45 GHz)', startHz: 2_300_000_000, stopHz: 2_450_000_000, color: '#22c55e', channels: [['SSB', 2_320.2e6], ['QO-100', 2_400.25e6]] },
  { id: 'ham_6cm_eu', domain: 'ham', regions: EU, name: '6cm SHF (EU 5.65-5.85 GHz)', startHz: 5_650_000_000, stopHz: 5_850_000_000, color: '#f59e0b', channels: [['NB', 5_760.2e6], ['WB', 5_800e6]] },
  { id: 'ham_6cm_us', domain: 'ham', regions: US, name: '6cm SHF (US 5.65-5.925 GHz)', startHz: 5_650_000_000, stopHz: 5_925_000_000, color: '#f59e0b', channels: [['NB', 5_760.2e6], ['WB', 5_850e6]] },

  // PMR / CB / License-Free
  { id: 'pmr446_eu', domain: 'free', regions: EU, name: 'PMR446 (EU Ch1-Ch16)', startHz: 446_000_000, stopHz: 446_200_000, color: '#22c55e', channels: [['Ch1', 446_006_250], ['Ch4', 446_043_750], ['Ch8', 446_093_750], ['Ch12', 446_143_750], ['Ch16', 446_193_750]] },
  { id: 'cb_27', domain: 'free', regions: BOTH, name: 'CB 27 MHz (Ch1-Ch40)', startHz: 26_965_000, stopHz: 27_405_000, color: '#f59e0b', channels: [['Ch1', 26_965e3], ['Ch9', 27_065e3], ['Ch19', 27_185e3], ['Ch40', 27_405e3]] },
  { id: 'cz_vor16_vhf', domain: 'free', regions: EU, name: 'CZ Shared VHF (VO-R/16)', startHz: 172_600_000, stopHz: 173_100_000, color: '#38bdf8', channels: [['V1', 172_650e3], ['V2', 172_725e3], ['V3', 172_950e3], ['V4', 172_975e3], ['V5', 173_050e3]] },
  { id: 'cz_vor16_uhf', domain: 'free', regions: EU, name: 'CZ Shared UHF (VO-R/16)', startHz: 448_450_000, stopHz: 449_850_000, color: '#a78bfa', channels: [['U1', 448_490e3], ['U2', 448_570e3], ['U3', 448_610e3], ['U4', 449_770e3], ['U5', 449_810e3]] },
  { id: 'lpd433_eu', domain: 'free', regions: EU, name: 'LPD433 (EU Ch1-Ch69)', startHz: 433_075_000, stopHz: 434_775_000, color: '#14b8a6', channels: [['Ch1', 433_075e3], ['Ch35', 433_925e3], ['Ch69', 434_775e3]] },
  { id: 'frs_gmrs_us', domain: 'free', regions: US, name: 'FRS / GMRS (US 462/467 MHz)', startHz: 462_550_000, stopHz: 467_725_000, color: '#22c55e', channels: [['Ch1', 462_562_500], ['Ch8', 467_562_500], ['Ch15', 462_550_000], ['Ch22', 462_725_000]] },
  { id: 'murs_us', domain: 'free', regions: US, name: 'MURS (US 151-154 MHz)', startHz: 151_800_000, stopHz: 154_650_000, color: '#38bdf8', channels: [['Ch1', 151_820e3], ['Ch2', 151_880e3], ['Ch3', 151_940e3], ['Ch4', 154_570e3], ['Ch5', 154_600e3]] },

  // IoT / ISM
  { id: 'lora_868_eu', domain: 'iot', regions: EU, name: 'Meshtastic / LoRa 868 (EU)', startHz: 863_000_000, stopHz: 870_000_000, color: '#38bdf8', channels: [['LoRa1', 868_100e3], ['LoRa2', 868_300e3], ['LoRa3', 868_500e3], ['Mesh', 869_525e3]] },
  { id: 'lora_915_us', domain: 'iot', regions: US, name: 'Meshtastic / LoRa 915 (US)', startHz: 902_000_000, stopHz: 928_000_000, color: '#38bdf8', channels: [['Mesh', 906_875e3], ['Mid', 915_000e3], ['Hi', 923_300e3]] },
  { id: 'ism_433_eu', domain: 'iot', regions: EU, name: 'Meshtastic / ISM 433 (EU)', startHz: 433_050_000, stopHz: 434_790_000, color: '#22c55e', channels: [['LoRa', 433_175e3], ['Mesh', 433_875e3], ['ASK', 433_920e3]] },
  { id: 'ble_zigbee_24g', domain: 'iot', regions: BOTH, name: 'BLE / Zigbee / Thread 2.4G', startHz: 2_400_000_000, stopHz: 2_483_500_000, color: '#a78bfa', channels: [['BLE37', 2_402e6], ['BLE38', 2_426e6], ['Z20', 2_450e6], ['BLE39', 2_480e6]] },
  { id: 'nfc_1356', domain: 'iot', regions: BOTH, name: 'NFC / HF RFID 13.56 MHz', startHz: 13_553_000, stopHz: 13_567_000, color: '#f59e0b', channels: [['NFC', 13_560e3]] },

  // Wi-Fi
  { id: 'wifi_24g', domain: 'wifi', regions: BOTH, name: 'Wi-Fi 2.4 GHz (Ch1-Ch13)', startHz: 2_400_000_000, stopHz: 2_484_000_000, color: '#38bdf8', channels: [['Ch1', 2_412e6], ['Ch6', 2_437e6], ['Ch11', 2_462e6], ['Ch13', 2_472e6]] },
  { id: 'wifi_5g_unii1', domain: 'wifi', regions: BOTH, name: 'Wi-Fi 5G U-NII-1', startHz: 5_150_000_000, stopHz: 5_250_000_000, color: '#22c55e', channels: [['Ch36', 5_180e6], ['Ch40', 5_200e6], ['Ch44', 5_220e6], ['Ch48', 5_240e6]] },
  { id: 'wifi_5g_unii2', domain: 'wifi', regions: BOTH, name: 'Wi-Fi 5G U-NII-2', startHz: 5_250_000_000, stopHz: 5_725_000_000, color: '#a78bfa', channels: [['Ch52', 5_260e6], ['Ch64', 5_320e6], ['Ch100', 5_500e6], ['Ch140', 5_700e6]] },
  { id: 'wifi_5g_unii3', domain: 'wifi', regions: BOTH, name: 'Wi-Fi 5G U-NII-3', startHz: 5_725_000_000, stopHz: 5_850_000_000, color: '#f59e0b', channels: [['Ch149', 5_745e6], ['Ch157', 5_785e6], ['Ch165', 5_825e6]] },
  { id: 'wifi_6e_low', domain: 'wifi', regions: BOTH, name: 'Wi-Fi 6E Lower (5.925-6.3G)', startHz: 5_925_000_000, stopHz: 6_300_000_000, color: '#fb7185', channels: [['Ch1', 5_955e6], ['Ch17', 6_035e6], ['Ch33', 6_115e6], ['Ch49', 6_195e6], ['Ch65', 6_275e6]] },

  // GNSS / Cell / Broadcast / Aviation
  { id: 'gnss', domain: 'rf', regions: BOTH, name: 'GNSS (GPS L1/L2/L5, GLONASS)', startHz: 1_164_000_000, stopHz: 1_610_000_000, color: '#38bdf8', channels: [['L5', 1_176.45e6], ['L2', 1_227.6e6], ['L1/E1', 1_575.42e6], ['GLO', 1_602e6]] },
  { id: 'adsb_1090', domain: 'rf', regions: BOTH, name: 'ADS-B / Mode-S (1090 MHz)', startHz: 1_085_000_000, stopHz: 1_095_000_000, color: '#f59e0b', channels: [['1090', 1_090e6]] },
  { id: 'airband_vhf', domain: 'rf', regions: BOTH, name: 'Aviation VHF Airband', startHz: 118_000_000, stopHz: 137_000_000, color: '#22c55e', channels: [['Guard', 121.5e6], ['ATIS', 126e6], ['ATC', 132e6]] },
  { id: 'marine_vhf', domain: 'rf', regions: BOTH, name: 'Marine VHF (Ch16 & AIS)', startHz: 156_000_000, stopHz: 162_050_000, color: '#14b8a6', channels: [['Ch16', 156.8e6], ['AIS1', 161.975e6], ['AIS2', 162.025e6]] },
  { id: 'fm_broadcast', domain: 'rf', regions: BOTH, name: 'FM Broadcast (87.5-108 MHz)', startHz: 87_500_000, stopHz: 108_000_000, color: '#fb7185', channels: [['88M', 88e6], ['98M', 98e6], ['108M', 108e6]] },
  { id: 'dab_eu', domain: 'rf', regions: EU, name: 'DAB+ Band III (EU)', startHz: 174_000_000, stopHz: 230_000_000, color: '#38bdf8', channels: [['5A', 174.928e6], ['10A', 209.936e6], ['12D', 229.072e6]] },
  { id: 'dvbt2_eu', domain: 'rf', regions: EU, name: 'DVB-T2 UHF TV (EU)', startHz: 470_000_000, stopHz: 694_000_000, color: '#f59e0b', channels: [['Ch21', 474e6], ['Ch35', 586e6], ['Ch48', 690e6]] },
  { id: 'cell_eu', domain: 'rf', regions: EU, name: '4G / 5G Cellular (EU)', startHz: 790_000_000, stopHz: 3_800_000_000, color: '#a78bfa', channels: [['B20', 806e6], ['B8', 942e6], ['B3', 1_842e6], ['B7', 2_655e6], ['n78', 3_550e6]] },
  { id: 'cell_us', domain: 'rf', regions: US, name: '4G / 5G Cellular (US)', startHz: 617_000_000, stopHz: 3_980_000_000, color: '#a78bfa', channels: [['B71', 634e6], ['B12', 737e6], ['B2', 1_960e6], ['B66', 2_155e6], ['n77', 3_800e6]] },
];

const BY_ID = new Map<string, RFSet>(RF_CATALOG.map((s) => [s.id, s]));

export function getRfSet(id: string): RFSet | undefined {
  return BY_ID.get(id);
}

export function filterCatalog(domain: RFDomainId | null, region: RFRegion, query: string): RFSet[] {
  const q = query.trim().toLowerCase();
  return RF_CATALOG.filter((s) => {
    if (region !== 'ALL' && !s.regions.includes(region)) return false;
    if (q) {
      const chStr = s.channels.map(([l, hz]) => `${l} ${hz / 1e6}`).join(' ');
      return `${s.name} ${s.domain} ${chStr}`.toLowerCase().includes(q);
    }
    return domain === null || s.domain === domain;
  });
}

export function rangeLabel(startHz: number, stopHz: number): string {
  return `${formatFreqShort(startHz)} – ${formatFreqShort(stopHz)}`;
}

export function bandFromRfSet(rf: RFSet): MarkerBand {
  return {
    id: `band_${rf.id}`,
    sourceId: rf.id,
    name: rf.name,
    startHz: rf.startHz,
    stopHz: rf.stopHz,
    color: rf.color,
    enabled: true,
    channels: rf.channels.map(([label, freqHz]) => ({
      label,
      freqHz,
      color: rf.color,
      enabled: true,
    })),
  };
}

export function markersFromRfSet(rf: RFSet): StandaloneMarker[] {
  return rf.channels.map(([label, freqHz], i) => ({
    id: `mk_${rf.id}_${i}_${Date.now()}`,
    sourceId: rf.id,
    name: label,
    freqHz,
    color: rf.channels.length > 1 ? MARKER_PALETTE[i % MARKER_PALETTE.length] : rf.color,
  }));
}

export function summarizeBandsShort(bands: MarkerBand[]): string {
  const enabled = bands.filter((b) => b.enabled);
  if (!enabled.length) return 'Off';
  if (enabled.length === 1) {
    return enabled[0].name.length <= 20 ? enabled[0].name : enabled[0].name.slice(0, 19) + '…';
  }
  const prefix = enabled[0].name.split(' ').slice(0, 2).join(' ');
  if (prefix && enabled.every((b) => b.name.startsWith(prefix))) {
    return `${prefix} (${enabled.length})`;
  }
  return `${enabled.length} bands`;
}
