/**
 * Remote Streamable HTTP MCP Server for WebVNA Community Antenna Database
 * Endpoint: https://api.webvna.app/mcp (JSON-RPC 2.0, MCP 2025-03-26)
 */

import {
  computeQcSummary,
  evaluateSpecCompliance,
  validateAndGradeSweep,
  type AdapterType,
  type CalQuality,
  type MountEnv,
  type SpecCheckInputSpec,
} from './rf';

interface McpEnv {
  DB: D1Database;
  MCP_WRITE_TOKEN?: string;
}

const VALID_CATEGORIES = new Set([
  'fpv_video',
  'fpv_control',
  'ham',
  'cb_pmr',
  'lora_iot',
  'wifi_cell',
  'aviation_sat',
  'other',
]);
const VALID_TYPES = new Set(['omni', 'patch', 'dipole', 'whip', 'yagi', 'helical', 'pcb', 'other']);
const VALID_POLARIZATIONS = new Set(['RHCP', 'LHCP', 'linear', 'other']);
const VALID_CONNECTORS = new Set([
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
  'other',
]);
const VALID_DOMAINS = new Set(['rc', 'ham', 'free', 'iot', 'wifi', 'rf']);
const VALID_CAL = new Set<CalQuality>(['sol_connector', 'sol_vna', 'uncalibrated']);
const VALID_MOUNT = new Set<MountEnv>(['free_space', 'mounted', 'handheld']);
const VALID_ADAPTER = new Set<AdapterType>(['direct', 'pigtail', 'adapter']);

function slugifyMcp(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\+/g, '-plus-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function sha256HexMcp(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateManageTokenMcp(): string {
  const buf = new Uint8Array(24);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isWriteAuthorized(request: Request, env: McpEnv): boolean {
  const secret = (env.MCP_WRITE_TOKEN || '').trim();
  if (!secret || secret.length < 16) return false;
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7).trim();
  if (provided.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) {
    diff |= secret.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface MedianCurveBin {
  f: number;
  swrMed: number;
  rlMed: number;
  reMed: number;
  imMed: number;
  n: number;
}

interface MedianCurveJson {
  sampleCount: number;
  gradeACount: number;
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrHz: number;
  bw15Mhz: number;
  bw20Mhz: number;
  bins: MedianCurveBin[];
  variants?: Array<{
    label?: string;
    sampleCount?: number;
    minSwr?: number;
    minSwrHz?: number;
    bw15Mhz?: number;
  }>;
}

interface AntennaSpecLite {
  radiationType?: 'omni' | 'directional';
  gain?: {
    value?: number | null;
    unit?: string;
    atFreqMhz?: number | null;
    curve?: { freqMhz: number; gain: number }[] | null;
  };
  bandwidth?: {
    minMhz?: number | null;
    maxMhz?: number | null;
    specMaxSwr?: number | null;
  };
  circularity?: {
    axialRatioDb?: number | null;
    axialRatioRaw?: string | null;
    xpolRejectionDb?: number | null;
  };
  pattern?: {
    beamwidthH_deg?: number | null;
    beamwidthV_deg?: number | null;
  };
  efficiency?: {
    pct?: number | null;
    basis?: string;
  };
  provenance?: {
    sourceTier?: string;
    sources?: string[];
    notes?: string;
  };
}

const MCP_PROTOCOL_VERSION = '2025-03-26';

const MCP_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Authorization',
  'X-Content-Type-Options': 'nosniff',
};

const BAND_PRESETS: Record<string, { label: string; startMhz: number; stopMhz: number; domain: string }> = {
  fpv_58: { label: 'FPV 5.8G Raceband (R1-R8)', startMhz: 5658, stopMhz: 5917, domain: 'rc' },
  fpv_54_low: { label: 'FPV 5.4G Lowband', startMhz: 5350, stopMhz: 5635, domain: 'rc' },
  elrs_24: { label: 'RC / ELRS 2.4 GHz', startMhz: 2400, stopMhz: 2483.5, domain: 'rc' },
  elrs_868: { label: 'RC / ELRS 868 MHz (EU)', startMhz: 863, stopMhz: 870, domain: 'rc' },
  ham_2m: { label: 'HAM 2m VHF (EU)', startMhz: 144, stopMhz: 146, domain: 'ham' },
  ham_70cm: { label: 'HAM 70cm UHF (EU)', startMhz: 430, stopMhz: 440, domain: 'ham' },
  pmr446: { label: 'PMR446 (EU)', startMhz: 446, stopMhz: 446.2, domain: 'free' },
  cb_27: { label: 'CB 27 MHz', startMhz: 26.965, stopMhz: 27.405, domain: 'free' },
  lora_868: { label: 'LoRa / Meshtastic 868 MHz (EU)', startMhz: 863, stopMhz: 870, domain: 'iot' },
  lora_915: { label: 'LoRa / Meshtastic 915 MHz (US)', startMhz: 902, stopMhz: 928, domain: 'iot' },
  adsb_1090: { label: 'ADS-B 1090 MHz', startMhz: 1085, stopMhz: 1095, domain: 'rf' },
};

const TAXONOMY_RESOURCE = {
  version: 1,
  domains: ['rc', 'ham', 'free', 'iot', 'wifi', 'rf'],
  applications: {
    rc: ['fpv_video', 'rc_control'],
    ham: ['ham_ht', 'ham_portable', 'ham_mobile', 'ham_base', 'ham_sat'],
    free: ['free_ht', 'free_mobile_base'],
    iot: ['iot_node', 'iot_gateway'],
    wifi: ['wifi_client', 'wifi_ap_ptp'],
    rf: ['rf_rx', 'rf_txrx'],
  },
  connectorsByApplication: {
    fpv_video: ['SMA', 'RP-SMA', 'uFL', 'MMCX'],
    rc_control: ['uFL', 'SMA', 'RP-SMA', 'MMCX'],
    ham_ht: ['SMA-M', 'SMA-F', 'BNC', 'SMA'],
    ham_base: ['N-Type', 'PL-259', 'BNC'],
    iot_node: ['SMA', 'RP-SMA', 'uFL'],
  },
  bandPresets: BAND_PRESETS,
};

const TOOLS = [
  {
    name: 'search_antennas',
    description:
      'Search and filter the WebVNA Community Antenna Database by model/brand query, domain (rc, ham, free, iot, wifi, rf), polarization, connector, or measured-only status.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free-text search across brand, model, bands, type' },
        domain: { type: 'string', enum: ['rc', 'ham', 'free', 'iot', 'wifi', 'rf'] },
        application: { type: 'string', description: 'e.g. fpv_video, rc_control, ham_ht, iot_node' },
        polarization: { type: 'string', enum: ['RHCP', 'LHCP', 'linear', 'other'] },
        connector: { type: 'string', description: 'e.g. SMA, SMA-M, SMA-F, RP-SMA, uFL, BNC' },
        only_measured: { type: 'boolean', description: 'Only return antennas with real VNA sweeps' },
        limit: { type: 'number', description: 'Max results (default 25, max 100)' },
      },
    },
  },
  {
    name: 'get_antenna_detail',
    description:
      'Retrieve full details for a community antenna by slug or ID, including 4-axis taxonomy, RF specs (gain, axial ratio, beamwidth), median VNA curve summary, and recent community sweeps.',
    inputSchema: {
      type: 'object',
      required: ['slug_or_id'],
      properties: {
        slug_or_id: { type: 'string', description: 'Antenna slug or ID from search_antennas' },
      },
    },
  },
  {
    name: 'compare_antennas',
    description:
      'Compare 2 to 8 community antennas across a target frequency range (MHz), computing avg/max SWR, mismatch loss (dB), and realized gain (spec gain - mismatch loss).',
    inputSchema: {
      type: 'object',
      required: ['slugs'],
      properties: {
        slugs: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 8,
          description: 'List of antenna slugs or IDs to compare',
        },
        start_mhz: { type: 'number', description: 'Band start in MHz (default 5658)' },
        stop_mhz: { type: 'number', description: 'Band stop in MHz (default 5917)' },
      },
    },
  },
  {
    name: 'recommend_setup',
    description:
      'Recommend top community antennas for a standard RF band (e.g. fpv_58, ham_2m, ham_70cm, lora_868, elrs_24) and optional polarization, separating VTX (drone omni) vs VRX (directional + omni) for FPV.',
    inputSchema: {
      type: 'object',
      required: ['band'],
      properties: {
        band: {
          type: 'string',
          enum: Object.keys(BAND_PRESETS),
          description: 'Target band preset ID',
        },
        polarization: { type: 'string', enum: ['RHCP', 'LHCP', 'linear'] },
        only_measured: { type: 'boolean', description: 'Restrict to antennas with VNA sweeps (default false)' },
      },
    },
  },
  {
    name: 'get_spec_research_prompt',
    description:
      'Generate the official WebVNA anti-hallucination AI research prompt & normalized AntennaSpec JSON schema (including spec bandwidth/VSWR thresholds for automatic QC defect detection and optional compliance check against user VNA numbers).',
    inputSchema: {
      type: 'object',
      required: ['model'],
      properties: {
        model: { type: 'string', description: 'Brand & model name (e.g. "VAS Crosshair Xtreme 5.8GHz")' },
        polarization: { type: 'string' },
        connector: { type: 'string' },
        length_mm: { type: 'number' },
        measured_min_swr: { type: 'number', description: 'Optional user VNA minimum SWR to cross-check for factory defects' },
        measured_min_swr_mhz: { type: 'number', description: 'Optional user VNA resonance dip frequency in MHz' },
      },
    },
  },
];

const WRITE_TOOLS = [
  {
    name: 'add_catalog_model',
    description:
      '[Curator Write — requires Authorization: Bearer <MCP_WRITE_TOKEN>] Add a canonical antenna model (creating the brand if missing) with 4-axis taxonomy and optional verified RF spec to the curated Community Antenna Database.',
    inputSchema: {
      type: 'object',
      required: ['brand_name', 'model', 'category', 'antenna_type', 'polarization', 'connector'],
      properties: {
        brand_name: { type: 'string', description: 'Brand name (e.g. "VAS", "Flywoo", "Actuna", "Open-Source / DIY")' },
        model: { type: 'string', description: 'Canonical model name (e.g. "Triple Feed Patch", "ION V2 5.8")' },
        category: { type: 'string', enum: ['fpv_video', 'fpv_control', 'ham', 'cb_pmr', 'lora_iot', 'wifi_cell', 'aviation_sat', 'other'] },
        antenna_type: { type: 'string', enum: ['omni', 'patch', 'dipole', 'whip', 'yagi', 'helical', 'pcb', 'other'] },
        polarization: { type: 'string', enum: ['RHCP', 'LHCP', 'linear', 'other'] },
        connector: { type: 'string', enum: ['SMA', 'SMA-M', 'SMA-F', 'RP-SMA', 'uFL', 'MMCX', 'BNC', 'N-Type', 'PL-259', 'TNC', 'other'] },
        length_mm: { type: 'number', description: 'Optional nominal length in mm' },
        nominal_freq_mhz: { type: 'number', description: 'Nominal center frequency in MHz (e.g. 5800)' },
        target_bands: { type: 'array', items: { type: 'string' } },
        domain: { type: 'string', enum: ['rc', 'ham', 'free', 'iot', 'wifi', 'rf'] },
        application: { type: 'string' },
        band_profiles: { type: 'array', items: { type: 'string' } },
        form_factor: { type: 'string' },
        spec: { type: 'object', description: 'Optional AntennaSpec schemaVersion 1 JSON object' },
      },
    },
  },
  {
    name: 'update_catalog_model_spec',
    description:
      '[Curator Write — requires Authorization: Bearer <MCP_WRITE_TOKEN>] Update or enrich verified RF spec_json and optional 4-axis taxonomy fields on an existing approved catalog model.',
    inputSchema: {
      type: 'object',
      required: ['slug_or_id', 'spec'],
      properties: {
        slug_or_id: { type: 'string', description: 'Existing antenna slug or ID' },
        spec: { type: 'object', description: 'AntennaSpec schemaVersion 1 JSON object' },
        domain: { type: 'string', enum: ['rc', 'ham', 'free', 'iot', 'wifi', 'rf'] },
        application: { type: 'string' },
        band_profiles: { type: 'array', items: { type: 'string' } },
        form_factor: { type: 'string' },
      },
    },
  },
  {
    name: 'submit_measurement',
    description:
      '[Curator Write — requires Authorization: Bearer <MCP_WRITE_TOKEN>] Submit a real VNA S11 sweep ([freqHz, re, im][]) to an approved catalog model with subvariant metadata (length, connector, polarization). Runs full RF sanity checks, SHA-256 deduplication, A/B/C grading, and recomputes median + subvariant curves.',
    inputSchema: {
      type: 'object',
      required: ['antenna_slug_or_id', 'points'],
      properties: {
        antenna_slug_or_id: { type: 'string', description: 'Canonical antenna slug or ID' },
        points: {
          type: 'array',
          description: '51 to 1001 sweep points as [freqHz, s11Re, s11Im]',
          items: { type: 'array', items: { type: 'number' } },
        },
        vna_model: { type: 'string', description: 'e.g. "LiteVNA-64"' },
        vna_firmware: { type: 'string' },
        cal_quality: { type: 'string', enum: ['sol_connector', 'sol_vna', 'uncalibrated'] },
        mount_env: { type: 'string', enum: ['free_space', 'mounted', 'handheld'] },
        adapter_type: { type: 'string', enum: ['direct', 'pigtail', 'adapter'] },
        contributor: { type: 'string' },
        notes: { type: 'string' },
        variant_polarization: { type: 'string', enum: ['RHCP', 'LHCP', 'linear', 'other'] },
        variant_connector: { type: 'string', enum: ['SMA', 'SMA-M', 'SMA-F', 'RP-SMA', 'uFL', 'MMCX', 'BNC', 'N-Type', 'PL-259', 'TNC', 'other'] },
        variant_length_mm: { type: 'number', description: 'Subvariant physical length in mm (e.g. 60, 100, 150)' },
      },
    },
  },
  {
    name: 'moderate_measurement',
    description:
      '[Curator Write — requires Authorization: Bearer <MCP_WRITE_TOKEN>] Moderate a measurement: approve (healthy), defect (valid sweep of out-of-spec/defective unit counted in QC defect rate), reject (bad setup hidden in admin only), or delete permanently. Optionally updates variant_length_mm and recomputes antenna median & QC stats.',
    inputSchema: {
      type: 'object',
      required: ['measurement_id', 'action'],
      properties: {
        measurement_id: { type: 'string', description: 'Measurement ID (e.g. m_...)' },
        action: { type: 'string', enum: ['approve', 'defect', 'reject', 'delete'] },
        moderation_note: { type: 'string', description: 'Optional QC / moderation note' },
        variant_length_mm: { type: 'number', description: 'Optional physical length in mm to set on the measurement' },
      },
    },
  },
];

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function swrToMismatchLossDb(swr: number): number {
  if (!Number.isFinite(swr) || swr <= 1) return 0;
  const gamma = Math.min(0.9999, (swr - 1) / (swr + 1));
  return -10 * Math.log10(Math.max(1e-6, 1 - gamma * gamma));
}

function evalMedianCurveInRange(
  curve: MedianCurveJson | null,
  spec: AntennaSpecLite | null,
  startMhz: number,
  stopMhz: number
) {
  if (!curve || !Array.isArray(curve.bins) || !curve.bins.length) {
    return {
      inRange: false,
      avgSwr: null,
      maxSwr: null,
      minSwr: null,
      avgMismatchLossDb: null,
      realizedGainAvgDb: null,
    };
  }
  const f0 = startMhz * 1e6;
  const f1 = stopMhz * 1e6;
  const bins = curve.bins.filter((b) => b.f >= f0 && b.f <= f1);
  if (!bins.length) {
    return {
      inRange: false,
      avgSwr: null,
      maxSwr: null,
      minSwr: null,
      avgMismatchLossDb: null,
      realizedGainAvgDb: null,
    };
  }

  let sumSwr = 0;
  let maxSwr = 0;
  let minSwr = Infinity;
  let sumMl = 0;
  for (const b of bins) {
    sumSwr += b.swrMed;
    if (b.swrMed > maxSwr) maxSwr = b.swrMed;
    if (b.swrMed < minSwr) minSwr = b.swrMed;
    sumMl += swrToMismatchLossDb(b.swrMed);
  }
  const avgSwr = sumSwr / bins.length;
  const avgMl = sumMl / bins.length;
  const nomGain = spec?.gain?.value ?? null;
  const realized = nomGain != null ? Number((nomGain - avgMl).toFixed(2)) : null;

  return {
    inRange: true,
    avgSwr: Number(avgSwr.toFixed(2)),
    maxSwr: Number(maxSwr.toFixed(2)),
    minSwr: Number(minSwr.toFixed(2)),
    avgMismatchLossDb: Number(avgMl.toFixed(2)),
    realizedGainAvgDb: realized,
  };
}

function rpcOk(id: string | number | null | undefined, result: unknown): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: id ?? null, result }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...MCP_CORS_HEADERS },
  });
}

function rpcErr(id: string | number | null | undefined, code: number, message: string): Response {
  return new Response(
    JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...MCP_CORS_HEADERS },
    }
  );
}

function toolResult(data: unknown, isError = false) {
  return {
    isError,
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  env: McpEnv,
  writeAuthorized: boolean,
  onRecomputeStats?: (antennaId: string) => Promise<void>
): Promise<ReturnType<typeof toolResult>> {
  if (name === 'search_antennas') {
    const query = String(args.query ?? '').trim().toLowerCase();
    const domain = String(args.domain ?? '').trim().toLowerCase();
    const application = String(args.application ?? '').trim().toLowerCase();
    const polarization = String(args.polarization ?? '').trim();
    const connector = String(args.connector ?? '').trim();
    const onlyMeasured = args.only_measured === true;
    const limit = Math.max(1, Math.min(100, Number(args.limit) || 25));

    const res = await env.DB.prepare(
      `SELECT id, slug, brand_name, model, category, domain, application, band_profiles_json,
              form_factor, antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
              sample_count, grade_a_count, defect_count, median_min_swr, median_min_swr_hz,
              median_bw15_mhz, median_bw20_mhz, spec_json
       FROM antennas
       WHERE status = 'approved'
       ORDER BY sample_count DESC, defect_count DESC, brand_name ASC, model ASC`
    ).all<Record<string, unknown>>();

    let rows = res.results;
    if (domain) rows = rows.filter((r) => String(r.domain || '').toLowerCase() === domain);
    if (application) rows = rows.filter((r) => String(r.application || '').toLowerCase() === application);
    if (polarization) rows = rows.filter((r) => String(r.polarization || '').toLowerCase() === polarization.toLowerCase());
    if (connector) rows = rows.filter((r) => String(r.connector || '').toLowerCase() === connector.toLowerCase());
    if (onlyMeasured) rows = rows.filter((r) => Number(r.sample_count) > 0 || Number(r.defect_count || 0) > 0);
    if (query) {
      rows = rows.filter((r) =>
        `${r.brand_name} ${r.model} ${r.category} ${r.domain || ''} ${r.application || ''} ${r.band_profiles_json || ''} ${r.polarization} ${r.connector}`
          .toLowerCase()
          .includes(query)
      );
    }

    const items = rows.slice(0, limit).map((r) => {
      const spec = safeJsonParse<AntennaSpecLite | null>(r.spec_json, null);
      const qc = computeQcSummary(Number(r.sample_count || 0), Number(r.defect_count || 0));
      return {
        id: r.id,
        slug: r.slug,
        brand: r.brand_name,
        model: r.model,
        domain: r.domain || null,
        application: r.application || null,
        bandProfiles: safeJsonParse<string[]>(r.band_profiles_json, []),
        formFactor: r.form_factor || r.antenna_type,
        polarization: r.polarization,
        connector: r.connector,
        lengthMm: r.length_mm ?? null,
        sampleCount: r.sample_count,
        defectCount: Number(r.defect_count || 0),
        qc,
        medianMinSwr: r.median_min_swr ?? null,
        medianMinSwrMhz: r.median_min_swr_hz ? Number((Number(r.median_min_swr_hz) / 1e6).toFixed(2)) : null,
        specGain: spec?.gain?.value != null ? `${spec.gain.value} ${spec.gain.unit || 'dBic'}` : null,
        axialRatioDb: spec?.circularity?.axialRatioDb ?? null,
      };
    });

    return toolResult({ totalMatched: rows.length, returned: items.length, antennas: items });
  }

  if (name === 'get_antenna_detail') {
    const slugOrId = String(args.slug_or_id ?? '').trim();
    if (!slugOrId) return toolResult({ error: 'slug_or_id is required.' }, true);

    const row = await env.DB.prepare(
      `SELECT id, slug, brand_name, model, category, target_bands, domain, application,
              band_profiles_json, form_factor, antenna_type, polarization, connector, length_mm,
              nominal_freq_mhz, sample_count, grade_a_count, defect_count, median_min_swr, median_min_swr_hz,
              median_bw15_mhz, median_bw20_mhz, median_curve_json, spec_json, updated_at
       FROM antennas
       WHERE (id = ? OR slug = ?) AND status = 'approved'`
    )
      .bind(slugOrId, slugOrId)
      .first<Record<string, unknown>>();

    if (!row) return toolResult({ error: `Antenna "${slugOrId}" not found.` }, true);

    const curve = safeJsonParse<MedianCurveJson | null>(row.median_curve_json, null);
    const spec = safeJsonParse<AntennaSpecLite | null>(row.spec_json, null);
    const qc = computeQcSummary(Number(row.sample_count || 0), Number(row.defect_count || 0));

    // Downsample median curve to at most 24 evenly spaced checkpoints for compact LLM consumption
    let curveCheckpoints: { freqMhz: number; swrMed: number; rlDb: number }[] | null = null;
    if (curve && curve.bins.length) {
      const step = Math.max(1, Math.floor(curve.bins.length / 24));
      curveCheckpoints = [];
      for (let i = 0; i < curve.bins.length; i += step) {
        const b = curve.bins[i];
        curveCheckpoints.push({
          freqMhz: Number((b.f / 1e6).toFixed(2)),
          swrMed: Number(b.swrMed.toFixed(2)),
          rlDb: Number(b.rlMed.toFixed(1)),
        });
      }
    }

    return toolResult({
      id: row.id,
      slug: row.slug,
      brand: row.brand_name,
      model: row.model,
      taxonomy: {
        domain: row.domain || null,
        application: row.application || null,
        bandProfiles: safeJsonParse<string[]>(row.band_profiles_json, []),
        formFactor: row.form_factor || row.antenna_type,
      },
      targetBands: safeJsonParse<string[]>(row.target_bands, []),
      polarization: row.polarization,
      connector: row.connector,
      lengthMm: row.length_mm ?? null,
      spec,
      qc,
      communitySweeps: {
        sampleCount: row.sample_count,
        gradeACount: row.grade_a_count,
        defectCount: Number(row.defect_count || 0),
        medianMinSwr: row.median_min_swr ?? null,
        medianMinSwrMhz: row.median_min_swr_hz ? Number((Number(row.median_min_swr_hz) / 1e6).toFixed(2)) : null,
        bw15Mhz: row.median_bw15_mhz ?? null,
        bw20Mhz: row.median_bw20_mhz ?? null,
        variantCount: Array.isArray(curve?.variants) ? curve.variants.length : 0,
        variants: Array.isArray(curve?.variants)
          ? curve.variants.map((v) => ({
              label: v.label,
              sampleCount: v.sampleCount,
              minSwr: v.minSwr,
              minSwrMhz: v.minSwrHz ? Number((Number(v.minSwrHz) / 1e6).toFixed(2)) : null,
              bw15Mhz: v.bw15Mhz,
            }))
          : [],
        checkpoints: curveCheckpoints,
      },
    });
  }

  if (name === 'compare_antennas') {
    const slugs = Array.isArray(args.slugs)
      ? args.slugs.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [];
    if (!slugs.length) return toolResult({ error: 'Provide at least 1 antenna slug or ID.' }, true);

    const startMhz = Number(args.start_mhz) || 5658;
    const stopMhz = Number(args.stop_mhz) || 5917;

    const results = [];
    for (const key of slugs) {
      const row = await env.DB.prepare(
        `SELECT id, slug, brand_name, model, domain, application, form_factor, antenna_type,
                polarization, connector, length_mm, sample_count, defect_count, median_curve_json, spec_json
         FROM antennas
         WHERE (id = ? OR slug = ?) AND status = 'approved'`
      )
        .bind(key, key)
        .first<Record<string, unknown>>();
      if (!row) {
        results.push({ query: key, found: false });
        continue;
      }
      const curve = safeJsonParse<MedianCurveJson | null>(row.median_curve_json, null);
      const spec = safeJsonParse<AntennaSpecLite | null>(row.spec_json, null);
      const metrics = evalMedianCurveInRange(curve, spec, startMhz, stopMhz);
      const qc = computeQcSummary(Number(row.sample_count || 0), Number(row.defect_count || 0));
      results.push({
        found: true,
        slug: row.slug,
        label: `${row.brand_name} ${row.model} (${row.polarization} · ${row.connector})`,
        radiationType: spec?.radiationType ?? (row.antenna_type === 'patch' || row.antenna_type === 'yagi' ? 'directional' : 'omni'),
        sampleCount: row.sample_count,
        qc,
        nominalGain: spec?.gain?.value != null ? `${spec.gain.value} ${spec.gain.unit || 'dBic'}` : null,
        axialRatioDb: spec?.circularity?.axialRatioDb ?? null,
        bandMetrics: metrics,
      });
    }

    return toolResult({ rangeMhz: [startMhz, stopMhz], comparison: results });
  }

  if (name === 'recommend_setup') {
    const bandId = String(args.band ?? 'fpv_58');
    const bandDef = BAND_PRESETS[bandId];
    if (!bandDef) {
      return toolResult({ error: `Unknown band "${bandId}". Valid: ${Object.keys(BAND_PRESETS).join(', ')}` }, true);
    }
    const pol = args.polarization ? String(args.polarization).trim() : '';
    const onlyMeasured = args.only_measured === true;

    const res = await env.DB.prepare(
      `SELECT id, slug, brand_name, model, domain, application, form_factor, antenna_type,
              polarization, connector, length_mm, sample_count, defect_count, median_curve_json, spec_json
       FROM antennas
       WHERE status = 'approved' AND domain = ?
       ORDER BY sample_count DESC, brand_name ASC`
    )
      .bind(bandDef.domain)
      .all<Record<string, unknown>>();

    const evaluated = res.results
      .filter((r) => !pol || String(r.polarization || '').toLowerCase() === pol.toLowerCase())
      .filter((r) => !onlyMeasured || Number(r.sample_count) > 0)
      .map((r) => {
        const curve = safeJsonParse<MedianCurveJson | null>(r.median_curve_json, null);
        const spec = safeJsonParse<AntennaSpecLite | null>(r.spec_json, null);
        const m = evalMedianCurveInRange(curve, spec, bandDef.startMhz, bandDef.stopMhz);
        const qc = computeQcSummary(Number(r.sample_count || 0), Number(r.defect_count || 0));
        const radType =
          spec?.radiationType ??
          (r.antenna_type === 'patch' || r.antenna_type === 'yagi' || r.antenna_type === 'helical'
            ? 'directional'
            : 'omni');
        return {
          slug: r.slug,
          label: `${r.brand_name} ${r.model}`,
          polarization: r.polarization,
          connector: r.connector,
          radiationType: radType,
          sampleCount: Number(r.sample_count),
          qc,
          nominalGain: spec?.gain?.value ?? null,
          gainUnit: spec?.gain?.unit ?? 'dBic',
          axialRatioDb: spec?.circularity?.axialRatioDb ?? null,
          measuredInBand: m.inRange,
          avgSwr: m.avgSwr,
          maxSwr: m.maxSwr,
          realizedGainAvgDb: m.realizedGainAvgDb,
        };
      })
      .filter((x) => x.measuredInBand || x.nominalGain != null);

    // Sort: measured with best realized gain / lowest SWR first, then spec'd models
    evaluated.sort((a, b) => {
      if (a.measuredInBand !== b.measuredInBand) return a.measuredInBand ? -1 : 1;
      if (a.realizedGainAvgDb != null && b.realizedGainAvgDb != null) {
        return b.realizedGainAvgDb - a.realizedGainAvgDb;
      }
      if (a.avgSwr != null && b.avgSwr != null) return a.avgSwr - b.avgSwr;
      return (b.nominalGain ?? -99) - (a.nominalGain ?? -99);
    });

    if (bandId === 'fpv_58' || bandId === 'fpv_54_low') {
      return toolResult({
        band: bandDef,
        polarization: pol || 'ALL',
        vtxOmniPicks: evaluated.filter((e) => e.radiationType === 'omni').slice(0, 8),
        vrxDirectionalPicks: evaluated.filter((e) => e.radiationType === 'directional').slice(0, 6),
      });
    }

    return toolResult({
      band: bandDef,
      polarization: pol || 'ALL',
      recommendations: evaluated.slice(0, 12),
    });
  }

  if (name === 'get_spec_research_prompt') {
    const model = String(args.model ?? '').trim();
    const pol = String(args.polarization ?? 'unspecified');
    const conn = String(args.connector ?? 'unspecified');
    const len = args.length_mm ? `${args.length_mm} mm` : 'unspecified';
    const measSwr =
      args.measured_min_swr != null && Number.isFinite(Number(args.measured_min_swr))
        ? Number(args.measured_min_swr)
        : null;
    const measMhz =
      args.measured_min_swr_mhz != null && Number.isFinite(Number(args.measured_min_swr_mhz))
        ? Number(args.measured_min_swr_mhz)
        : null;

    const measBlock =
      measSwr != null
        ? `\nUser's measured VNA unit to cross-check:\n- Measured min SWR: ${measSwr.toFixed(2)}${measMhz != null ? ` @ ${measMhz.toFixed(1)} MHz` : ''}\n- After the JSON block, also include a concise 2-line "Spec Compliance Verdict" stating whether this unit is In Spec, Marginal, or Likely a Factory Defect / Out-of-Spec unit compared to the manufacturer's published bandwidth & VSWR spec.`
        : '';

    const prompt = `Research official RF specifications, independent anechoic chamber measurements, and known QC/batch variance for:
- Model: ${model}
- Polarization: ${pol} | Connector: ${conn} | Length: ${len}${measBlock}

Rules:
1. Return a valid JSON object matching WebVNA AntennaSpec schemaVersion 1.
2. NEVER guess or fabricate numbers; return null when unknown.
3. ALWAYS extract bandwidth.minMhz, bandwidth.maxMhz, and bandwidth.specMaxSwr (e.g. 1.5 or 2.0) whenever published — WebVNA uses these thresholds to automatically detect factory-defective / out-of-spec units before publishing.
4. Convert Axial Ratio to normalized dB (0 dB = ideal): VAS 0.9x -> 20*log10(1/r); linear >=1 -> 20*log10(r). Preserve raw text in circularity.axialRatioRaw.
5. Note any documented batch variance, stalk-length tuning shifts, or common factory QC defects in provenance.notes (and optional provenance.qcNotes).
6. Only populate gain.curve or pattern.polarH/polarV if a published chart or attached screenshot exists.`;
    return toolResult({ model, prompt });
  }

  if (
    name === 'add_catalog_model' ||
    name === 'update_catalog_model_spec' ||
    name === 'submit_measurement' ||
    name === 'moderate_measurement'
  ) {
    if (!writeAuthorized) {
      return toolResult(
        {
          error:
            'Unauthorized: MCP write tools require a valid Authorization: Bearer <MCP_WRITE_TOKEN> header.',
        },
        true
      );
    }
  }

  if (name === 'add_catalog_model') {
    const brandName = String(args.brand_name ?? '').trim().slice(0, 48);
    const model = String(args.model ?? '').trim().slice(0, 64);
    const category = String(args.category ?? 'fpv_video').trim();
    const antennaType = String(args.antenna_type ?? 'omni').trim();
    const polarization = String(args.polarization ?? 'RHCP').trim();
    const connector = String(args.connector ?? 'SMA').trim();
    const lengthMm =
      args.length_mm != null && Number.isFinite(Number(args.length_mm)) && Number(args.length_mm) > 0
        ? Math.round(Number(args.length_mm))
        : null;
    const nominalFreqMhz =
      args.nominal_freq_mhz != null && Number.isFinite(Number(args.nominal_freq_mhz))
        ? Number(args.nominal_freq_mhz)
        : 5800;
    const targetBands = Array.isArray(args.target_bands)
      ? args.target_bands.map((b) => String(b).trim()).filter(Boolean).slice(0, 8)
      : ['FPV 5.8G'];
    const domain = VALID_DOMAINS.has(String(args.domain || '')) ? String(args.domain) : null;
    const application = args.application ? String(args.application).trim().slice(0, 32) : null;
    const bandProfiles = Array.isArray(args.band_profiles)
      ? args.band_profiles.map((b) => String(b).trim()).filter(Boolean).slice(0, 8)
      : [];
    const formFactor = args.form_factor ? String(args.form_factor).trim().slice(0, 32) : null;
    const specJson =
      args.spec && typeof args.spec === 'object' ? JSON.stringify(args.spec).slice(0, 8192) : null;

    if (brandName.length < 2 || model.length < 2) {
      return toolResult({ error: 'brand_name and model must each be at least 2 characters.' }, true);
    }
    if (
      !VALID_CATEGORIES.has(category) ||
      !VALID_TYPES.has(antennaType) ||
      !VALID_POLARIZATIONS.has(polarization) ||
      !VALID_CONNECTORS.has(connector)
    ) {
      return toolResult({ error: 'Invalid category, antenna_type, polarization, or connector.' }, true);
    }

    const now = Date.now();
    const brandSlug = slugifyMcp(brandName) || 'custom';
    let brandRow = await env.DB.prepare('SELECT id, name FROM brands WHERE slug = ? OR lower(name) = lower(?)')
      .bind(brandSlug, brandName)
      .first<{ id: string; name: string }>();
    if (!brandRow) {
      const newBrandId = `b_${brandSlug.replace(/-/g, '_').slice(0, 24)}`;
      await env.DB.prepare('INSERT INTO brands (id, slug, name, created_at) VALUES (?, ?, ?, ?)')
        .bind(newBrandId, brandSlug, brandName, now)
        .run();
      brandRow = { id: newBrandId, name: brandName };
    }

    // Check idempotency: existing approved model with same brand + model + polarization + connector
    const existing = await env.DB.prepare(
      `SELECT id, slug, brand_name, model FROM antennas
       WHERE status = 'approved' AND brand_id = ? AND lower(model) = lower(?)
         AND lower(polarization) = lower(?) AND lower(connector) = lower(?)`
    )
      .bind(brandRow.id, model, polarization, connector)
      .first<{ id: string; slug: string; brand_name: string; model: string }>();

    if (existing) {
      if (specJson) {
        await env.DB.prepare('UPDATE antennas SET spec_json = COALESCE(spec_json, ?), updated_at = ? WHERE id = ?')
          .bind(specJson, now, existing.id)
          .run();
      }
      return toolResult({
        created: false,
        alreadyExists: true,
        id: existing.id,
        slug: existing.slug,
        brand: existing.brand_name,
        model: existing.model,
      });
    }

    const baseSlug = slugifyMcp(`${brandRow.name}-${model}-${polarization}-${connector}`);
    const slugTaken = await env.DB.prepare('SELECT id FROM antennas WHERE slug = ?').bind(baseSlug).first();
    const antennaId = `a_${crypto.randomUUID().slice(0, 12)}`;
    const slug = slugTaken ? `${baseSlug}-${antennaId.slice(-5)}` : baseSlug;

    await env.DB.prepare(
      `INSERT INTO antennas (
        id, slug, brand_id, brand_name, model, category, target_bands,
        domain, application, band_profiles_json, form_factor, spec_json,
        antenna_type, polarization, connector, length_mm, nominal_freq_mhz, status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`
    )
      .bind(
        antennaId,
        slug,
        brandRow.id,
        brandRow.name,
        model,
        category,
        JSON.stringify(targetBands),
        domain,
        application,
        bandProfiles.length ? JSON.stringify(bandProfiles) : null,
        formFactor,
        specJson,
        antennaType,
        polarization,
        connector,
        lengthMm,
        nominalFreqMhz,
        now,
        now
      )
      .run();

    return toolResult({
      created: true,
      id: antennaId,
      slug,
      brand: brandRow.name,
      model,
      polarization,
      connector,
      lengthMm,
    });
  }

  if (name === 'update_catalog_model_spec') {
    const slugOrId = String(args.slug_or_id ?? '').trim();
    if (!slugOrId || !args.spec || typeof args.spec !== 'object') {
      return toolResult({ error: 'slug_or_id and spec object are required.' }, true);
    }
    const existing = await env.DB.prepare(
      `SELECT id, slug, brand_name, model FROM antennas WHERE (id = ? OR slug = ?) AND status = 'approved'`
    )
      .bind(slugOrId, slugOrId)
      .first<{ id: string; slug: string; brand_name: string; model: string }>();
    if (!existing) {
      return toolResult({ error: `Approved antenna "${slugOrId}" not found.` }, true);
    }

    const now = Date.now();
    const specJson = JSON.stringify(args.spec).slice(0, 8192);
    const domain = VALID_DOMAINS.has(String(args.domain || '')) ? String(args.domain) : null;
    const application = args.application ? String(args.application).trim().slice(0, 32) : null;
    const formFactor = args.form_factor ? String(args.form_factor).trim().slice(0, 32) : null;
    const bandProfilesJson = Array.isArray(args.band_profiles)
      ? JSON.stringify(args.band_profiles.map((b) => String(b).trim()).filter(Boolean).slice(0, 8))
      : null;

    await env.DB.prepare(
      `UPDATE antennas
       SET spec_json = ?,
           domain = COALESCE(?, domain),
           application = COALESCE(?, application),
           band_profiles_json = COALESCE(?, band_profiles_json),
           form_factor = COALESCE(?, form_factor),
           updated_at = ?
       WHERE id = ?`
    )
      .bind(specJson, domain, application, bandProfilesJson, formFactor, now, existing.id)
      .run();

    return toolResult({
      updated: true,
      id: existing.id,
      slug: existing.slug,
      brand: existing.brand_name,
      model: existing.model,
    });
  }

  if (name === 'submit_measurement') {
    const slugOrId = String(args.antenna_slug_or_id ?? '').trim();
    if (!slugOrId) return toolResult({ error: 'antenna_slug_or_id is required.' }, true);

    const ant = await env.DB.prepare(
      `SELECT id, slug, status, merged_into_id, polarization, connector, length_mm, spec_json, nominal_freq_mhz
       FROM antennas WHERE id = ? OR slug = ?`
    )
      .bind(slugOrId, slugOrId)
      .first<{
        id: string;
        slug: string;
        status: string;
        merged_into_id: string | null;
        polarization: string;
        connector: string;
        length_mm: number | null;
        spec_json: string | null;
        nominal_freq_mhz: number | null;
      }>();
    if (!ant || ant.status !== 'approved') {
      return toolResult({ error: `Approved antenna "${slugOrId}" not found.` }, true);
    }

    const calQuality = (VALID_CAL.has(args.cal_quality as CalQuality)
      ? args.cal_quality
      : 'sol_connector') as CalQuality;
    const mountEnv = (VALID_MOUNT.has(args.mount_env as MountEnv)
      ? args.mount_env
      : 'free_space') as MountEnv;
    const adapterType = (VALID_ADAPTER.has(args.adapter_type as AdapterType)
      ? args.adapter_type
      : 'direct') as AdapterType;

    const validatedRes = validateAndGradeSweep(args.points, calQuality, mountEnv, adapterType);
    if (!validatedRes.ok) {
      return toolResult({ error: validatedRes.error }, true);
    }
    const validated = validatedRes.data;
    const compactJson = JSON.stringify(validated.points);
    const sweepSha = await sha256HexMcp(compactJson);

    // Prevent exact duplicate sweeps
    const dup = await env.DB.prepare('SELECT id FROM measurements WHERE sweep_sha256 = ?')
      .bind(sweepSha)
      .first<{ id: string }>();
    if (dup) {
      return toolResult({
        ok: true,
        duplicate: true,
        measurementId: dup.id,
        antennaId: ant.id,
        antennaSlug: ant.slug,
        message: 'Exact sweep already exists in database (deduplicated via SHA-256).',
      });
    }

    const vnaModel = String(args.vna_model ?? 'LiteVNA-64').trim().slice(0, 48);
    const vnaFirmware = args.vna_firmware ? String(args.vna_firmware).trim().slice(0, 48) : null;
    const contributor = args.contributor ? String(args.contributor).trim().slice(0, 32) : null;
    const notes = args.notes ? String(args.notes).trim().slice(0, 240) : null;

    const rawVarPol = String(args.variant_polarization ?? '').trim();
    const variantPol = VALID_POLARIZATIONS.has(rawVarPol) ? rawVarPol : ant.polarization;
    const rawVarConn = String(args.variant_connector ?? '').trim();
    const variantConn = VALID_CONNECTORS.has(rawVarConn) ? rawVarConn : ant.connector;
    const variantLen =
      args.variant_length_mm != null &&
      Number.isFinite(Number(args.variant_length_mm)) &&
      Number(args.variant_length_mm) > 0
        ? Math.round(Number(args.variant_length_mm))
        : ant.length_mm ?? null;

    const now = Date.now();
    const measurementId = `m_${crypto.randomUUID().slice(0, 16)}`;
    const manageToken = generateManageTokenMcp();
    const manageTokenHash = await sha256HexMcp(manageToken);
    const submitterHash = await sha256HexMcp('mcp-curator');
    const specObj = safeJsonParse<SpecCheckInputSpec | null>(ant.spec_json, null);
    const specCheck = evaluateSpecCompliance(validated, specObj, null, ant.nominal_freq_mhz);

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO measurements (
          id, antenna_id, status, vna_model, vna_firmware,
          cal_quality, mount_env, adapter_type, quality_grade, quality_notes,
          contributor, notes, variant_polarization, variant_connector, variant_length_mm,
          spec_check_status, spec_check_notes,
          start_hz, stop_hz, point_count,
          min_swr, min_swr_hz, best_rl_db, bw15_mhz, bw20_mhz,
          sweep_sha256, submitter_hash, manage_token_hash, created_at
        ) VALUES (?, ?, 'approved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        measurementId,
        ant.id,
        vnaModel,
        vnaFirmware,
        calQuality,
        mountEnv,
        adapterType,
        validated.qualityGrade,
        JSON.stringify(validated.qualityNotes),
        contributor,
        notes,
        variantPol,
        variantConn,
        variantLen,
        specCheck.status,
        JSON.stringify(specCheck.notes),
        validated.startHz,
        validated.stopHz,
        validated.pointCount,
        validated.minSwr,
        validated.minSwrHz,
        validated.bestRlDb,
        validated.bw15Mhz,
        validated.bw20Mhz,
        sweepSha,
        submitterHash,
        manageTokenHash,
        now
      ),
      env.DB.prepare('INSERT INTO measurement_sweeps (measurement_id, points_json) VALUES (?, ?)').bind(
        measurementId,
        compactJson
      ),
    ]);

    if (onRecomputeStats) {
      await onRecomputeStats(ant.id);
    }

    return toolResult({
      ok: true,
      measurementId,
      antennaId: ant.id,
      antennaSlug: ant.slug,
      qualityGrade: validated.qualityGrade,
      specCheckStatus: specCheck.status,
      specCheckNotes: specCheck.notes,
      minSwr: validated.minSwr,
      minSwrMhz: Number((validated.minSwrHz / 1e6).toFixed(2)),
      variantLabel: [variantPol, variantConn, variantLen ? `${variantLen}mm` : null]
        .filter(Boolean)
        .join(' · '),
      manageToken,
    });
  }

  if (name === 'moderate_measurement') {
    const measId = String(args.measurement_id ?? '').trim();
    const action = String(args.action ?? '').trim();
    if (!measId || !['approve', 'defect', 'reject', 'delete'].includes(action)) {
      return toolResult({ error: 'measurement_id and action (approve|defect|reject|delete) are required.' }, true);
    }
    const row = await env.DB.prepare('SELECT id, antenna_id, status FROM measurements WHERE id = ?')
      .bind(measId)
      .first<{ id: string; antenna_id: string; status: string }>();
    if (!row) {
      return toolResult({ error: `Measurement "${measId}" not found.` }, true);
    }

    const note = args.moderation_note != null ? String(args.moderation_note).trim().slice(0, 240) || null : null;
    const varLen =
      args.variant_length_mm != null &&
      Number.isFinite(Number(args.variant_length_mm)) &&
      Number(args.variant_length_mm) > 0
        ? Math.round(Number(args.variant_length_mm))
        : null;

    if (action === 'delete') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM measurement_sweeps WHERE measurement_id = ?').bind(measId),
        env.DB.prepare('DELETE FROM measurements WHERE id = ?').bind(measId),
      ]);
    } else {
      const nextStatus = action === 'approve' ? 'approved' : action;
      await env.DB.prepare(
        `UPDATE measurements
         SET status = ?,
             moderation_note = COALESCE(?, moderation_note),
             variant_length_mm = COALESCE(?, variant_length_mm)
         WHERE id = ?`
      )
        .bind(nextStatus, note, varLen, measId)
        .run();
    }

    if (onRecomputeStats) {
      await onRecomputeStats(row.antenna_id);
    }

    return toolResult({
      ok: true,
      measurementId: measId,
      antennaId: row.antenna_id,
      action,
      moderationNote: note,
      variantLengthMm: varLen,
    });
  }

  return toolResult({ error: `Unknown tool: ${name}` }, true);
}

export async function handleMcpRequest(
  request: Request,
  env: McpEnv,
  onRecomputeStats?: (antennaId: string) => Promise<void>
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
  }

  const writeAuthorized = isWriteAuthorized(request, env);

  if (request.method === 'GET') {
    return new Response(
      JSON.stringify(
        {
          name: 'webvna-community-mcp',
          version: '1.1.0',
          protocolVersion: MCP_PROTOCOL_VERSION,
          transport: 'streamable-http',
          endpoint: 'https://api.webvna.app/mcp',
          tools: TOOLS.map((t) => t.name),
          writeTools: WRITE_TOOLS.map((t) => t.name),
          writeToolsAuth: 'Authorization: Bearer <MCP_WRITE_TOKEN>',
          resources: ['webvna://taxonomy'],
        },
        null,
        2
      ),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...MCP_CORS_HEADERS },
      }
    );
  }

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: MCP_CORS_HEADERS });
  }

  let body: JsonRpcRequest;
  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return rpcErr(null, -32700, 'Parse error: invalid JSON body.');
  }

  const method = body.method;
  const id = body.id;

  if (method === 'initialize') {
    return rpcOk(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: 'webvna-community-mcp',
        version: '1.0.0',
      },
      instructions:
        'WebVNA Community Antenna Database (public, zero API key). Help the user explore real VNA measurements, compare antennas by SWR/bandwidth/realized gain, warn about QC factory defect rates, recommend VTX/VRX or HAM setups, and generate verified AntennaSpec JSON. If the user asks what you can do with WebVNA, give a short friendly overview with 3 concrete examples based on their radio/FPV use case.',
    });
  }

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
  }

  if (method === 'ping') {
    return rpcOk(id, {});
  }

  if (method === 'tools/list') {
    return rpcOk(id, { tools: writeAuthorized ? [...TOOLS, ...WRITE_TOOLS] : TOOLS });
  }

  if (method === 'tools/call') {
    const params = body.params ?? {};
    const toolName = String(params.name ?? '');
    const toolArgs =
      params.arguments && typeof params.arguments === 'object'
        ? (params.arguments as Record<string, unknown>)
        : {};
    const res = await runTool(toolName, toolArgs, env, writeAuthorized, onRecomputeStats);
    return rpcOk(id, res);
  }

  if (method === 'resources/list') {
    return rpcOk(id, {
      resources: [
        {
          uri: 'webvna://taxonomy',
          name: 'WebVNA 4-Axis Antenna Taxonomy & Band Presets',
          description: 'Canonical domains, applications, connectors, and band presets.',
          mimeType: 'application/json',
        },
      ],
    });
  }

  if (method === 'resources/read') {
    const uri = String(body.params?.uri ?? '');
    if (uri === 'webvna://taxonomy') {
      return rpcOk(id, {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify(TAXONOMY_RESOURCE, null, 2),
          },
        ],
      });
    }
    return rpcErr(id, -32602, `Unknown resource URI: ${uri}`);
  }

  return rpcErr(id, -32601, `Method not found: ${String(method)}`);
}
