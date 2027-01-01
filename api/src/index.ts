import { verifyCloudflareAccessJwt } from './access';
import { renderAdminHtml } from './adminHtml';
import {
  buildMedianCurve,
  validateAndGradeSweep,
  type AdapterType,
  type CalQuality,
  type CompactPoint,
  type MountEnv,
  type QualityGrade,
} from './rf';

export interface Env {
  DB: D1Database;
  TURNSTILE_SITEKEY: string;
  TURNSTILE_HOSTNAMES: string;
  TURNSTILE_SECRET?: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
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
const VALID_CONNECTORS = new Set(['SMA', 'RP-SMA', 'uFL', 'MMCX', 'BNC', 'N-Type', 'PL-259', 'TNC', 'other']);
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
  const rows = await db
    .prepare(
      `SELECT m.quality_grade, s.points_json
       FROM measurements m
       JOIN measurement_sweeps s ON s.measurement_id = m.id
       WHERE m.antenna_id = ? AND m.status = 'approved'
       ORDER BY m.created_at DESC
       LIMIT 200`
    )
    .bind(antennaId)
    .all<{ quality_grade: QualityGrade; points_json: string }>();

  const sweeps: Array<{ grade: QualityGrade; points: CompactPoint[] }> = [];
  for (const r of rows.results) {
    try {
      const pts = JSON.parse(r.points_json) as CompactPoint[];
      if (Array.isArray(pts) && pts.length >= 2) {
        sweeps.push({ grade: r.quality_grade, points: pts });
      }
    } catch {
      // skip corrupted row
    }
  }

  const now = Date.now();
  const summary = buildMedianCurve(sweeps);
  if (!summary) {
    await db
      .prepare(
        `UPDATE antennas
         SET sample_count = 0, grade_a_count = 0,
             median_min_swr = NULL, median_min_swr_hz = NULL,
             median_bw15_mhz = NULL, median_bw20_mhz = NULL,
             median_curve_json = NULL, updated_at = ?
         WHERE id = ?`
      )
      .bind(now, antennaId)
      .run();
    return;
  }

  await db
    .prepare(
      `UPDATE antennas
       SET sample_count = ?, grade_a_count = ?,
           median_min_swr = ?, median_min_swr_hz = ?,
           median_bw15_mhz = ?, median_bw20_mhz = ?,
           median_curve_json = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      summary.sampleCount,
      summary.gradeACount,
      summary.minSwr,
      summary.minSwrHz,
      summary.bw15Mhz,
      summary.bw20Mhz,
      JSON.stringify(summary),
      now,
      antennaId
    )
    .run();
}

async function handlePublicApi(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // CORS preflight
  if (request.method === 'OPTIONS') {
    const origin = corsOrigin(request);
    if (!origin) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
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
    const connector = url.searchParams.get('connector') || '';
    const polarization = url.searchParams.get('polarization') || '';
    const q = cleanText(url.searchParams.get('q') || '', 80).toLowerCase();
    const onlyMeasured = url.searchParams.get('only_measured') === '1';

    const [brandsRes, antennasRes] = await env.DB.batch([
      env.DB.prepare('SELECT id, slug, name FROM brands ORDER BY name ASC'),
      env.DB.prepare(
        `SELECT id, slug, brand_id, brand_name, model, category, target_bands,
                antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
                sample_count, grade_a_count, median_min_swr, median_min_swr_hz,
                median_bw15_mhz, median_bw20_mhz, updated_at
         FROM antennas
         WHERE status = 'approved'
         ORDER BY sample_count DESC, brand_name ASC, model ASC, length_mm ASC`
      ),
    ]);

    let antennas = antennasRes.results as Array<Record<string, unknown>>;
    if (category && VALID_CATEGORIES.has(category)) {
      antennas = antennas.filter((a) => a.category === category);
    }
    if (connector && VALID_CONNECTORS.has(connector)) {
      antennas = antennas.filter((a) => a.connector === connector);
    }
    if (polarization && VALID_POLARIZATIONS.has(polarization)) {
      antennas = antennas.filter((a) => a.polarization === polarization);
    }
    if (onlyMeasured) {
      antennas = antennas.filter((a) => Number(a.sample_count) > 0);
    }
    if (q) {
      antennas = antennas.filter((a) =>
        `${a.brand_name} ${a.model} ${a.target_bands} ${a.connector} ${a.polarization} ${a.antenna_type} ${
          a.length_mm ? `${a.length_mm}mm` : ''
        }`
          .toLowerCase()
          .includes(q)
      );
    }

    const formatted = antennas.map((a) => ({
      ...a,
      target_bands: (() => {
        try {
          return JSON.parse(String(a.target_bands || '[]'));
        } catch {
          return [];
        }
      })(),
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
              antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
              status, merged_into_id, sample_count, grade_a_count,
              median_min_swr, median_min_swr_hz, median_bw15_mhz, median_bw20_mhz,
              median_curve_json, updated_at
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
                antenna_type, polarization, connector, length_mm, nominal_freq_mhz,
                status, sample_count, grade_a_count,
                median_min_swr, median_min_swr_hz, median_bw15_mhz, median_bw20_mhz,
                median_curve_json, updated_at
         FROM antennas WHERE id = ?`
      )
        .bind(antenna.merged_into_id)
        .first<Record<string, unknown>>();
    }
    if (!antenna || antenna.status !== 'approved') {
      return jsonResponse(request, { error: 'Antenna not found.' }, 404);
    }

    const measRes = await env.DB.prepare(
      `SELECT id, vna_model, vna_firmware, cal_quality, mount_env, adapter_type,
              quality_grade, quality_notes, contributor, notes,
              start_hz, stop_hz, point_count, min_swr, min_swr_hz, best_rl_db,
              bw15_mhz, bw20_mhz, created_at
       FROM measurements
       WHERE antenna_id = ? AND status = 'approved'
       ORDER BY created_at DESC
       LIMIT 100`
    )
      .bind(antenna.id)
      .all<Record<string, unknown>>();

    const medianCurve = antenna.median_curve_json
      ? JSON.parse(String(antenna.median_curve_json))
      : null;

    return jsonResponse(
      request,
      {
        antenna: {
          ...antenna,
          target_bands: JSON.parse(String(antenna.target_bands || '[]')),
          median_curve_json: undefined,
        },
        medianCurve,
        measurements: measRes.results.map((m) => ({
          ...m,
          quality_notes: (() => {
            try {
              return JSON.parse(String(m.quality_notes || '[]'));
            } catch {
              return [];
            }
          })(),
        })),
      },
      200,
      { 'Cache-Control': 'public, max-age=30' }
    );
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
       WHERE m.id = ? AND m.status = 'approved'`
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

    const now = Date.now();
    let antennaId = cleanText(body.antennaId, 80);
    let measurementStatus: 'approved' | 'pending' = 'approved';
    let isNewModel = false;

    if (antennaId) {
      // Submitting to an existing canonical antenna model
      const existing = await env.DB.prepare('SELECT id, status, merged_into_id FROM antennas WHERE id = ?')
        .bind(antennaId)
        .first<{ id: string; status: string; merged_into_id: string | null }>();
      if (!existing) {
        return jsonResponse(request, { error: 'Selected antenna model does not exist.' }, 404);
      }
      if (existing.status === 'merged' && existing.merged_into_id) {
        antennaId = existing.merged_into_id;
      } else if (existing.status !== 'approved') {
        measurementStatus = 'pending';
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
      const targetBandsJson = JSON.stringify(rawBands.length ? rawBands : ['Custom / General']);
      const nominalMhz = Math.round((validated.minSwrHz / 1e6) * 10) / 10;

      await env.DB.prepare(
        `INSERT INTO antennas (
          id, slug, brand_id, brand_name, model, category, target_bands,
          antenna_type, polarization, connector, length_mm, nominal_freq_mhz, status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
        .bind(
          antennaId,
          slug,
          brandRow.id,
          brandRow.name,
          model,
          category,
          targetBandsJson,
          antennaType,
          polarization,
          connector,
          lengthMm,
          nominalMhz,
          now,
          now
        )
        .run();

      measurementStatus = 'pending';
      isNewModel = true;
    }

    const measurementId = `m_${crypto.randomUUID().slice(0, 16)}`;

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO measurements (
          id, antenna_id, status, vna_model, vna_firmware,
          cal_quality, mount_env, adapter_type, quality_grade, quality_notes,
          contributor, notes, start_hz, stop_hz, point_count,
          min_swr, min_swr_hz, best_rl_db, bw15_mhz, bw20_mhz,
          sweep_sha256, submitter_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        now
      ),
      env.DB.prepare('INSERT INTO measurement_sweeps (measurement_id, points_json) VALUES (?, ?)').bind(
        measurementId,
        compactJson
      ),
    ]);

    if (measurementStatus === 'approved') {
      await recomputeAntennaStats(env.DB, antennaId);
    }

    return jsonResponse(
      request,
      {
        ok: true,
        measurementId,
        antennaId,
        status: measurementStatus,
        isNewModel,
        qualityGrade: validated.qualityGrade,
        qualityNotes: validated.qualityNotes,
        minSwr: validated.minSwr,
        minSwrHz: validated.minSwrHz,
        message: isNewModel
          ? 'Submitted! Your proposed new antenna model is queued for quick moderation review.'
          : `Published! Your Grade ${validated.qualityGrade} sweep is live and included in the community median.`,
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
    const [approvedAnt, pendingAnt, pendingMeas, recentMeas, countsRes] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id, brand_name, model, category, polarization, connector, length_mm, sample_count
         FROM antennas WHERE status = 'approved' ORDER BY brand_name ASC, model ASC, length_mm ASC`
      ),
      env.DB.prepare(
        `SELECT * FROM antennas WHERE status = 'pending' ORDER BY created_at DESC LIMIT 100`
      ),
      env.DB.prepare(
        `SELECT m.*, a.brand_name, a.model
         FROM measurements m JOIN antennas a ON a.id = m.antenna_id
         WHERE m.status = 'pending' ORDER BY m.created_at DESC LIMIT 100`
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
           (SELECT COUNT(*) FROM measurements WHERE status = 'pending') AS pendingMeasurements`
      ),
    ]);

    return new Response(
      JSON.stringify({
        approvedAntennas: approvedAnt.results,
        pendingAntennas: pendingAnt.results,
        pendingMeasurements: pendingMeas.results,
        recentMeasurements: recentMeas.results,
        counts: countsRes.results[0] ?? {},
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    );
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
      env.DB.prepare(`UPDATE measurements SET status = 'approved' WHERE id = ?`).bind(id),
      env.DB.prepare(`UPDATE antennas SET status = 'approved', updated_at = ? WHERE id = ? AND status = 'pending'`).bind(
        Date.now(),
        row.antenna_id
      ),
    ]);
    await recomputeAntennaStats(env.DB, row.antenna_id);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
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
