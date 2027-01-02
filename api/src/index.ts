import { verifyCloudflareAccessJwt } from './access';
import { renderAdminHtml } from './adminHtml';
import { handleMcpRequest } from './mcp';
import {
  buildAdminPreviewPoints,
  buildCompactDefectCurve,
  buildMedianCurve,
  computeQcSummary,
  evaluateSpecCompliance,
  validateAndGradeSweep,
  type AdapterType,
  type CalQuality,
  type CompactDefectCurve,
  type CompactPoint,
  type MedianCurveSummary,
  type MountEnv,
  type QualityGrade,
  type SpecCheckInputSpec,
  type VariantCurveSummary,
} from './rf';

export interface Env {
  DB: D1Database;
  TURNSTILE_SITEKEY: string;
  TURNSTILE_HOSTNAMES: string;
  TURNSTILE_SECRET?: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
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
const VALID_APPLICATIONS = new Set([
  'fpv_video',
  'rc_control',
  'ham_ht',
  'ham_portable',
  'ham_mobile',
  'ham_base',
  'ham_sat',
  'free_ht',
  'free_mobile_base',
  'iot_node',
  'iot_gateway',
  'wifi_client',
  'wifi_ap_ptp',
  'rf_rx',
  'rf_txrx',
]);
const VALID_FORM_FACTORS = new Set([
  'omni_cp',
  'patch',
  'helical',
  'dipole_t',
  'linear_stub',
  'whip_ht',
  'telescopic',
  'foldable',
  'stubby',
  'jpole_rollup',
  'collinear_base',
  'yagi',
  'wire_efhw',
  'pcb_chip',
  'other',
]);
const VALID_CAL = new Set<CalQuality>(['sol_connector', 'sol_vna', 'uncalibrated']);
const VALID_MOUNT = new Set<MountEnv>(['free_space', 'mounted', 'handheld']);
const VALID_ADAPTER = new Set<AdapterType>(['direct', 'pigtail', 'adapter']);

const ALLOWED_ORIGINS = new Set([
  'https://app.webvna.app',
  'https://webvna.app',
  'https://litevna-web.hapl.cz',
]);

function corsOrigin(request: Request): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  if (ALLOWED_ORIGINS.has(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return null;
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  const origin = corsOrigin(request);
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function sanitizeSpecJson(input: unknown): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const obj = { ...(input as Record<string, unknown>) };
  // Never store large embedded data-URL images in Community D1 spec_json
  if (obj.pattern && typeof obj.pattern === 'object' && !Array.isArray(obj.pattern)) {
    const pat = { ...(obj.pattern as Record<string, unknown>) };
    if (typeof pat.imageDataUrl === 'string' && pat.imageDataUrl.startsWith('data:')) {
      pat.imageDataUrl = null;
    }
    obj.pattern = pat;
  }
  const serialized = JSON.stringify(obj);
  if (serialized.length > 16_384) return null;
  return serialized;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function generateManageToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `webvna_mt_${hex}`;
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string; status: number }> {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    return { ok: false, error: `Payload too large (max ${Math.round(maxBytes / 1024)} KB).`, status: 413 };
  }
  if (!request.body) {
    return { ok: false, error: 'Missing request body.', status: 400 };
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, error: `Payload too large (max ${Math.round(maxBytes / 1024)} KB).`, status: 413 };
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(merged));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'JSON body must be an object.', status: 400 };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, error: 'Invalid JSON body.', status: 400 };
  }
}

async function verifyTurnstile(
  env: Env,
  token: unknown,
  clientIp: string,
  expectedAction: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!env.TURNSTILE_SECRET) {
    return { ok: false, error: 'Server Turnstile secret is not configured.' };
  }
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
    return { ok: false, error: 'Please complete the anti-bot verification before submitting.' };
  }

  const allowedHosts = new Set(
    (env.TURNSTILE_HOSTNAMES || '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
  );
  if (allowedHosts.size === 0) {
    return { ok: false, error: 'Server hostname allowlist is not configured.' };
  }

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
        remoteip: clientIp,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: 'Anti-bot verification service error. Please retry.' };
    }
    const result = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
      'error-codes'?: string[];
    };
    if (!result.success) {
      return { ok: false, error: 'Anti-bot verification failed or expired. Please retry.' };
    }
    if (result.action && result.action !== expectedAction) {
      return { ok: false, error: 'Anti-bot verification action mismatch.' };
    }
    if (!result.hostname || !allowedHosts.has(result.hostname)) {
      return { ok: false, error: 'Submissions are only accepted from webvna.app.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Anti-bot verification timed out. Please retry.' };
  }
}

async function checkRateLimit(db: D1Database, submitterHash: string, maxPerHour = 15): Promise<boolean> {
  const now = Date.now();
  const hourBucket = Math.floor(now / 3_600_000);
  const key = `sub:${hourBucket}:${submitterHash.slice(0, 24)}`;
  const expiresAt = (hourBucket + 2) * 3_600_000;

  // Prune expired rate-limit rows occasionally (~5% of writes) to save D1 row writes
  if (Math.random() < 0.05) {
    await db.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(now).run();
  }

  const existing = await db
    .prepare('SELECT count FROM rate_limits WHERE bucket_key = ?')
    .bind(key)
    .first<{ count: number }>();

  if (existing && existing.count >= maxPerHour) {
    return false;
  }

  await db
    .prepare(
      'INSERT INTO rate_limits (bucket_key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(bucket_key) DO UPDATE SET count = count + 1'
    )
    .bind(key, expiresAt)
    .run();
  return true;
}

export async function recomputeAntennaStats(db: D1Database, antennaId: string): Promise<void> {
  const antMeta = await db
    .prepare('SELECT polarization, connector, length_mm FROM antennas WHERE id = ?')
    .bind(antennaId)
    .first<{ polarization: string | null; connector: string | null; length_mm: number | null }>();

  const [rows, defectRows] = await db.batch([
    db
      .prepare(
        `SELECT m.quality_grade, m.variant_polarization, m.variant_connector, m.variant_length_mm, s.points_json
         FROM measurements m
         JOIN measurement_sweeps s ON s.measurement_id = m.id
         WHERE m.antenna_id = ? AND m.status = 'approved'
         ORDER BY m.created_at DESC
         LIMIT 200`
      )
      .bind(antennaId),
    db
      .prepare(
        `SELECT m.id, m.quality_grade, m.contributor, m.notes, m.moderation_note,
                m.variant_polarization, m.variant_connector, m.variant_length_mm,
                m.min_swr, m.min_swr_hz, m.bw15_mhz, m.bw20_mhz, m.created_at, s.points_json
         FROM measurements m
         JOIN measurement_sweeps s ON s.measurement_id = m.id
         WHERE m.antenna_id = ? AND m.status = 'defect'
         ORDER BY m.created_at DESC
         LIMIT 25`
      )
      .bind(antennaId),
  ]);

  const healthyResults = rows.results as Array<{
    quality_grade: QualityGrade;
    variant_polarization: string | null;
    variant_connector: string | null;
    variant_length_mm: number | null;
    points_json: string;
  }>;

  const defectResults = defectRows.results as Array<{
    id: string;
    quality_grade: QualityGrade;
    contributor: string | null;
    notes: string | null;
    moderation_note: string | null;
    variant_polarization: string | null;
    variant_connector: string | null;
    variant_length_mm: number | null;
    min_swr: number;
    min_swr_hz: number;
    bw15_mhz: number;
    bw20_mhz: number;
    created_at: number;
    points_json: string;
  }>;

  const sweeps: Array<{ grade: QualityGrade; points: CompactPoint[] }> = [];
  const variantGroups = new Map<
    string,
    {
      label: string;
      polarization: string | null;
      connector: string | null;
      lengthMm: number | null;
      sweeps: Array<{ grade: QualityGrade; points: CompactPoint[] }>;
    }
  >();

  for (const r of healthyResults) {
    try {
      const pts = JSON.parse(r.points_json) as CompactPoint[];
      if (Array.isArray(pts) && pts.length >= 2) {
        const entry = { grade: r.quality_grade, points: pts };
        sweeps.push(entry);

        const pol = r.variant_polarization || antMeta?.polarization || null;
        const conn = r.variant_connector || antMeta?.connector || null;
        const len = r.variant_length_mm ?? antMeta?.length_mm ?? null;
        const parts = [pol, conn, len ? `${len}mm` : null].filter(Boolean) as string[];
        const label = parts.length ? parts.join(' · ') : 'Standard';
        const key = `${(pol || '').toLowerCase()}|${(conn || '').toLowerCase()}|${len ?? ''}`;
        const existing = variantGroups.get(key);
        if (existing) {
          existing.sweeps.push(entry);
        } else {
          variantGroups.set(key, {
            label,
            polarization: pol,
            connector: conn,
            lengthMm: len,
            sweeps: [entry],
          });
        }
      }
    } catch {
      // skip corrupted row
    }
  }

  // Build compact defect curves for optional Defects overlay / inspection
  const defectCurves: CompactDefectCurve[] = [];
  for (const d of defectResults) {
    try {
      const pts = JSON.parse(d.points_json) as CompactPoint[];
      if (!Array.isArray(pts) || pts.length < 2) continue;
      const pol = d.variant_polarization || antMeta?.polarization || null;
      const conn = d.variant_connector || antMeta?.connector || null;
      const len = d.variant_length_mm ?? antMeta?.length_mm ?? null;
      const parts = [pol, conn, len ? `${len}mm` : null].filter(Boolean) as string[];
      const label = parts.length ? parts.join(' · ') : 'Standard';
      const curve = buildCompactDefectCurve(pts, {
        id: d.id,
        label,
        notes: d.notes,
        moderationNote: d.moderation_note,
        qualityGrade: d.quality_grade,
        contributor: d.contributor,
        minSwr: d.min_swr,
        minSwrHz: d.min_swr_hz,
        bw15Mhz: d.bw15_mhz,
        bw20Mhz: d.bw20_mhz,
        createdAt: d.created_at,
      });
      if (curve) defectCurves.push(curve);
    } catch {
      // skip corrupted row
    }
  }
  const defectCount = defectCurves.length;
  const defectCurveJson = defectCount > 0 ? JSON.stringify(defectCurves) : null;

  const now = Date.now();
  const summary = buildMedianCurve(sweeps);
  if (!summary) {
    await db
      .prepare(
        `UPDATE antennas
         SET sample_count = 0, grade_a_count = 0, defect_count = ?,
             median_min_swr = NULL, median_min_swr_hz = NULL,
             median_bw15_mhz = NULL, median_bw20_mhz = NULL,
             median_curve_json = NULL, defect_curve_json = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(defectCount, defectCurveJson, now, antennaId)
      .run();
    return;
  }

  // Build per-subvariant curves so users can inspect or overlay lengths / connectors / polarizations
  const variants: VariantCurveSummary[] = [];
  for (const [key, grp] of variantGroups.entries()) {
    const vCurve = buildMedianCurve(grp.sweeps);
    if (!vCurve) continue;
    variants.push({
      ...vCurve,
      key,
      label: grp.label,
      polarization: grp.polarization,
      connector: grp.connector,
      lengthMm: grp.lengthMm,
    });
  }
  variants.sort((a, b) => (a.lengthMm ?? 0) - (b.lengthMm ?? 0) || a.label.localeCompare(b.label));
  summary.variants = variants;

  await db
    .prepare(
      `UPDATE antennas
       SET sample_count = ?, grade_a_count = ?, defect_count = ?,
           median_min_swr = ?, median_min_swr_hz = ?,
           median_bw15_mhz = ?, median_bw20_mhz = ?,
           median_curve_json = ?, defect_curve_json = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      summary.sampleCount,
      summary.gradeACount,
      defectCount,
      summary.minSwr,
      summary.minSwrHz,
      summary.bw15Mhz,
      summary.bw20Mhz,
      JSON.stringify(summary),
      defectCurveJson,
      now,
      antennaId
    )
    .run();
}

async function handlePublicApi(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // Remote Streamable HTTP MCP Server: https://api.webvna.app/mcp
  if (path === '/mcp') {
    return handleMcpRequest(request, env, (id) => recomputeAntennaStats(env.DB, id));
  }

  // CORS preflight
  if (request.method === 'OPTIONS') {
    const origin = corsOrigin(request);
    if (!origin) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Manage-Token',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      },
    });
  }

  // GET /v1/health
  if (request.method === 'GET' && (path === '/' || path === '/v1/health')) {
    const stats = await env.DB.batch([
      env.DB.prepare(`SELECT COUNT(*) AS n FROM antennas WHERE status = 'approved'`),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM measurements WHERE status = 'approved'`),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM antennas WHERE status = 'approved' AND sample_count > 0`),
    ]);
    return jsonResponse(
      request,
      {
        ok: true,
        service: 'webvna-community-db',
        turnstileSitekey: env.TURNSTILE_SITEKEY,
        approvedModels: (stats[0].results[0] as { n: number })?.n ?? 0,
        measuredModels: (stats[2].results[0] as { n: number })?.n ?? 0,
        approvedMeasurements: (stats[1].results[0] as { n: number })?.n ?? 0,
      },
      200,
      { 'Cache-Control': 'public, max-age=30' }
    );
  }

  // GET /v1/catalog
  if (request.method === 'GET' && path === '/v1/catalog') {
    const category = url.searchParams.get('category') || '';
    const domain = url.searchParams.get('domain') || '';
    const application = url.searchParams.get('application') || '';
    const connector = url.searchParams.get('connector') || '';
    const polarization = url.searchParams.get('polarization') || '';
    const q = cleanText(url.searchParams.get('q') || '', 80).toLowerCase();
    const onlyMeasured = url.searchParams.get('only_measured') === '1';

    const [brandsRes, antennasRes] = await env.DB.batch([
      env.DB.prepare('SELECT id, slug, name FROM brands ORDER BY name ASC'),
      env.DB.prepare(
        `SELECT id, slug, brand_id, brand_name, model, category, target_bands,
                domain, application, band_profiles_json, form_factor, spec_json,
                antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
                sample_count, grade_a_count, defect_count, median_min_swr, median_min_swr_hz,
                median_bw15_mhz, median_bw20_mhz, updated_at
         FROM antennas
         WHERE status = 'approved'
         ORDER BY sample_count DESC, defect_count DESC, brand_name ASC, model ASC, length_mm ASC`
      ),
    ]);

    let antennas = antennasRes.results as Array<Record<string, unknown>>;
    if (category && VALID_CATEGORIES.has(category)) {
      antennas = antennas.filter((a) => a.category === category);
    }
    if (domain && VALID_DOMAINS.has(domain)) {
      antennas = antennas.filter((a) => a.domain === domain);
    }
    if (application && VALID_APPLICATIONS.has(application)) {
      antennas = antennas.filter((a) => a.application === application);
    }
    if (connector && VALID_CONNECTORS.has(connector)) {
      antennas = antennas.filter((a) => a.connector === connector);
    }
    if (polarization && VALID_POLARIZATIONS.has(polarization)) {
      antennas = antennas.filter((a) => a.polarization === polarization);
    }
    if (onlyMeasured) {
      antennas = antennas.filter((a) => Number(a.sample_count) > 0 || Number(a.defect_count || 0) > 0);
    }
    if (q) {
      antennas = antennas.filter((a) =>
        `${a.brand_name} ${a.model} ${a.target_bands} ${a.domain || ''} ${a.application || ''} ${a.form_factor || ''} ${a.connector} ${a.polarization} ${a.antenna_type} ${
          a.length_mm ? `${a.length_mm}mm` : ''
        }`
          .toLowerCase()
          .includes(q)
      );
    }

    const formatted = antennas.map((a) => ({
      ...a,
      defect_count: Number(a.defect_count || 0),
      qc: computeQcSummary(Number(a.sample_count || 0), Number(a.defect_count || 0)),
      target_bands: safeParseJson<string[]>(a.target_bands, []),
      band_profiles: safeParseJson<string[]>(a.band_profiles_json, []),
      spec: safeParseJson<Record<string, unknown> | null>(a.spec_json, null),
      band_profiles_json: undefined,
      spec_json: undefined,
    }));

    return jsonResponse(
      request,
      {
        turnstileSitekey: env.TURNSTILE_SITEKEY,
        brands: brandsRes.results,
        antennas: formatted,
      },
      200,
      { 'Cache-Control': 'public, max-age=30' }
    );
  }

  // GET /v1/antennas/:id (accepts UUID or slug)
  const antennaMatch = path.match(/^\/v1\/antennas\/([a-zA-Z0-9_-]+)$/);
  if (request.method === 'GET' && antennaMatch) {
    const idOrSlug = antennaMatch[1];
    let antenna = await env.DB.prepare(
      `SELECT id, slug, brand_id, brand_name, model, category, target_bands,
              domain, application, band_profiles_json, form_factor, spec_json,
              antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
              status, merged_into_id, sample_count, grade_a_count, defect_count,
              median_min_swr, median_min_swr_hz, median_bw15_mhz, median_bw20_mhz,
              median_curve_json, defect_curve_json, updated_at
       FROM antennas
       WHERE id = ? OR slug = ?`
    )
      .bind(idOrSlug, idOrSlug)
      .first<Record<string, unknown>>();

    if (!antenna) {
      return jsonResponse(request, { error: 'Antenna not found.' }, 404);
    }
    if (antenna.status === 'merged' && antenna.merged_into_id) {
      antenna = await env.DB.prepare(
        `SELECT id, slug, brand_id, brand_name, model, category, target_bands,
                domain, application, band_profiles_json, form_factor, spec_json,
                antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
                status, sample_count, grade_a_count, defect_count,
                median_min_swr, median_min_swr_hz, median_bw15_mhz, median_bw20_mhz,
                median_curve_json, defect_curve_json, updated_at
         FROM antennas WHERE id = ?`
      )
        .bind(antenna.merged_into_id)
        .first<Record<string, unknown>>();
    }
    if (!antenna || antenna.status !== 'approved') {
      return jsonResponse(request, { error: 'Antenna not found.' }, 404);
    }

    const [measRes, defectMeasRes, siblingRes] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id, vna_model, vna_firmware, cal_quality, mount_env, adapter_type,
                quality_grade, quality_notes, contributor, notes,
                variant_polarization, variant_connector, variant_length_mm,
                spec_check_status, spec_check_notes, moderation_note,
                start_hz, stop_hz, point_count, min_swr, min_swr_hz, best_rl_db,
                bw15_mhz, bw20_mhz, created_at
         FROM measurements
         WHERE antenna_id = ? AND status = 'approved'
         ORDER BY created_at DESC
         LIMIT 100`
      ).bind(antenna.id),
      env.DB.prepare(
        `SELECT id, vna_model, vna_firmware, cal_quality, mount_env, adapter_type,
                quality_grade, quality_notes, contributor, notes,
                variant_polarization, variant_connector, variant_length_mm,
                spec_check_status, spec_check_notes, user_flagged_defect, moderation_note,
                start_hz, stop_hz, point_count, min_swr, min_swr_hz, best_rl_db,
                bw15_mhz, bw20_mhz, created_at
         FROM measurements
         WHERE antenna_id = ? AND status = 'defect'
         ORDER BY created_at DESC
         LIMIT 50`
      ).bind(antenna.id),
      env.DB.prepare(
        `SELECT id, slug, polarization, connector, length_mm, sample_count, grade_a_count, defect_count,
                median_min_swr, median_min_swr_hz, median_bw15_mhz, median_bw20_mhz, median_curve_json
         FROM antennas
         WHERE status = 'approved' AND brand_id = ? AND lower(model) = lower(?) AND id != ?
         ORDER BY sample_count DESC, polarization ASC, connector ASC`
      ).bind(antenna.brand_id, antenna.model, antenna.id),
    ]);

    const medianCurve = antenna.median_curve_json
      ? JSON.parse(String(antenna.median_curve_json))
      : null;
    const defectCurves = antenna.defect_curve_json
      ? safeParseJson<CompactDefectCurve[]>(antenna.defect_curve_json, [])
      : [];
    const qc = computeQcSummary(Number(antenna.sample_count || 0), Number(antenna.defect_count || 0));

    const siblingVariants = (siblingRes.results as Array<Record<string, unknown>>).map((s) => ({
      id: s.id,
      slug: s.slug,
      polarization: s.polarization,
      connector: s.connector,
      length_mm: s.length_mm ?? null,
      sample_count: s.sample_count,
      grade_a_count: s.grade_a_count,
      defect_count: Number(s.defect_count || 0),
      median_min_swr: s.median_min_swr ?? null,
      median_min_swr_hz: s.median_min_swr_hz ?? null,
      medianCurve: s.median_curve_json ? safeParseJson<Record<string, unknown> | null>(s.median_curve_json, null) : null,
    }));

    const formatMeas = (m: Record<string, unknown>) => ({
      ...m,
      quality_notes: safeParseJson<string[]>(m.quality_notes, []),
      spec_check_notes: safeParseJson<string[]>(m.spec_check_notes, []),
    });

    return jsonResponse(
      request,
      {
        antenna: {
          ...antenna,
          defect_count: Number(antenna.defect_count || 0),
          qc,
          target_bands: safeParseJson<string[]>(antenna.target_bands, []),
          band_profiles: safeParseJson<string[]>(antenna.band_profiles_json, []),
          spec: safeParseJson<Record<string, unknown> | null>(antenna.spec_json, null),
          band_profiles_json: undefined,
          spec_json: undefined,
          median_curve_json: undefined,
          defect_curve_json: undefined,
        },
        qc,
        medianCurve,
        defectCurves,
        variantCurves: Array.isArray(medianCurve?.variants) ? medianCurve.variants : [],
        siblingVariants,
        measurements: (measRes.results as Array<Record<string, unknown>>).map(formatMeas),
        defectMeasurements: (defectMeasRes.results as Array<Record<string, unknown>>).map(formatMeas),
      },
      200,
      { 'Cache-Control': 'public, max-age=30' }
    );
  }

  // GET /v1/measurements/:id/status — lets clients sync canonical antennaId/slug after approval or merge
  const statusMatch = path.match(/^\/v1\/measurements\/([a-zA-Z0-9_-]+)\/status$/);
  if (request.method === 'GET' && statusMatch) {
    const measId = statusMatch[1];
    const row = await env.DB.prepare(
      `SELECT m.id, m.antenna_id, m.status AS measurement_status, m.notes, m.contributor,
              a.slug, a.status AS antenna_status, a.merged_into_id
       FROM measurements m
       JOIN antennas a ON a.id = m.antenna_id
       WHERE m.id = ?`
    )
      .bind(measId)
      .first<Record<string, unknown>>();
    if (!row) {
      return jsonResponse(request, { error: 'Measurement not found.' }, 404);
    }
    let finalAntennaId = String(row.antenna_id);
    let finalSlug = String(row.slug || '');
    let finalAntStatus = String(row.antenna_status || 'pending');
    if (finalAntStatus === 'merged' && row.merged_into_id) {
      const target = await env.DB.prepare('SELECT id, slug, status FROM antennas WHERE id = ?')
        .bind(row.merged_into_id)
        .first<{ id: string; slug: string; status: string }>();
      if (target) {
        finalAntennaId = target.id;
        finalSlug = target.slug;
        finalAntStatus = target.status;
      }
    }
    return jsonResponse(request, {
      measurementId: row.id,
      antennaId: finalAntennaId,
      antennaSlug: finalSlug,
      status: row.measurement_status,
      antennaStatus: finalAntStatus,
      notes: row.notes ?? null,
      contributor: row.contributor ?? null,
    });
  }

  // PATCH /v1/measurements/:id — update own measurement notes/contributor/spec using X-Manage-Token
  const measIdMatch = path.match(/^\/v1\/measurements\/([a-zA-Z0-9_-]+)$/);
  if (request.method === 'PATCH' && measIdMatch) {
    const measId = measIdMatch[1];
    const token = (request.headers.get('X-Manage-Token') || '').trim();
    if (!token) {
      return jsonResponse(request, { error: 'Missing X-Manage-Token header.' }, 401);
    }
    const row = await env.DB.prepare(
      `SELECT m.id, m.antenna_id, m.status, m.manage_token_hash, m.notes, m.contributor,
              a.slug, a.status AS antenna_status, a.merged_into_id
       FROM measurements m
       JOIN antennas a ON a.id = m.antenna_id
       WHERE m.id = ?`
    )
      .bind(measId)
      .first<Record<string, unknown>>();
    if (!row || !row.manage_token_hash) {
      return jsonResponse(request, { error: 'Measurement not found or not manageable.' }, 404);
    }
    const tokenHash = await sha256Hex(token);
    if (tokenHash !== String(row.manage_token_hash)) {
      return jsonResponse(request, { error: 'Invalid manage token.' }, 403);
    }

    const bodyRes = await readBoundedJson(request, 64 * 1024);
    if (!bodyRes.ok) {
      return jsonResponse(request, { error: bodyRes.error }, bodyRes.status);
    }
    const nextNotes =
      bodyRes.data.notes !== undefined ? cleanText(bodyRes.data.notes, 240) || null : (row.notes as string | null);
    const nextContributor =
      bodyRes.data.contributor !== undefined
        ? cleanText(bodyRes.data.contributor, 32) || null
        : (row.contributor as string | null);

    await env.DB.prepare('UPDATE measurements SET notes = ?, contributor = ? WHERE id = ?')
      .bind(nextNotes, nextContributor, measId)
      .run();

    let finalAntennaId = String(row.antenna_id);
    let finalSlug = String(row.slug || '');
    if (row.antenna_status === 'merged' && row.merged_into_id) {
      const target = await env.DB.prepare('SELECT id, slug FROM antennas WHERE id = ?')
        .bind(row.merged_into_id)
        .first<{ id: string; slug: string }>();
      if (target) {
        finalAntennaId = target.id;
        finalSlug = target.slug;
      }
    }

    const sanitizedSpec = sanitizeSpecJson(bodyRes.data.spec);
    let specQueued = false;
    if (sanitizedSpec) {
      const propId = `sp_${crypto.randomUUID().slice(0, 14)}`;
      await env.DB.prepare(
        `INSERT INTO spec_proposals (id, antenna_id, spec_json, taxonomy_note, contributor, status, submitter_hash, created_at)
         VALUES (?, ?, ?, NULL, ?, 'pending', ?, ?)`
      )
        .bind(propId, finalAntennaId, sanitizedSpec, nextContributor, tokenHash.slice(0, 32), Date.now())
        .run();
      specQueued = true;
    }

    return jsonResponse(request, {
      ok: true,
      measurementId: measId,
      antennaId: finalAntennaId,
      antennaSlug: finalSlug,
      status: row.status,
      notes: nextNotes,
      contributor: nextContributor,
      specQueued,
    });
  }

  // DELETE /v1/measurements/:id — unpublish own measurement using X-Manage-Token
  if (request.method === 'DELETE' && measIdMatch) {
    const measId = measIdMatch[1];
    const token = (request.headers.get('X-Manage-Token') || '').trim();
    if (!token) {
      return jsonResponse(request, { error: 'Missing X-Manage-Token header.' }, 401);
    }
    const row = await env.DB.prepare(
      'SELECT id, antenna_id, manage_token_hash FROM measurements WHERE id = ?'
    )
      .bind(measId)
      .first<{ id: string; antenna_id: string; manage_token_hash: string | null }>();
    if (!row || !row.manage_token_hash) {
      return jsonResponse(request, { error: 'Measurement not found or not manageable.' }, 404);
    }
    const tokenHash = await sha256Hex(token);
    if (tokenHash !== row.manage_token_hash) {
      return jsonResponse(request, { error: 'Invalid manage token.' }, 403);
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM measurement_sweeps WHERE measurement_id = ?').bind(measId),
      env.DB.prepare('DELETE FROM measurements WHERE id = ?').bind(measId),
    ]);
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return jsonResponse(request, { ok: true, deleted: measId });
  }

  // GET /v1/measurements/:id/sweep
  const sweepMatch = path.match(/^\/v1\/measurements\/([a-zA-Z0-9_-]+)\/sweep$/);
  if (request.method === 'GET' && sweepMatch) {
    const measId = sweepMatch[1];
    const row = await env.DB.prepare(
      `SELECT m.id, m.antenna_id, m.vna_model, m.quality_grade, m.contributor, m.created_at,
              a.brand_name, a.model, s.points_json
       FROM measurements m
       JOIN antennas a ON a.id = m.antenna_id
       JOIN measurement_sweeps s ON s.measurement_id = m.id
       WHERE m.id = ? AND m.status IN ('approved', 'defect')`
    )
      .bind(measId)
      .first<Record<string, unknown>>();

    if (!row) {
      return jsonResponse(request, { error: 'Measurement not found.' }, 404);
    }

    return jsonResponse(
      request,
      {
        id: row.id,
        antennaId: row.antenna_id,
        brandName: row.brand_name,
        model: row.model,
        vnaModel: row.vna_model,
        qualityGrade: row.quality_grade,
        contributor: row.contributor,
        createdAt: row.created_at,
        points: JSON.parse(String(row.points_json)),
      },
      200,
      { 'Cache-Control': 'public, max-age=3600' }
    );
  }

  // POST /v1/measurements
  if (request.method === 'POST' && path === '/v1/measurements') {
    const bodyRes = await readBoundedJson(request, 512 * 1024);
    if (!bodyRes.ok) {
      return jsonResponse(request, { error: bodyRes.error }, bodyRes.status);
    }
    const body = bodyRes.data;

    const clientIp = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
    const tsCheck = await verifyTurnstile(env, body.turnstileToken, clientIp, 'submit_antenna');
    if (!tsCheck.ok) {
      return jsonResponse(request, { error: tsCheck.error }, 403);
    }

    // Daily-rotating salted IP hash for rate-limiting only (never persists raw IP)
    const dayKey = new Date().toISOString().slice(0, 10);
    const submitterHash = await sha256Hex(`${dayKey}:${env.ACCESS_AUD}:${clientIp}`);
    const allowed = await checkRateLimit(env.DB, submitterHash, 15);
    if (!allowed) {
      return jsonResponse(
        request,
        { error: 'Rate limit exceeded (max 15 submissions per hour). Please try again later.' },
        429
      );
    }

    // Validate setup enums
    const calQuality = String(body.calQuality || '') as CalQuality;
    const mountEnv = String(body.mountEnv || '') as MountEnv;
    const adapterType = String(body.adapterType || '') as AdapterType;
    if (!VALID_CAL.has(calQuality) || !VALID_MOUNT.has(mountEnv) || !VALID_ADAPTER.has(adapterType)) {
      return jsonResponse(request, { error: 'Invalid calibration, mount environment, or adapter selection.' }, 400);
    }

    if (body.licenseAgreed !== true) {
      return jsonResponse(request, { error: 'Please confirm open-data (CC0) sharing before submitting.' }, 400);
    }

    // Validate & grade RF sweep
    const sweepRes = validateAndGradeSweep(body.points, calQuality, mountEnv, adapterType);
    if (!sweepRes.ok) {
      return jsonResponse(request, { error: sweepRes.error }, 422);
    }
    const validated = sweepRes.data;

    // Deduplication via SHA-256 of compact points JSON
    const compactJson = JSON.stringify(validated.points);
    const sweepSha = await sha256Hex(compactJson);
    const dup = await env.DB.prepare('SELECT id FROM measurements WHERE sweep_sha256 = ?')
      .bind(sweepSha)
      .first<{ id: string }>();
    if (dup) {
      return jsonResponse(
        request,
        { error: 'This exact VNA sweep has already been submitted to the Community Database.' },
        409
      );
    }

    const vnaModel = cleanText(body.vnaModel, 48) || 'Unknown VNA';
    const vnaFirmware = cleanText(body.vnaFirmware, 64) || null;
    const contributor = cleanText(body.contributor, 32) || null;
    const notes = cleanText(body.notes, 240) || null;
    const sanitizedSpecJson = sanitizeSpecJson(body.spec);
    const taxonomyNote = cleanText(body.taxonomySuggestion, 160) || null;

    const now = Date.now();
    let antennaId = cleanText(body.antennaId, 80);
    let antennaSlug = '';
    // Curated-first: every public submission enters moderation queue until approved in admin.webvna.app
    const measurementStatus: 'pending' = 'pending';
    let isNewModel = false;
    let targetSpec: SpecCheckInputSpec | null = sanitizedSpecJson
      ? safeParseJson<SpecCheckInputSpec | null>(sanitizedSpecJson, null)
      : null;
    let targetMedianCurve: MedianCurveSummary | null = null;
    let targetNominalMhz: number | null = null;

    if (antennaId) {
      // Submitting to an existing canonical antenna model
      const existing = await env.DB.prepare(
        'SELECT id, slug, status, merged_into_id, spec_json, median_curve_json, nominal_freq_mhz FROM antennas WHERE id = ?'
      )
        .bind(antennaId)
        .first<{
          id: string;
          slug: string;
          status: string;
          merged_into_id: string | null;
          spec_json: string | null;
          median_curve_json: string | null;
          nominal_freq_mhz: number | null;
        }>();
      if (!existing) {
        return jsonResponse(request, { error: 'Selected antenna model does not exist.' }, 404);
      }
      antennaSlug = existing.slug;
      let resolvedRow = existing;
      if (existing.status === 'merged' && existing.merged_into_id) {
        antennaId = existing.merged_into_id;
        const target = await env.DB.prepare(
          'SELECT id, slug, status, merged_into_id, spec_json, median_curve_json, nominal_freq_mhz FROM antennas WHERE id = ?'
        )
          .bind(antennaId)
          .first<typeof existing>();
        if (target) {
          antennaSlug = target.slug;
          resolvedRow = target;
        }
      }
      if (!targetSpec && resolvedRow.spec_json) {
        targetSpec = safeParseJson<SpecCheckInputSpec | null>(resolvedRow.spec_json, null);
      }
      if (resolvedRow.median_curve_json) {
        targetMedianCurve = safeParseJson<MedianCurveSummary | null>(resolvedRow.median_curve_json, null);
      }
      targetNominalMhz = resolvedRow.nominal_freq_mhz ?? null;

      // Queue optional spec/taxonomy proposal for admin review
      if (sanitizedSpecJson || taxonomyNote) {
        const propId = `sp_${crypto.randomUUID().slice(0, 14)}`;
        await env.DB.prepare(
          `INSERT INTO spec_proposals (id, antenna_id, spec_json, taxonomy_note, contributor, status, submitter_hash, created_at)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`
        )
          .bind(propId, antennaId, sanitizedSpecJson ?? '{}', taxonomyNote, contributor, submitterHash, now)
          .run();
      }
    } else {
      // Proposing a brand-new antenna model (enters moderation queue!)
      const newAnt = body.newAntenna as Record<string, unknown> | undefined;
      if (!newAnt || typeof newAnt !== 'object') {
        return jsonResponse(request, { error: 'Either select an existing antenna model or propose a new one.' }, 400);
      }
      const brandName = cleanText(newAnt.brandName, 48);
      const model = cleanText(newAnt.model, 64);
      const category = cleanText(newAnt.category, 32);
      const antennaType = cleanText(newAnt.antennaType, 24);
      const polarization = cleanText(newAnt.polarization, 16);
      const connector = cleanText(newAnt.connector, 16);
      const domain = VALID_DOMAINS.has(String(newAnt.domain || '')) ? String(newAnt.domain) : null;
      const application = VALID_APPLICATIONS.has(String(newAnt.application || ''))
        ? String(newAnt.application)
        : null;
      const formFactor = VALID_FORM_FACTORS.has(String(newAnt.formFactor || ''))
        ? String(newAnt.formFactor)
        : null;
      const rawProfiles = Array.isArray(newAnt.bandProfiles)
        ? newAnt.bandProfiles.map((b) => cleanText(b, 32)).filter(Boolean).slice(0, 8)
        : [];
      const bandProfilesJson = rawProfiles.length ? JSON.stringify(rawProfiles) : null;
      const rawLengthMm = newAnt.lengthMm != null && newAnt.lengthMm !== '' ? Number(newAnt.lengthMm) : null;
      const lengthMm =
        rawLengthMm != null && Number.isFinite(rawLengthMm) && rawLengthMm >= 1 && rawLengthMm <= 10000
          ? Math.round(rawLengthMm)
          : null;
      const rawBands = Array.isArray(newAnt.targetBands)
        ? newAnt.targetBands.map((b) => cleanText(b, 48)).filter(Boolean).slice(0, 8)
        : [];

      if (brandName.length < 2 || model.length < 2) {
        return jsonResponse(request, { error: 'Brand name and model name must each be at least 2 characters.' }, 400);
      }
      if (
        !VALID_CATEGORIES.has(category) ||
        !VALID_TYPES.has(antennaType) ||
        !VALID_POLARIZATIONS.has(polarization) ||
        !VALID_CONNECTORS.has(connector)
      ) {
        return jsonResponse(request, { error: 'Invalid category, antenna type, polarization, or connector.' }, 400);
      }

      const brandSlug = slugify(brandName) || 'custom';
      let brandRow = await env.DB.prepare('SELECT id, name FROM brands WHERE slug = ? OR lower(name) = lower(?)')
        .bind(brandSlug, brandName)
        .first<{ id: string; name: string }>();
      if (!brandRow) {
        const newBrandId = `b_${crypto.randomUUID().slice(0, 12)}`;
        await env.DB.prepare('INSERT INTO brands (id, slug, name, created_at) VALUES (?, ?, ?, ?)')
          .bind(newBrandId, brandSlug, brandName, now)
          .run();
        brandRow = { id: newBrandId, name: brandName };
      }

      antennaId = `a_${crypto.randomUUID().slice(0, 12)}`;
      const baseSlug =
        slugify(
          `${brandRow.name}-${model}-${polarization}-${connector}${lengthMm ? `-${lengthMm}mm` : ''}`
        ) || antennaId;
      const slug = `${baseSlug}-${antennaId.slice(-5)}`;
      antennaSlug = slug;
      const targetBandsJson = JSON.stringify(rawBands.length ? rawBands : ['Custom / General']);
      const nominalMhz = Math.round((validated.minSwrHz / 1e6) * 10) / 10;

      await env.DB.prepare(
        `INSERT INTO antennas (
          id, slug, brand_id, brand_name, model, category, target_bands,
          domain, application, band_profiles_json, form_factor, spec_json,
          antenna_type, polarization, connector, length_mm, nominal_freq_mhz, status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
        .bind(
          antennaId,
          slug,
          brandRow.id,
          brandRow.name,
          model,
          category,
          targetBandsJson,
          domain,
          application,
          bandProfilesJson,
          formFactor,
          sanitizedSpecJson,
          antennaType,
          polarization,
          connector,
          lengthMm,
          nominalMhz,
          now,
          now
        )
        .run();

      isNewModel = true;
    }

    const specCheck = evaluateSpecCompliance(validated, targetSpec, targetMedianCurve, targetNominalMhz);
    const userFlaggedDefect = body.userFlaggedDefect === true ? 1 : 0;

    const measurementId = `m_${crypto.randomUUID().slice(0, 16)}`;
    const manageToken = generateManageToken();
    const manageTokenHash = await sha256Hex(manageToken);

    const rawVarPol = cleanText(body.variantPolarization, 16);
    const variantPolarization = VALID_POLARIZATIONS.has(rawVarPol) ? rawVarPol : null;
    const rawVarConn = cleanText(body.variantConnector, 16);
    const variantConnector = VALID_CONNECTORS.has(rawVarConn) ? rawVarConn : null;
    const rawVarLen =
      body.variantLengthMm != null && body.variantLengthMm !== '' ? Number(body.variantLengthMm) : null;
    const variantLengthMm =
      rawVarLen != null && Number.isFinite(rawVarLen) && rawVarLen >= 1 && rawVarLen <= 10000
        ? Math.round(rawVarLen)
        : null;

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO measurements (
          id, antenna_id, status, vna_model, vna_firmware,
          cal_quality, mount_env, adapter_type, quality_grade, quality_notes,
          contributor, notes, variant_polarization, variant_connector, variant_length_mm,
          spec_check_status, spec_check_notes, user_flagged_defect,
          start_hz, stop_hz, point_count,
          min_swr, min_swr_hz, best_rl_db, bw15_mhz, bw20_mhz,
          sweep_sha256, submitter_hash, manage_token_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        measurementId,
        antennaId,
        measurementStatus,
        vnaModel,
        vnaFirmware,
        calQuality,
        mountEnv,
        adapterType,
        validated.qualityGrade,
        JSON.stringify(validated.qualityNotes),
        contributor,
        notes,
        variantPolarization,
        variantConnector,
        variantLengthMm,
        specCheck.status,
        JSON.stringify(specCheck.notes),
        userFlaggedDefect,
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

    return jsonResponse(
      request,
      {
        ok: true,
        measurementId,
        antennaId,
        antennaSlug,
        manageToken,
        status: measurementStatus,
        isNewModel,
        qualityGrade: validated.qualityGrade,
        qualityNotes: validated.qualityNotes,
        specCheckStatus: specCheck.status,
        specCheckNotes: specCheck.notes,
        userFlaggedDefect: userFlaggedDefect === 1,
        minSwr: validated.minSwr,
        minSwrHz: validated.minSwrHz,
        message: isNewModel
          ? 'Submitted! Your proposed antenna model & sweep are queued for curator review.'
          : userFlaggedDefect || specCheck.status === 'out_of_spec'
            ? 'Submitted for QC review! Because this unit deviates from spec, a curator will verify whether to log it as an out-of-spec / factory defect sample.'
            : `Submitted for review! Your Grade ${validated.qualityGrade} sweep will appear publicly in the community median once approved.`,
      },
      201
    );
  }

  return jsonResponse(request, { error: 'Not found.' }, 404);
}

async function handleAdmin(request: Request, env: Env, url: URL): Promise<Response> {
  const identity = await verifyCloudflareAccessJwt(request, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD);
  if (!identity) {
    return new Response('Unauthorized — Cloudflare Access verification required.', { status: 401 });
  }

  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'GET' && path === '/') {
    return new Response(renderAdminHtml(identity.email), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (request.method === 'GET' && path === '/admin/api/overview') {
    const [approvedAnt, pendingAnt, pendingMeas, pendingSpecs, recentMeas, countsRes] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id, brand_name, model, category, domain, application, polarization, connector, length_mm, sample_count, defect_count
         FROM antennas WHERE status = 'approved' ORDER BY brand_name ASC, model ASC, length_mm ASC`
      ),
      env.DB.prepare(
        `SELECT * FROM antennas WHERE status = 'pending' ORDER BY created_at DESC LIMIT 100`
      ),
      env.DB.prepare(
        `SELECT m.*, a.brand_name, a.model, a.spec_json, a.median_curve_json, s.points_json
         FROM measurements m
         JOIN antennas a ON a.id = m.antenna_id
         LEFT JOIN measurement_sweeps s ON s.measurement_id = m.id
         WHERE m.status = 'pending'
         ORDER BY m.created_at DESC
         LIMIT 60`
      ),
      env.DB.prepare(
        `SELECT p.*, a.brand_name, a.model
         FROM spec_proposals p JOIN antennas a ON a.id = p.antenna_id
         WHERE p.status = 'pending' ORDER BY p.created_at DESC LIMIT 100`
      ),
      env.DB.prepare(
        `SELECT m.*, a.brand_name, a.model
         FROM measurements m JOIN antennas a ON a.id = m.antenna_id
         ORDER BY m.created_at DESC LIMIT 80`
      ),
      env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM antennas WHERE status = 'approved') AS approvedAntennas,
           (SELECT COUNT(*) FROM antennas WHERE status = 'pending') AS pendingAntennas,
           (SELECT COUNT(*) FROM measurements WHERE status = 'approved') AS approvedMeasurements,
           (SELECT COUNT(*) FROM measurements WHERE status = 'defect') AS defectMeasurements,
           (SELECT COUNT(*) FROM measurements WHERE status = 'pending') AS pendingMeasurements,
           (SELECT COUNT(*) FROM measurements WHERE status = 'rejected') AS rejectedMeasurements,
           (SELECT COUNT(*) FROM spec_proposals WHERE status = 'pending') AS pendingSpecs`
      ),
    ]);

    const formattedPendingMeas = (pendingMeas.results as Array<Record<string, unknown>>).map((row) => {
      let previewPoints: Array<[number, number]> = [];
      try {
        const pts = row.points_json ? (JSON.parse(String(row.points_json)) as CompactPoint[]) : [];
        previewPoints = buildAdminPreviewPoints(pts, 81);
      } catch {
        previewPoints = [];
      }
      let baselinePoints: Array<[number, number]> = [];
      try {
        const med = row.median_curve_json ? (JSON.parse(String(row.median_curve_json)) as MedianCurveSummary) : null;
        if (med?.bins?.length) {
          const step = Math.max(1, Math.floor(med.bins.length / 60));
          baselinePoints = med.bins.filter((_, idx) => idx % step === 0).map((b) => [b.f, b.swrMed]);
        }
      } catch {
        baselinePoints = [];
      }
      const specObj = safeParseJson<SpecCheckInputSpec | null>(row.spec_json, null);
      const specBand =
        specObj?.bandwidth?.minMhz && specObj?.bandwidth?.maxMhz
          ? {
              minHz: specObj.bandwidth.minMhz * 1e6,
              maxHz: specObj.bandwidth.maxMhz * 1e6,
              maxSwr: specObj.bandwidth.specMaxSwr ?? 1.5,
            }
          : null;

      return {
        ...row,
        points_json: undefined,
        median_curve_json: undefined,
        spec_json: undefined,
        spec_check_notes: safeParseJson<string[]>(row.spec_check_notes, []),
        previewPoints,
        baselinePoints,
        specBand,
      };
    });

    return new Response(
      JSON.stringify({
        approvedAntennas: approvedAnt.results,
        pendingAntennas: pendingAnt.results,
        pendingMeasurements: formattedPendingMeas,
        pendingSpecProposals: pendingSpecs.results,
        recentMeasurements: (recentMeas.results as Array<Record<string, unknown>>).map((m) => ({
          ...m,
          spec_check_notes: safeParseJson<string[]>(m.spec_check_notes, []),
        })),
        counts: countsRes.results[0] ?? {},
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    );
  }

  // POST /admin/api/spec-proposals/:id/approve
  const approveSpecMatch = path.match(/^\/admin\/api\/spec-proposals\/([a-zA-Z0-9_-]+)\/approve$/);
  if (request.method === 'POST' && approveSpecMatch) {
    const id = approveSpecMatch[1];
    const row = await env.DB.prepare('SELECT antenna_id, spec_json FROM spec_proposals WHERE id = ?')
      .bind(id)
      .first<{ antenna_id: string; spec_json: string }>();
    if (!row) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    const stmts = [
      env.DB.prepare(`UPDATE spec_proposals SET status = 'approved' WHERE id = ?`).bind(id),
    ];
    if (row.spec_json && row.spec_json !== '{}') {
      stmts.push(
        env.DB.prepare(`UPDATE antennas SET spec_json = ?, updated_at = ? WHERE id = ?`).bind(
          row.spec_json,
          Date.now(),
          row.antenna_id
        )
      );
    }
    await env.DB.batch(stmts);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/spec-proposals/:id/reject
  const rejectSpecMatch = path.match(/^\/admin\/api\/spec-proposals\/([a-zA-Z0-9_-]+)\/reject$/);
  if (request.method === 'POST' && rejectSpecMatch) {
    const id = rejectSpecMatch[1];
    await env.DB.prepare(`UPDATE spec_proposals SET status = 'rejected' WHERE id = ?`).bind(id).run();
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/antennas/:id/approve
  const approveAntMatch = path.match(/^\/admin\/api\/antennas\/([a-zA-Z0-9_-]+)\/approve$/);
  if (request.method === 'POST' && approveAntMatch) {
    const id = approveAntMatch[1];
    await env.DB.batch([
      env.DB.prepare(`UPDATE antennas SET status = 'approved', updated_at = ? WHERE id = ?`).bind(Date.now(), id),
      env.DB.prepare(`UPDATE measurements SET status = 'approved' WHERE antenna_id = ? AND status = 'pending'`).bind(id),
    ]);
    await recomputeAntennaStats(env.DB, id);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/antennas/:id/reject
  const rejectAntMatch = path.match(/^\/admin\/api\/antennas\/([a-zA-Z0-9_-]+)\/reject$/);
  if (request.method === 'POST' && rejectAntMatch) {
    const id = rejectAntMatch[1];
    await env.DB.batch([
      env.DB.prepare(`UPDATE antennas SET status = 'rejected', updated_at = ? WHERE id = ?`).bind(Date.now(), id),
      env.DB.prepare(`UPDATE measurements SET status = 'rejected' WHERE antenna_id = ?`).bind(id),
    ]);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/antennas/:id/merge
  const mergeAntMatch = path.match(/^\/admin\/api\/antennas\/([a-zA-Z0-9_-]+)\/merge$/);
  if (request.method === 'POST' && mergeAntMatch) {
    const id = mergeAntMatch[1];
    const bodyRes = await readBoundedJson(request, 16 * 1024);
    if (!bodyRes.ok) return new Response(JSON.stringify({ error: bodyRes.error }), { status: bodyRes.status });
    const targetId = cleanText(bodyRes.data.targetAntennaId, 80);
    if (!targetId || targetId === id) {
      return new Response(JSON.stringify({ error: 'Invalid targetAntennaId' }), { status: 400 });
    }
    await env.DB.batch([
      env.DB.prepare(`UPDATE measurements SET antenna_id = ?, status = 'approved' WHERE antenna_id = ?`).bind(targetId, id),
      env.DB.prepare(`UPDATE antennas SET status = 'merged', merged_into_id = ?, updated_at = ? WHERE id = ?`).bind(
        targetId,
        Date.now(),
        id
      ),
    ]);
    await recomputeAntennaStats(env.DB, targetId);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/measurements/:id/approve
  const approveMeasMatch = path.match(/^\/admin\/api\/measurements\/([a-zA-Z0-9_-]+)\/approve$/);
  if (request.method === 'POST' && approveMeasMatch) {
    const id = approveMeasMatch[1];
    const row = await env.DB.prepare('SELECT antenna_id FROM measurements WHERE id = ?')
      .bind(id)
      .first<{ antenna_id: string }>();
    if (!row) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    await env.DB.batch([
      env.DB.prepare(`UPDATE measurements SET status = 'approved', moderation_note = NULL WHERE id = ?`).bind(id),
      env.DB.prepare(`UPDATE antennas SET status = 'approved', updated_at = ? WHERE id = ? AND status = 'pending'`).bind(
        Date.now(),
        row.antenna_id
      ),
    ]);
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return new Response(JSON.stringify({ ok: true, status: 'approved' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // POST /admin/api/measurements/:id/defect — valid sweep of a factory-defective / out-of-spec unit
  const defectMeasMatch = path.match(/^\/admin\/api\/measurements\/([a-zA-Z0-9_-]+)\/defect$/);
  if (request.method === 'POST' && defectMeasMatch) {
    const id = defectMeasMatch[1];
    const row = await env.DB.prepare('SELECT antenna_id FROM measurements WHERE id = ?')
      .bind(id)
      .first<{ antenna_id: string }>();
    if (!row) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    let note: string | null = null;
    try {
      const body = (await request.json()) as { moderationNote?: string };
      note = cleanText(body?.moderationNote, 240) || null;
    } catch {
      note = null;
    }
    await env.DB.prepare(`UPDATE measurements SET status = 'defect', moderation_note = COALESCE(?, moderation_note) WHERE id = ?`)
      .bind(note, id)
      .run();
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return new Response(JSON.stringify({ ok: true, status: 'defect' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // POST /admin/api/measurements/:id/reject — bad measurement / uncalibrated / wrong setup (hidden in admin only)
  const rejectMeasMatch = path.match(/^\/admin\/api\/measurements\/([a-zA-Z0-9_-]+)\/reject$/);
  if (request.method === 'POST' && rejectMeasMatch) {
    const id = rejectMeasMatch[1];
    const row = await env.DB.prepare('SELECT antenna_id FROM measurements WHERE id = ?')
      .bind(id)
      .first<{ antenna_id: string }>();
    if (!row) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    let note: string | null = null;
    try {
      const body = (await request.json()) as { moderationNote?: string };
      note = cleanText(body?.moderationNote, 240) || null;
    } catch {
      note = null;
    }
    await env.DB.prepare(`UPDATE measurements SET status = 'rejected', moderation_note = COALESCE(?, moderation_note) WHERE id = ?`)
      .bind(note, id)
      .run();
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return new Response(JSON.stringify({ ok: true, status: 'rejected' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // DELETE /admin/api/measurements/:id
  const delMeasMatch = path.match(/^\/admin\/api\/measurements\/([a-zA-Z0-9_-]+)$/);
  if (request.method === 'DELETE' && delMeasMatch) {
    const id = delMeasMatch[1];
    const row = await env.DB.prepare('SELECT antenna_id FROM measurements WHERE id = ?')
      .bind(id)
      .first<{ antenna_id: string }>();
    if (!row) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    await env.DB.batch([
      env.DB.prepare('DELETE FROM measurement_sweeps WHERE measurement_id = ?').bind(id),
      env.DB.prepare('DELETE FROM measurements WHERE id = ?').bind(id),
    ]);
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  // POST /admin/api/recompute-all
  if (request.method === 'POST' && path === '/admin/api/recompute-all') {
    const rows = await env.DB.prepare(`SELECT id FROM antennas WHERE status = 'approved'`).all<{ id: string }>();
    for (const r of rows.results) {
      await recomputeAntennaStats(env.DB, r.id);
    }
    return new Response(JSON.stringify({ ok: true, recomputed: rows.results.length }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.hostname === 'admin.webvna.app') {
        return await handleAdmin(request, env, url);
      }
      return await handlePublicApi(request, env, url);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ event: 'unhandled_error', path: url.pathname, error: msg }));
      if (msg.includes('daily row write limit') || msg.includes('exceeded D1')) {
        return jsonResponse(
          request,
          { error: 'Community DB temporarily reached its daily write quota. Please try again after 00:00 UTC.' },
          503,
          { 'Retry-After': '3600' }
        );
      }
      return jsonResponse(request, { error: 'Internal server error.' }, 500);
    }
  },
};
