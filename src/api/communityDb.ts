import type { SweepPoint } from '../rf/math';
import type { AntennaSpec } from '../rf/antennaSpec';

export const COMMUNITY_API_BASE = 'https://api.webvna.app';
export const DEFAULT_TURNSTILE_SITEKEY = '0x4AAAAAAHHSHKBXh6qKJsHU';

export type AntennaCategory =
  | 'fpv_video'
  | 'fpv_control'
  | 'ham'
  | 'cb_pmr'
  | 'lora_iot'
  | 'wifi_cell'
  | 'aviation_sat'
  | 'other';

export type AntennaType = 'omni' | 'patch' | 'dipole' | 'whip' | 'yagi' | 'helical' | 'pcb' | 'other';
export type AntennaPolarization = 'RHCP' | 'LHCP' | 'linear' | 'other';
export type AntennaConnector =
  | 'SMA'
  | 'SMA-M'
  | 'SMA-F'
  | 'RP-SMA'
  | 'uFL'
  | 'MMCX'
  | 'BNC'
  | 'N-Type'
  | 'PL-259'
  | 'TNC'
  | 'other';
export type CalQuality = 'sol_connector' | 'sol_vna' | 'uncalibrated';
export type MountEnv = 'free_space' | 'mounted' | 'handheld';
export type AdapterType = 'direct' | 'pigtail' | 'adapter';
export type QualityGrade = 'A' | 'B' | 'C';

export const CATEGORY_LABELS: Record<AntennaCategory, string> = {
  fpv_video: 'FPV Video (5.8G / O4)',
  fpv_control: 'FPV Control (ELRS / CRSF)',
  ham: 'Amateur Radio (HAM)',
  cb_pmr: 'CB 27 MHz / PMR / GMRS',
  lora_iot: 'LoRa / Meshtastic / IoT',
  wifi_cell: 'Wi-Fi / Cellular',
  aviation_sat: 'Aviation / ADS-B / Sat',
  other: 'Other / General',
};

export const TYPE_LABELS: Record<AntennaType, string> = {
  omni: 'Omni / Lollipop',
  patch: 'Patch / Directional',
  dipole: 'Dipole / T-Antenna',
  whip: 'Whip / Monopole',
  yagi: 'Yagi / Log-Periodic',
  helical: 'Helical',
  pcb: 'PCB / Chip',
  other: 'Other',
};

export interface CommunityBrand {
  id: string;
  slug: string;
  name: string;
}

export interface QcSummary {
  healthyCount: number;
  defectCount: number;
  totalEvaluated: number;
  defectRatePct: number;
  warningLevel: 'none' | 'info' | 'low' | 'watch' | 'high';
  label: string | null;
}

export interface CommunityAntenna {
  id: string;
  slug: string;
  brand_id: string;
  brand_name: string;
  model: string;
  category: AntennaCategory;
  target_bands: string[];
  domain?: string | null;
  application?: string | null;
  band_profiles?: string[];
  form_factor?: string | null;
  spec?: AntennaSpec | null;
  antenna_type: AntennaType;
  polarization: AntennaPolarization;
  connector: AntennaConnector;
  length_mm: number | null;
  nominal_freq_mhz: number | null;
  sample_count: number;
  grade_a_count: number;
  defect_count?: number;
  qc?: QcSummary;
  median_min_swr: number | null;
  median_min_swr_hz: number | null;
  median_bw15_mhz: number | null;
  median_bw20_mhz: number | null;
  updated_at: number;
}

export interface MedianCurveBin {
  f: number;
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

export interface CommunityMeasurementSummary {
  id: string;
  vna_model: string;
  vna_firmware: string | null;
  cal_quality: CalQuality;
  mount_env: MountEnv;
  adapter_type: AdapterType;
  quality_grade: QualityGrade;
  quality_notes: string[];
  contributor: string | null;
  notes: string | null;
  start_hz: number;
  stop_hz: number;
  point_count: number;
  min_swr: number;
  min_swr_hz: number;
  best_rl_db: number;
  bw15_mhz: number;
  bw20_mhz: number;
  created_at: number;
}

export interface CommunityCatalogResponse {
  turnstileSitekey: string;
  brands: CommunityBrand[];
  antennas: CommunityAntenna[];
}

export interface CommunityAntennaDetailResponse {
  antenna: CommunityAntenna;
  medianCurve: MedianCurveSummary | null;
  measurements: CommunityMeasurementSummary[];
}

export interface SubmitMeasurementPayload {
  turnstileToken: string;
  antennaId?: string;
  newAntenna?: {
    brandName: string;
    model: string;
    category: AntennaCategory;
    antennaType: AntennaType;
    polarization: AntennaPolarization;
    connector: AntennaConnector;
    lengthMm?: number | null;
    targetBands: string[];
    domain?: string;
    application?: string;
    bandProfiles?: string[];
    formFactor?: string;
  };
  spec?: AntennaSpec;
  taxonomySuggestion?: string;
  vnaModel: string;
  vnaFirmware?: string;
  calQuality: CalQuality;
  mountEnv: MountEnv;
  adapterType: AdapterType;
  contributor?: string;
  notes?: string;
  variantPolarization?: AntennaPolarization;
  variantConnector?: AntennaConnector;
  variantLengthMm?: number | null;
  userFlaggedDefect?: boolean;
  licenseAgreed: boolean;
  points: [number, number, number][];
}

export interface SubmitMeasurementResult {
  ok: boolean;
  measurementId: string;
  antennaId: string;
  antennaSlug?: string;
  manageToken?: string;
  status: 'approved' | 'pending' | 'defect' | 'rejected';
  isNewModel: boolean;
  qualityGrade: QualityGrade;
  qualityNotes: string[];
  specCheckStatus?: 'in_spec' | 'marginal' | 'out_of_spec' | 'unknown';
  specCheckNotes?: string[];
  userFlaggedDefect?: boolean;
  minSwr: number;
  minSwrHz: number;
  message: string;
}

export interface MeasurementStatusResponse {
  measurementId: string;
  antennaId: string;
  antennaSlug: string;
  status: 'approved' | 'pending' | 'defect' | 'rejected';
  antennaStatus: string;
  notes: string | null;
  contributor: string | null;
}

export interface UpdateMeasurementResult {
  ok: boolean;
  measurementId: string;
  antennaId: string;
  antennaSlug: string;
  status: 'approved' | 'pending' | 'defect' | 'rejected';
  notes: string | null;
  contributor: string | null;
  specQueued: boolean;
}

export async function fetchCommunityCatalog(params?: {
  onlyMeasured?: boolean;
}): Promise<CommunityCatalogResponse> {
  const qs = params?.onlyMeasured ? '?only_measured=1' : '';
  const res = await fetch(`${COMMUNITY_API_BASE}/v1/catalog${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Catalog request failed (HTTP ${res.status})`);
  return data as CommunityCatalogResponse;
}

export async function fetchCommunityAntennaDetail(
  idOrSlug: string
): Promise<CommunityAntennaDetailResponse> {
  const res = await fetch(`${COMMUNITY_API_BASE}/v1/antennas/${encodeURIComponent(idOrSlug)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Antenna lookup failed (HTTP ${res.status})`);
  return data as CommunityAntennaDetailResponse;
}

export async function submitCommunityMeasurement(
  payload: SubmitMeasurementPayload
): Promise<SubmitMeasurementResult> {
  const res = await fetch(`${COMMUNITY_API_BASE}/v1/measurements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Submission failed (HTTP ${res.status})`);
  return data as SubmitMeasurementResult;
}

export async function fetchCommunityMeasurementStatus(
  measurementId: string
): Promise<MeasurementStatusResponse> {
  const res = await fetch(
    `${COMMUNITY_API_BASE}/v1/measurements/${encodeURIComponent(measurementId)}/status`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Status check failed (HTTP ${res.status})`);
  return data as MeasurementStatusResponse;
}

export async function updateCommunityMeasurement(
  measurementId: string,
  manageToken: string,
  patch: { notes?: string; contributor?: string; spec?: AntennaSpec }
): Promise<UpdateMeasurementResult> {
  const res = await fetch(
    `${COMMUNITY_API_BASE}/v1/measurements/${encodeURIComponent(measurementId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Manage-Token': manageToken,
      },
      body: JSON.stringify(patch),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Update failed (HTTP ${res.status})`);
  return data as UpdateMeasurementResult;
}

export async function deleteCommunityMeasurement(
  measurementId: string,
  manageToken: string
): Promise<{ ok: boolean; deleted: string }> {
  const res = await fetch(
    `${COMMUNITY_API_BASE}/v1/measurements/${encodeURIComponent(measurementId)}`,
    {
      method: 'DELETE',
      headers: {
        'X-Manage-Token': manageToken,
      },
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Delete failed (HTTP ${res.status})`);
  return data as { ok: boolean; deleted: string };
}

export function medianCurveToSweepPoints(curve: MedianCurveSummary): SweepPoint[] {
  return curve.bins.map((b) => ({
    freq: b.f,
    s11: { re: b.reMed, im: b.imMed },
    s21: { re: 0, im: 0 },
  }));
}
