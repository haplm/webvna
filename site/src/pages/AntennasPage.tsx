import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CloudUpload,
  Database,
  Download,
  GitCompareArrows,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';

const API_BASE = 'https://api.webvna.app';
const APP_URL = 'https://app.webvna.app';

interface AntennaItem {
  id: string;
  slug: string;
  brand_name: string;
  model: string;
  category: string;
  target_bands: string[];
  antenna_type: string;
  polarization: string;
  connector: string;
  length_mm: number | null;
  nominal_freq_mhz: number | null;
  sample_count: number;
  grade_a_count: number;
  median_min_swr: number | null;
  median_min_swr_hz: number | null;
  median_bw15_mhz: number | null;
  median_bw20_mhz: number | null;
  updated_at: number;
}

interface MedianCurveBin {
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

interface MedianCurve {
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

interface MeasurementRow {
  id: string;
  vna_model: string;
  cal_quality: string;
  mount_env: string;
  adapter_type: string;
  quality_grade: 'A' | 'B' | 'C';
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

const CATEGORIES: { id: string; label: string }[] = [
  { id: 'all', label: 'All Categories' },
  { id: 'fpv_video', label: 'FPV Video' },
  { id: 'fpv_control', label: 'FPV Control' },
  { id: 'ham', label: 'HAM Radio' },
  { id: 'cb_pmr', label: 'CB 27 MHz / PMR' },
  { id: 'lora_iot', label: 'LoRa / IoT' },
  { id: 'wifi_cell', label: 'Wi-Fi / Cell' },
  { id: 'aviation_sat', label: 'ADS-B / Aviation' },
  { id: 'other', label: 'DIY / Other' },
];

function fmtFreq(hz: number | null | undefined): string {
  if (!hz) return '—';
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(3)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
  return `${(hz / 1e3).toFixed(1)} kHz`;
}

function fmtCal(c: string): string {
  if (c === 'sol_connector') return 'SOL @ Connector';
  if (c === 'sol_vna') return 'SOL @ VNA Port';
  return 'Uncalibrated';
}

function fmtEnv(e: string): string {
  if (e === 'free_space') return 'Free Space';
  if (e === 'mounted') return 'Mounted';
  return 'Handheld';
}

function swrBadgeVariant(swr: number | null): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (swr === null) return 'neutral';
  if (swr <= 1.35) return 'success';
  if (swr <= 1.6) return 'info';
  if (swr <= 2.0) return 'warning';
  return 'error';
}

const MedianCurveChart: React.FC<{ curve: MedianCurve; mode: 'swr' | 'rl' }> = ({ curve, mode }) => {
  const W = 760;
  const H = 260;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const bins = curve.bins;
  if (!bins.length) return null;

  const fMin = bins[0].f;
  const fMax = bins[bins.length - 1].f;
  const fSpan = Math.max(1, fMax - fMin);

  const yMin = mode === 'swr' ? 1.0 : -35;
  const yMax = mode === 'swr' ? 4.0 : 0;

  const mapX = (f: number) => padL + ((f - fMin) / fSpan) * plotW;
  const mapY = (v: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, v));
    return padT + (1 - (clamped - yMin) / (yMax - yMin)) * plotH;
  };

  const medPath = bins
    .map((b, i) => `${i === 0 ? 'M' : 'L'}${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrMed : b.rlMed).toFixed(1)}`)
    .join(' ');

  const upperPts = bins.map(
    (b) => `${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrP75 : b.rlP75).toFixed(1)}`
  );
  const lowerPts = [...bins]
    .reverse()
    .map((b) => `${mapX(b.f).toFixed(1)},${mapY(mode === 'swr' ? b.swrP25 : b.rlP25).toFixed(1)}`);
  const bandPoly = `${upperPts.join(' ')} ${lowerPts.join(' ')}`;

  const yTicks = mode === 'swr' ? [1.0, 1.5, 2.0, 2.5, 3.0, 4.0] : [0, -5, -10, -15, -20, -25, -30, -35];
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => fMin + t * fSpan);

  const accent = mode === 'swr' ? '#38bdf8' : '#34d399';
  const fillBand = mode === 'swr' ? 'rgba(56,189,248,0.18)' : 'rgba(52,211,153,0.18)';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{
        width: '100%',
        height: 'auto',
        borderRadius: 12,
        background: '#090e1a',
        border: '1px solid rgba(148,163,184,0.2)',
        display: 'block',
      }}
      role="img"
      aria-label={mode === 'swr' ? 'Community Median VSWR Chart' : 'Community Median Return Loss Chart'}
    >
      {/* Horizontal grid */}
      {yTicks.map((yt) => {
        const y = mapY(yt);
        const isGuide = (mode === 'swr' && (yt === 1.5 || yt === 2.0)) || (mode === 'rl' && yt === -10);
        return (
          <g key={yt}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke={
                isGuide
                  ? yt === 1.5
                    ? 'rgba(52,211,153,0.45)'
                    : 'rgba(251,191,36,0.45)'
                  : 'rgba(148,163,184,0.14)'
              }
              strokeDasharray={isGuide ? '4 4' : undefined}
            />
            <text x={padL - 8} y={y + 4} textAnchor="end" fontSize={10} fill="#94a3b8" fontFamily="monospace">
              {mode === 'swr' ? yt.toFixed(1) : `${yt}`}
            </text>
          </g>
        );
      })}

      {/* X axis ticks */}
      {xTicks.map((xt, idx) => {
        const x = mapX(xt);
        return (
          <g key={idx}>
            <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="rgba(148,163,184,0.1)" />
            <text x={x} y={H - 12} textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily="monospace">
              {fmtFreq(xt)}
            </text>
          </g>
        );
      })}

      {/* P25-P75 IQR spread ribbon */}
      {curve.sampleCount > 1 && <polygon points={bandPoly} fill={fillBand} />}

      {/* Median curve */}
      <path d={medPath} fill="none" stroke={accent} strokeWidth={2.2} strokeLinejoin="round" />

      {/* Min SWR marker dot */}
      {mode === 'swr' && (
        <g>
          <circle
            cx={mapX(curve.minSwrHz)}
            cy={mapY(curve.minSwr)}
            r={4.5}
            fill="#090e1a"
            stroke="#34d399"
            strokeWidth={2}
          />
          <text
            x={Math.min(W - padR - 80, Math.max(padL + 8, mapX(curve.minSwrHz) + 8))}
            y={Math.max(padT + 14, mapY(curve.minSwr) - 8)}
            fontSize={11}
            fontWeight="700"
            fill="#34d399"
            fontFamily="monospace"
          >
            min {curve.minSwr.toFixed(2)} @ {fmtFreq(curve.minSwrHz)}
          </text>
        </g>
      )}
    </svg>
  );
};

interface AntennasPageProps {
  selectedSlug: string | null;
  onSelectAntenna: (slug: string | null) => void;
}

export const AntennasPage: React.FC<AntennasPageProps> = ({ selectedSlug, onSelectAntenna }) => {
  const [antennas, setAntennas] = useState<AntennaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [onlyMeasured, setOnlyMeasured] = useState(false);

  // Detail state
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    antenna: AntennaItem;
    medianCurve: MedianCurve | null;
    measurements: MeasurementRow[];
  } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}/v1/catalog`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        setAntennas(d.antennas || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedSlug) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    setDetailErr(null);
    fetch(`${API_BASE}/v1/antennas/${encodeURIComponent(selectedSlug)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        setDetail(d);
      })
      .catch((e) => setDetailErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setDetailLoading(false));
  }, [selectedSlug]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return antennas.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (onlyMeasured && a.sample_count === 0) return false;
      if (!q) return true;
      return `${a.brand_name} ${a.model} ${a.polarization} ${a.connector} ${
        a.length_mm ? `${a.length_mm}mm` : ''
      } ${a.target_bands.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [antennas, category, onlyMeasured, query]);

  const totalMeasurements = useMemo(
    () => antennas.reduce((acc, a) => acc + a.sample_count, 0),
    [antennas]
  );
  const measuredModelsCount = useMemo(
    () => antennas.filter((a) => a.sample_count > 0).length,
    [antennas]
  );

  const handleDownloadS1P = async (m: MeasurementRow, antenna: AntennaItem) => {
    setDownloadingId(m.id);
    try {
      const res = await fetch(`${API_BASE}/v1/measurements/${encodeURIComponent(m.id)}/sweep`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Download failed');
      const lines = [
        `! WebVNA Community Antenna Database (CC0 Public Domain)`,
        `! Antenna: ${antenna.brand_name} ${antenna.model} (${antenna.polarization}, ${antenna.connector})`,
        `! VNA: ${m.vna_model} | Grade ${m.quality_grade} | ${fmtCal(m.cal_quality)} | ${fmtEnv(m.mount_env)}`,
        `# Hz S RI R 50`,
        ...(data.points as [number, number, number][]).map(
          ([f, re, im]) => `${Math.round(f)} ${re.toFixed(6)} ${im.toFixed(6)}`
        ),
      ];
      const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${antenna.slug}_${m.id.slice(-6)}.s1p`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  // DETAIL VIEW
  if (selectedSlug) {
    return (
      <main style={{ paddingBlock: '36px 56px' }}>
        <div className="webvna-container">
          <VStack gap={5}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Button
                variant="ghost"
                size="sm"
                label="Back to Antenna Catalog"
                icon={<ArrowLeft size={14} />}
                onClick={() => onSelectAntenna(null)}
              />
              {detail && (
                <HStack gap={2} wrap="wrap">
                  <Button
                    variant="secondary"
                    size="sm"
                    label="Contribute Your Unit"
                    icon={<CloudUpload size={14} />}
                    href={APP_URL}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    label="Compare Against My VNA"
                    icon={<GitCompareArrows size={14} />}
                    href={`${APP_URL}/compare?community=${encodeURIComponent(detail.antenna.slug)}`}
                    endContent={<ArrowRight size={14} />}
                  />
                </HStack>
              )}
            </HStack>

            {detailLoading ? (
              <Card padding={6}>
                <Text type="body" color="secondary">
                  Loading antenna benchmark data…
                </Text>
              </Card>
            ) : detailErr || !detail ? (
              <Banner
                status="error"
                title="Could not load antenna"
                description={detailErr || 'Antenna not found in catalog.'}
              />
            ) : (
              <>
                <VStack gap={2}>
                  <HStack gap={2} wrap="wrap" align="center">
                    <Badge variant="info" label={detail.antenna.brand_name} />
                    <Badge variant="neutral" label={detail.antenna.polarization} />
                    <Badge variant="neutral" label={detail.antenna.connector} />
                    {detail.antenna.length_mm && (
                      <Badge variant="neutral" label={`${detail.antenna.length_mm} mm`} />
                    )}
                    <Badge variant="neutral" label={detail.antenna.antenna_type} />
                    {detail.antenna.sample_count > 0 && (
                      <Badge
                        variant={swrBadgeVariant(detail.antenna.median_min_swr)}
                        label={`n = ${detail.antenna.sample_count} sweeps (${detail.antenna.grade_a_count} Grade A)`}
                      />
                    )}
                  </HStack>
                  <Heading level={1}>
                    {detail.antenna.brand_name} {detail.antenna.model}
                  </Heading>
                  <Text type="supporting" display="block">
                    Target bands: {detail.antenna.target_bands.join(' · ')}
                  </Text>
                </VStack>

                {detail.medianCurve ? (
                  <>
                    <Grid columns={{ minWidth: 180, max: 4 }} gap={3}>
                      <Card padding={4}>
                        <VStack gap={1}>
                          <Text type="label" color="secondary">
                            MEDIAN MIN SWR
                          </Text>
                          <Heading level={2}>{detail.medianCurve.minSwr.toFixed(2)}</Heading>
                          <Text type="supporting">@ {fmtFreq(detail.medianCurve.minSwrHz)}</Text>
                        </VStack>
                      </Card>
                      <Card padding={4}>
                        <VStack gap={1}>
                          <Text type="label" color="secondary">
                            BW (SWR ≤ 1.5)
                          </Text>
                          <Heading level={2}>{detail.medianCurve.bw15Mhz.toFixed(0)} MHz</Heading>
                          <Text type="supporting">Contiguous around dip</Text>
                        </VStack>
                      </Card>
                      <Card padding={4}>
                        <VStack gap={1}>
                          <Text type="label" color="secondary">
                            BW (SWR ≤ 2.0)
                          </Text>
                          <Heading level={2}>{detail.medianCurve.bw20Mhz.toFixed(0)} MHz</Heading>
                          <Text type="supporting">Usable 2:1 bandwidth</Text>
                        </VStack>
                      </Card>
                      <Card padding={4}>
                        <VStack gap={1}>
                          <Text type="label" color="secondary">
                            COMMUNITY SAMPLES
                          </Text>
                          <Heading level={2}>{detail.medianCurve.sampleCount}</Heading>
                          <Text type="supporting">
                            {detail.medianCurve.usedHighGradeOnly
                              ? 'Aggregated from Grade A+B'
                              : `${detail.medianCurve.gradeACount} Grade A`}
                          </Text>
                        </VStack>
                      </Card>
                    </Grid>

                    <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
                      <Card padding={4}>
                        <VStack gap={2}>
                          <HStack justify="between" align="center">
                            <Heading level={3}>Community Median VSWR</Heading>
                            <Text type="supporting">
                              {detail.medianCurve.sampleCount > 1 ? 'Shaded = P25–P75 unit spread' : 'Single verified sweep'}
                            </Text>
                          </HStack>
                          <MedianCurveChart curve={detail.medianCurve} mode="swr" />
                        </VStack>
                      </Card>

                      <Card padding={4}>
                        <VStack gap={2}>
                          <HStack justify="between" align="center">
                            <Heading level={3}>Community Median Return Loss (dB)</Heading>
                            <Text type="supporting">−10 dB ≈ SWR 1.92</Text>
                          </HStack>
                          <MedianCurveChart curve={detail.medianCurve} mode="rl" />
                        </VStack>
                      </Card>
                    </Grid>
                  </>
                ) : (
                  <Banner
                    status="info"
                    title="No community VNA sweeps yet for this model"
                    description="Own this antenna? Measure it in WebVNA and click the purple Share button (or More → Share Sweep to Community DB) to publish the first real-world benchmark."
                    endContent={
                      <Button
                        variant="primary"
                        size="sm"
                        label="Measure in WebVNA"
                        href={APP_URL}
                        endContent={<ArrowRight size={14} />}
                      />
                    }
                  />
                )}

                {detail.measurements.length > 0 && (
                  <VStack gap={3}>
                    <Heading level={2}>Individual Community Measurements ({detail.measurements.length})</Heading>
                    <Table
                      idKey="id"
                      density="compact"
                      data={detail.measurements.map((m) => ({
                        id: m.id,
                        grade: `Grade ${m.quality_grade}`,
                        swr: `${m.min_swr.toFixed(2)} @ ${fmtFreq(m.min_swr_hz)}`,
                        span: `${fmtFreq(m.start_hz)} – ${fmtFreq(m.stop_hz)} (${m.point_count} pts)`,
                        setup: `${fmtCal(m.cal_quality)} · ${fmtEnv(m.mount_env)}`,
                        vna: `${m.vna_model}${m.contributor ? ` · ${m.contributor}` : ''}`,
                        notes: m.notes || '—',
                        raw: m,
                      }))}
                      columns={[
                        { key: 'grade', header: 'Quality' },
                        { key: 'swr', header: 'Min SWR' },
                        { key: 'span', header: 'Sweep Span' },
                        { key: 'setup', header: 'Test Setup' },
                        { key: 'vna', header: 'VNA / Contributor' },
                        { key: 'notes', header: 'Notes' },
                        {
                          key: 'id',
                          header: 'Touchstone',
                          renderCell: (row) => (
                            <Button
                              variant="ghost"
                              size="sm"
                              label={downloadingId === row.id ? 'Saving…' : '.s1p'}
                              icon={<Download size={13} />}
                              onClick={() => void handleDownloadS1P(row.raw, detail.antenna)}
                            />
                          ),
                        },
                      ]}
                    />
                  </VStack>
                )}
              </>
            )}
          </VStack>
        </div>
      </main>
    );
  }

  // CATALOG LIST VIEW
  return (
    <main style={{ paddingBlock: '40px 64px' }}>
      <div className="webvna-container">
        <VStack gap={5}>
          {/* Header */}
          <VStack gap={2}>
            <HStack gap={2} wrap="wrap" align="center">
              <Badge variant="purple" label="Open CC0 RF Benchmarks" />
              <Badge variant="info" label={`${antennas.length} Models`} />
              <Badge variant="success" label={`${totalMeasurements} Community Sweeps`} />
              {measuredModelsCount > 0 && (
                <Badge variant="neutral" label={`${measuredModelsCount} Measured`} />
              )}
            </HStack>
            <Heading level={1}>Community Antenna Database</Heading>
            <Text type="large" color="secondary" display="block">
              Real-world VNA sweeps contributed by LiteVNA-64 &amp; NanoVNA-V2 users. Compare
              real manufacturing variance across units, download Touchstone <CodeInline>.s1p</CodeInline>{' '}
              files, or overlay any community median directly against your own VNA sweep.
            </Text>
          </VStack>

          <Banner
            status="info"
            title="Quality-graded & spam-filtered by architecture"
            description="Every uploaded sweep is automatically sanity-checked (rejecting 50 Ω loads, open ports, and bad calibrations), graded A/B/C by calibration & mount setup, and aggregated into Median + P25–P75 bands."
            endContent={
              <Button
                variant="primary"
                size="sm"
                label="Measure & Contribute"
                icon={<CloudUpload size={14} />}
                href={APP_URL}
              />
            }
          />

          {/* Filters */}
          <Card padding={4}>
            <VStack gap={3}>
              <HStack gap={3} wrap="wrap" align="center" justify="between">
                <div style={{ flex: '1 1 280px', maxWidth: 460 }}>
                  <TextInput
                    label="Search antennas"
                    isLabelHidden
                    type="search"
                    size="sm"
                    placeholder="Search brand, model, band, connector (e.g. Momoda, TrueRC, SRH771, 868)..."
                    startIcon={<Search size={14} />}
                    hasClear
                    value={query}
                    onChange={(val) => setQuery(val)}
                  />
                </div>
                <HStack gap={2} wrap="wrap">
                  <Button
                    variant={onlyMeasured ? 'primary' : 'secondary'}
                    size="sm"
                    label={onlyMeasured ? 'Showing Measured Only' : 'Filter: Measured Only'}
                    icon={<ShieldCheck size={14} />}
                    onClick={() => setOnlyMeasured((v) => !v)}
                  />
                </HStack>
              </HStack>

              <HStack gap={2} wrap="wrap">
                {CATEGORIES.map((c) => (
                  <Button
                    key={c.id}
                    variant={category === c.id ? 'primary' : 'ghost'}
                    size="sm"
                    label={c.label}
                    onClick={() => setCategory(c.id)}
                  />
                ))}
              </HStack>
            </VStack>
          </Card>

          <Divider />

          {error ? (
            <Banner status="error" title="Failed to load catalog" description={error} />
          ) : loading ? (
            <Card padding={6}>
              <Text type="body" color="secondary">
                Loading community antenna database…
              </Text>
            </Card>
          ) : filtered.length === 0 ? (
            <Card padding={6}>
              <VStack gap={2} align="center">
                <Database size={24} />
                <Text type="body">No antennas match your current filter.</Text>
                <Button
                  variant="secondary"
                  size="sm"
                  label="Reset Filters"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                    setOnlyMeasured(false);
                  }}
                />
              </VStack>
            </Card>
          ) : (
            <Grid columns={{ minWidth: 310, max: 3 }} gap={4}>
              {filtered.map((a) => (
                <Card key={a.id} padding={4}>
                  <VStack gap={3} height="100%" justify="between">
                    <VStack gap={2}>
                      <HStack justify="between" align="center" gap={2}>
                        <Badge variant="info" label={a.brand_name} />
                        <HStack gap={1}>
                          <Badge variant="neutral" label={a.polarization} />
                          <Badge variant="neutral" label={a.connector} />
                          {a.length_mm && <Badge variant="neutral" label={`${a.length_mm}mm`} />}
                        </HStack>
                      </HStack>
                      <Heading level={3}>{a.model}</Heading>
                      <Text type="supporting" display="block">
                        {a.target_bands.join(' · ')}
                      </Text>

                      {a.sample_count > 0 ? (
                        <HStack gap={2} wrap="wrap" align="center" paddingBlockStart={1}>
                          <Badge
                            variant={swrBadgeVariant(a.median_min_swr)}
                            label={`Med SWR ${a.median_min_swr?.toFixed(2)} @ ${fmtFreq(a.median_min_swr_hz)}`}
                          />
                          <Badge variant="neutral" label={`n=${a.sample_count}`} />
                        </HStack>
                      ) : (
                        <Text type="supporting" color="secondary">
                          0 community sweeps yet — be the first to contribute!
                        </Text>
                      )}
                    </VStack>

                    <HStack gap={2} wrap="wrap">
                      <Button
                        variant={a.sample_count > 0 ? 'primary' : 'secondary'}
                        size="sm"
                        label={a.sample_count > 0 ? 'View Curves' : 'Details'}
                        endContent={<ArrowRight size={14} />}
                        onClick={() => onSelectAntenna(a.slug)}
                      />
                      {a.sample_count > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          label="Compare"
                          icon={<GitCompareArrows size={14} />}
                          href={`${APP_URL}/compare?community=${encodeURIComponent(a.slug)}`}
                        />
                      )}
                    </HStack>
                  </VStack>
                </Card>
              ))}
            </Grid>
          )}
        </VStack>
      </div>
    </main>
  );
};

const CodeInline: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.9em' }}>{children}</code>
);
