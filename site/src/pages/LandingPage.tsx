import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { useClipboard } from '@astryxdesign/core/hooks';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { HardwareStatusText } from '../components/HardwareStatus';
import { SITE_MCP_URL, SiteAiHelpButton } from '../components/SiteAiHelpButton';
import {
  HARDWARE_FAMILIES,
  HARDWARE_MATRIX,
  HARDWARE_STATUS_MEANING,
} from '../data/hardware';

const APP_URL = 'https://app.webvna.app';
const API_BASE = 'https://api.webvna.app';
const GITHUB_URL = 'https://github.com/haplm/webvna';
const ISSUES_URL = 'https://github.com/haplm/webvna/issues/new/choose';

/** Width of the text column every band shares. */
const CONTENT_WIDTH = 1200;
/** Longest comfortable line for a lead paragraph. */
const LEAD_WIDTH = 720;

interface LandingPageProps {
  onOpenDocs: (sectionId?: string) => void;
  onOpenAntennas: (slug?: string | null) => void;
}

type Pillar = 'app' | 'db' | 'ai';

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const PILLARS: { key: Pillar; no: string; href: string; title: string; desc: string }[] = [
  {
    key: 'app',
    no: '01',
    href: '#web-app',
    title: 'Modern web app',
    desc: 'Web Serial over USB-C. Installs as an offline PWA. Your sweeps stay in the browser.',
  },
  {
    key: 'db',
    no: '02',
    href: '#antenna-db',
    title: 'Curated antenna database',
    desc: 'Reviewed community sweeps, calibration grades and factory-defect tracking. CC0 open data.',
  },
  {
    key: 'ai',
    no: '03',
    href: '#ai',
    title: 'AI-first',
    desc: 'A public MCP server, LLM-ready summaries and a browser bridge. Paste one line into your agent.',
  },
];

const SKIPPED = ['desktop drivers', 'Python environments', 'wireless bridge kits', 'sign-up forms'];

const STEPS = [
  { no: '01', title: 'Plug in USB-C', desc: `${HARDWARE_FAMILIES}, straight into your computer.` },
  {
    no: '02',
    title: 'Click Connect',
    desc: 'V2 binary or ASCII shell, detected automatically. No settings to pick.',
  },
  {
    no: '03',
    title: 'Sweep',
    desc: 'Up to 1001 points on a live Smith chart, VSWR, return loss and S21.',
  },
];

const WORKSPACES = [
  {
    docId: 'analyzer',
    name: 'Analyzer',
    desc: 'Live Smith chart, VSWR, return loss and S21 with drag-to-zoom resweep.',
  },
  {
    docId: 'library',
    name: 'Library',
    desc: 'A page per antenna with unit health, realized gain and polar patterns.',
  },
  {
    docId: 'compare',
    name: 'Compare',
    desc: 'Overlay units, rank VTX and VRX picks, pair TX + RX per channel.',
  },
  {
    docId: 'tune',
    name: 'Live Tune',
    desc: 'Trim advice plus audio pitch feedback, so you can tune hands-free.',
  },
  {
    docId: 'cable',
    name: 'Cable & TDR',
    desc: 'Find cable faults to about 1.8 cm, measure loss, solve unknown Z₀.',
  },
  {
    docId: 'filter',
    name: 'Filter & Choke',
    desc: 'Detect filter topology, −3 dB cutoffs, Q and choke impedance.',
  },
];

const DB_PRINCIPLES = [
  {
    title: 'Reviewed before it is public',
    desc: 'Every submission goes through curator review with a curve preview. Bad setups are rejected privately.',
  },
  {
    title: 'Factory defects tracked, not averaged in',
    desc: 'Out-of-spec units stay out of the healthy median and count toward a QC defect rate per model.',
  },
  {
    title: 'Subvariants on one chart',
    desc: 'Overlay stalk lengths (60 / 100 / 150 mm), connectors and RHCP / LHCP.',
  },
  {
    title: 'Yours to edit, without an account',
    desc: 'A private manage token kept in your browser lets you edit notes or unpublish at any time.',
  },
];

const AI_PROMPT = `Connect to WebVNA at ${SITE_MCP_URL} and tell me what you can help me with, or recommend the best 5.8 GHz antennas with low factory defect rates.`;

const MCP_TOOLS = [
  { name: 'search_antennas', desc: 'Find models by band, application, polarization or connector' },
  { name: 'get_antenna_detail', desc: 'Specs, healthy median curve, subvariants, QC defect rate' },
  { name: 'compare_antennas', desc: 'Two to eight models side by side over a frequency range' },
  { name: 'recommend_setup', desc: 'Top VTX, VRX or HAM picks for a band' },
  { name: 'get_spec_research_prompt', desc: 'An anti-hallucination prompt for researching RF specs' },
];

const AI_WAYS_IN: { title: string; how: string; desc: string; ready: boolean }[] = [
  {
    title: 'The public antenna database',
    how: 'Remote MCP · api.webvna.app/mcp',
    desc: 'Any MCP client, zero API keys. Curated medians, subvariants, realized gain and QC warnings.',
    ready: true,
  },
  {
    title: 'Your private antenna drawer',
    how: 'Copy AI Summary · about 3 KB of JSON',
    desc: 'Your sweeps stay local. Paste a compact digest into any chat, then apply specs back with Paste AI JSON.',
    ready: true,
  },
  {
    title: 'The live browser tab',
    how: 'window.__webvna · WebMCP',
    desc: 'In-browser agents get direct read and write access to the active tab and the live sweep.',
    ready: false,
  },
];

/** Ready-made prompts behind the secondary "More prompts" button. */
const MORE_PROMPTS = [
  {
    id: 'explore',
    label: 'Connect & Explore',
    prompt: `Connect to the public WebVNA MCP server at ${SITE_MCP_URL} (no API key needed — if it's not connected yet, add it or tell me how in 1 step).

Once connected, tell me what you can help me with using WebVNA's real VNA antenna measurements, specs, and QC defect database — and ask me what radio/FPV band I'm working on.`,
  },
  {
    id: 'pick-fpv',
    label: 'Pick Best Antennas',
    prompt: `Connect to WebVNA at ${SITE_MCP_URL} (add it if not connected yet) and recommend the best measured 5.8 GHz RHCP FPV antennas for VTX (drone) and VRX (goggles). Compare their realized gain, bandwidth, and warn me about any models with factory QC defects.`,
  },
  {
    id: 'check-defect',
    label: 'Check If My Unit Is Defective',
    prompt: `Connect to WebVNA at ${SITE_MCP_URL} (add it if not connected yet). I measured my <enter antenna model> on a VNA and got min SWR <X.XX> @ <XXXX> MHz. Compare it against the community median and manufacturer spec — is my unit healthy or a factory defect?`,
  },
];

/* ------------------------------------------------------------------ */
/* Live catalog figures                                                */
/* ------------------------------------------------------------------ */

type CatalogRow = {
  slug: string;
  name: string;
  polarization: string;
  gain: string;
  swr: string;
  bandwidth: string;
  sweeps: string;
};

interface CatalogSnapshot {
  models: number;
  brands: number;
  rows: CatalogRow[];
}

/**
 * What the page shows until the API answers, and if it never does.
 * Taken from GET /v1/catalog on 2027-01-02. Rows without a slug render as plain text.
 */
const CATALOG_FALLBACK: CatalogSnapshot = {
  models: 169,
  brands: 53,
  rows: [
    {
      slug: 'foxeer-lollipop-4-plus-rhcp-sma',
      name: 'Foxeer Lollipop 4+',
      polarization: 'RHCP · SMA',
      gain: '2.6 dBi',
      swr: '1.23',
      bandwidth: '386 MHz',
      sweeps: '4',
    },
    {
      slug: '',
      name: 'GEPRC Momoda 2 4.9G-6G',
      polarization: 'LHCP · SMA',
      gain: '3.55 dBi',
      swr: '1.22',
      bandwidth: '870 MHz',
      sweeps: '3',
    },
    {
      slug: '',
      name: 'Flywoo LDS 5.8GHz',
      polarization: 'LHCP · SMA',
      gain: '1.8 dBic',
      swr: '1.09',
      bandwidth: '185 MHz',
      sweeps: '2',
    },
    {
      slug: '',
      name: 'TBS Triumph Pro',
      polarization: 'RHCP · SMA',
      gain: '1.6 dBic',
      swr: '1.09',
      bandwidth: '236 MHz',
      sweeps: '1',
    },
    {
      slug: '',
      name: 'VAS MadMushroom V2 5.8',
      polarization: 'RHCP · SMA',
      gain: '1.35 dBic',
      swr: '1.13',
      bandwidth: '503 MHz',
      sweeps: '1',
    },
    {
      slug: '',
      name: 'TrueRC Singularity 5.8',
      polarization: 'RHCP · SMA',
      gain: '1.9 dBic',
      swr: '1.44',
      bandwidth: '43 MHz',
      sweeps: '1',
    },
  ],
};

interface CatalogApiAntenna {
  slug: string;
  brand_name: string;
  model: string;
  polarization: string;
  connector: string;
  sample_count: number;
  median_min_swr: number | null;
  median_bw15_mhz: number | null;
  spec?: { gain?: { value?: number | null; unit?: string } } | null;
}

function toSnapshot(payload: unknown): CatalogSnapshot | null {
  const data = payload as { brands?: unknown[]; antennas?: CatalogApiAntenna[] } | null;
  if (!data || !Array.isArray(data.antennas) || data.antennas.length === 0) return null;

  const measured = data.antennas
    // Measured, and a model a reader could buy: home-built one-offs stay on the database page.
    .filter((a) => a.sample_count > 0 && a.median_min_swr != null && !/^diy\b/i.test(a.brand_name))
    .sort(
      (a, b) =>
        b.sample_count - a.sample_count || (a.median_min_swr ?? 0) - (b.median_min_swr ?? 0),
    )
    .slice(0, 6);
  if (measured.length === 0) return null;

  return {
    models: data.antennas.length,
    brands: Array.isArray(data.brands) ? data.brands.length : CATALOG_FALLBACK.brands,
    rows: measured.map((a) => {
      const gain = a.spec?.gain;
      return {
        slug: a.slug,
        name: `${a.brand_name} ${a.model}`,
        polarization: `${a.polarization} · ${a.connector}`,
        gain: gain?.value != null ? `${gain.value} ${gain.unit ?? 'dBi'}` : '—',
        swr: (a.median_min_swr ?? 0).toFixed(2),
        bandwidth: a.median_bw15_mhz != null ? `${Math.round(a.median_bw15_mhz)} MHz` : '—',
        sweeps: String(a.sample_count),
      };
    }),
  };
}

/** Catalog counts and the most-measured models, refreshed from the public API. */
function useCatalogSnapshot(): CatalogSnapshot {
  const [snapshot, setSnapshot] = useState<CatalogSnapshot>(CATALOG_FALLBACK);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_BASE}/v1/catalog`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((payload) => {
        const next = toSnapshot(payload);
        if (next) setSnapshot(next);
      })
      .catch(() => {
        // Offline or the API is down: the bundled snapshot stays on screen.
      });
    return () => ctrl.abort();
  }, []);

  return snapshot;
}

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

/** Follow an in-site link without a page load, but leave new-tab clicks to the browser. */
function inSite(e: React.MouseEvent, go: () => void) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
    return;
  }
  e.preventDefault();
  go();
}

/** A full-width band with its content centred on the shared column. */
function Band({
  id,
  variant,
  children,
}: {
  id?: string;
  variant: 'page' | 'page-band' | 'page-grid' | 'page-footer';
  children: React.ReactNode;
}) {
  return (
    <Section id={id} variant={variant}>
      <HStack hAlign="center">
        <VStack gap={10} width="100%" maxWidth={CONTENT_WIDTH}>
          {children}
        </VStack>
      </HStack>
    </Section>
  );
}

function ChapterHead({
  eyebrow,
  color,
  title,
  lead,
  titleType = 'display-2',
}: {
  eyebrow: string;
  color: Pillar | 'muted';
  title: string;
  lead?: string;
  titleType?: 'display-2' | 'display-3';
}) {
  return (
    <VStack gap={4}>
      <Text type="eyebrow" color={color}>
        {eyebrow}
      </Text>
      <Heading level={2} type={titleType} textWrap="balance">
        {title}
      </Heading>
      {lead && (
        <VStack maxWidth={LEAD_WIDTH}>
          <Text as="p" type="lead" color="secondary" textWrap="pretty">
            {lead}
          </Text>
        </VStack>
      )}
    </VStack>
  );
}

/** One row in a ruled list of points: title, optional side note, supporting text. */
function Point({
  title,
  aside,
  children,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <VStack gap={0}>
      <Divider />
      <VStack gap={1.5} paddingBlock={5}>
        <HStack gap={4} justify="between" align="center" wrap="wrap">
          {title}
          {aside}
        </HStack>
        {children}
      </VStack>
    </VStack>
  );
}

/* Chart inks. SVG presentation attributes cannot read CSS variables, styles can. */
const INK = {
  rule: { stroke: 'var(--color-border)' },
  label: { fill: 'var(--webvna-muted)', fontFamily: 'var(--font-family-code)' },
  bandLabel: { fill: 'var(--webvna-db)', fontFamily: 'var(--font-family-code)' },
  band: { fill: 'var(--webvna-db)', fillOpacity: 0.07 },
  median: { stroke: 'var(--webvna-db)' },
  unit: { stroke: 'var(--webvna-app)' },
  unitDot: { fill: 'var(--webvna-app)', stroke: 'var(--color-background-surface)' },
  defect: { stroke: 'var(--webvna-caution)' },
};

const UNIT_MARKERS: [number, number][] = [
  [116.8, 169.2],
  [180.5, 189.3],
  [241.2, 211.2],
  [305, 224],
  [367.7, 220.2],
  [424.4, 201.5],
  [480.1, 170],
];

/** Schematic of the core idea: your unit against the healthy median and a defective one. */
function VswrSchematic() {
  return (
    <Card padding={0} variant="panel">
      <HStack gap={4} justify="between" align="center" wrap="wrap" paddingInline={4} paddingBlock={3}>
        <Text type="mono-sm" color="secondary">
          VSWR · your unit vs. the community
        </Text>
        <Text type="mono-sm" color="muted">
          schematic
        </Text>
      </HStack>
      <Divider />
      <svg
        className="webvna-media"
        viewBox="0 0 560 300"
        role="img"
        aria-label="Schematic VSWR chart: your unit follows the healthy community median inside the band, while an out-of-spec unit resonates off frequency"
      >
        <rect x="170" y="20" width="230" height="250" style={INK.band} />
        <line x1="44" y1="250" x2="540" y2="250" strokeWidth="1" style={INK.rule} />
        {[180, 110, 40].map((y) => (
          <line
            key={y}
            x1="44"
            y1={y}
            x2="540"
            y2={y}
            strokeWidth="1"
            strokeDasharray="4 5"
            style={INK.rule}
          />
        ))}
        {(
          [
            [254, '1.0'],
            [184, '1.5'],
            [114, '2.0'],
            [44, '2.5'],
          ] as const
        ).map(([y, label]) => (
          <text key={label} x="12" y={y} fontSize="11" style={INK.label}>
            {label}
          </text>
        ))}
        <text x="285" y="36" textAnchor="middle" fontSize="11" style={INK.bandLabel}>
          target band
        </text>
        <path
          d="M44 70C110 90 150 170 215 185S330 120 540 30"
          fill="none"
          strokeWidth="2"
          strokeDasharray="6 6"
          style={INK.defect}
        />
        <path
          d="M44 150C140 150 200 226 290 232S450 200 540 140"
          fill="none"
          strokeWidth="2.5"
          style={INK.median}
        />
        <path
          d="M44 162C150 158 215 218 305 224S455 190 540 128"
          fill="none"
          strokeWidth="2.5"
          style={INK.unit}
        />
        {UNIT_MARKERS.map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r="4" strokeWidth="1.5" style={INK.unitDot} />
        ))}
      </svg>
      <Divider />
      <HStack gap={5} wrap="wrap" paddingInline={4} paddingBlock={3}>
        <Text type="mono-sm" color="db">
          — healthy median
        </Text>
        <Text type="mono-sm" color="app">
          ●—● your unit
        </Text>
        <Text type="mono-sm" color="caution">
          - - out-of-spec unit
        </Text>
      </HStack>
    </Card>
  );
}

/** The one-line prompt with its copy button, and the tools it unlocks. */
function AgentPromptPanel() {
  const { copy, isCopied } = useClipboard({ announce: 'Prompt copied' });

  return (
    <Card padding={0} variant="ai">
      <HStack
        gap={4}
        justify="between"
        align="center"
        wrap="wrap"
        paddingInlineStart={4}
        paddingInlineEnd={2}
        paddingBlock={2}
      >
        <Text type="eyebrow" color="secondary">
          Paste into your AI assistant
        </Text>
        <Button
          variant="ai"
          size="md"
          label={isCopied ? 'Copied' : 'Copy prompt'}
          icon={isCopied ? <Check size={16} /> : <Copy size={16} />}
          onClick={() => void copy(AI_PROMPT)}
        />
      </HStack>
      <Divider />
      <VStack padding={4}>
        <Text as="p" type="mono">
          Connect to WebVNA at{' '}
          <Text type="mono" color="ai">
            {SITE_MCP_URL}
          </Text>{' '}
          and tell me what you can help me with, or recommend the best 5.8 GHz antennas with low
          factory defect rates.
        </Text>
      </VStack>
      <Divider />
      <VStack gap={0} paddingInline={4} paddingBlockStart={4} paddingBlockEnd={2}>
        <Text type="eyebrow" color="muted">
          Tools your agent gets
        </Text>
        <VStack gap={0} paddingBlockStart={2}>
          {MCP_TOOLS.map((tool, i) => (
            <VStack key={tool.name} gap={0}>
              {i > 0 && <Divider />}
              <Grid columns={{ minWidth: 200, max: 2 }} columnGap={4} rowGap={0.5}>
                <VStack paddingBlockStart={2}>
                  <Text type="mono-sm" color="ai">
                    {tool.name}
                  </Text>
                </VStack>
                <VStack paddingBlock={2}>
                  <Text type="supporting" color="secondary">
                    {tool.desc}
                  </Text>
                </VStack>
              </Grid>
            </VStack>
          ))}
        </VStack>
      </VStack>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenDocs, onOpenAntennas }) => {
  const catalog = useCatalogSnapshot();

  const readouts = [
    { figure: String(catalog.models), label: 'antenna models in the curated catalog' },
    { figure: String(catalog.brands), label: 'brands across FPV, HAM, CB / PMR and LoRa' },
    { figure: 'A·B·C', label: 'calibration grade on every sweep' },
    { figure: 'CC0', label: 'open data, no account to contribute' },
  ];

  return (
    <VStack as="main" gap={0}>
      {/* Hero */}
      <Band id="top" variant="page-grid">
        <VStack gap={6}>
          <Text type="eyebrow" color="app">
            Vector network analyzer · Antenna lab · Free
          </Text>
          <Heading level={1} type="display-1" textWrap="balance">
            The antenna lab that lives in a browser tab.
          </Heading>
          <VStack maxWidth={LEAD_WIDTH}>
            <Text as="p" type="lead" color="secondary" textWrap="pretty">
              Plug a LiteVNA or NanoVNA into USB-C and start measuring. There is nothing to install.
              Check your unit against a curated antenna database, and hand the research to your AI
              agent.
            </Text>
          </VStack>
          <HStack gap={5} align="center" wrap="wrap">
            <Button
              variant="primary"
              size="lg"
              label="Launch WebVNA"
              href={APP_URL}
              endContent={<ArrowRight size={18} />}
            />
            <Link
              href="/docs/overview"
              type="large"
              weight="medium"
              onClick={(e) => inSite(e, () => onOpenDocs('overview'))}
            >
              Read the manual
            </Link>
            <Text type="mono-sm" color="muted">
              Chrome · Edge · Brave · Arc. No account.
            </Text>
          </HStack>
        </VStack>

        <Grid columns={{ minWidth: 280, max: 3 }} gap={8}>
          {PILLARS.map((pillar) => (
            <VStack key={pillar.key} gap={0}>
              <Divider variant={pillar.key} />
              <VStack gap={2} paddingBlockStart={4}>
                <Text type="eyebrow" color={pillar.key}>
                  {pillar.no}
                </Text>
                <Link href={pillar.href} type="point" color="primary">
                  {pillar.title}
                </Link>
                <Text as="p" color="secondary">
                  {pillar.desc}
                </Text>
              </VStack>
            </VStack>
          ))}
        </Grid>

        <Card padding={0} variant="panel">
          <HStack gap={4} justify="between" align="center" wrap="wrap" paddingInline={4} paddingBlock={2}>
            <Text type="mono-sm" color="secondary">
              app.webvna.app
            </Text>
            <Text type="mono-sm" color="db">
              LiteVNA-64 · live over USB
            </Text>
          </HStack>
          <Divider />
          <img
            className="webvna-media"
            src="/images/analyzer.jpg"
            width={1440}
            height={826}
            alt="WebVNA Analyzer with a band match sidebar, Smith chart, return loss and VSWR charts for a 5.8 GHz antenna"
          />
        </Card>
      </Band>

      {/* 01 — Modern web app */}
      <Band id="web-app" variant="page">
        <ChapterHead
          eyebrow="01 — Modern web app"
          color="app"
          title="No drivers. No dongles. No install."
        />

        <Grid columns={{ minWidth: 400, max: 2 }} columnGap={10} rowGap={8} align="start">
          <VStack gap={8}>
            <Text as="p" type="lead" color="secondary" textWrap="pretty">
              WebVNA talks to your analyzer straight from the browser over Web Serial. One Connect
              click detects the protocol and stitches hardware segments into seamless 1001-point
              sweeps. Install it as a PWA and it keeps working offline at the field, and your
              measurements never leave your machine.
            </Text>
            <VStack gap={3}>
              <Text type="eyebrow" color="muted">
                What you skip
              </Text>
              <HStack gap={5} wrap="wrap">
                {SKIPPED.map((item) => (
                  <Text key={item} type="mono" color="muted" hasStrikethrough>
                    {item}
                  </Text>
                ))}
              </HStack>
            </VStack>
          </VStack>

          <Card padding={0} variant="panel">
            {STEPS.map((step, i) => (
              <VStack key={step.no} gap={0}>
                {i > 0 && <Divider />}
                <HStack gap={5} padding={5} align="start">
                  <Text type="mono" color="app">
                    {step.no}
                  </Text>
                  <VStack gap={1}>
                    <Text type="point">{step.title}</Text>
                    <Text as="p" color="secondary">
                      {step.desc}
                    </Text>
                  </VStack>
                </HStack>
              </VStack>
            ))}
          </Card>
        </Grid>

        <VStack gap={5}>
          <Heading level={3}>Six RF workspaces in one tab</Heading>
          <Grid columns={{ minWidth: 300, max: 3 }} columnGap={10} rowGap={0}>
            {WORKSPACES.map((ws) => (
              <VStack key={ws.docId} gap={0}>
                <Divider />
                <VStack gap={1.5} paddingBlock={4}>
                  <Link
                    href={`/docs/${ws.docId}`}
                    type="mono"
                    onClick={(e) => inSite(e, () => onOpenDocs(ws.docId))}
                  >
                    {ws.name}
                  </Link>
                  <Text as="p" color="secondary">
                    {ws.desc}
                  </Text>
                </VStack>
              </VStack>
            ))}
          </Grid>
        </VStack>
      </Band>

      {/* 02 — Curated antenna database */}
      <Band id="antenna-db" variant="page-band">
        <ChapterHead
          eyebrow="02 — Curated antenna database"
          color="db"
          title="Is it the antenna, or just your unit?"
          lead="Forum uploads are full of uncalibrated and broken sweeps. Here every public submission is reviewed, calibration-graded and checked against the spec, so the median you compare against is a healthy one."
        />

        <Grid columns={{ minWidth: 200, max: 4 }} columnGap={8} rowGap={6}>
          {readouts.map((r) => (
            <VStack key={r.label} gap={0}>
              <Divider />
              <VStack gap={1} paddingBlockStart={4}>
                <Text type="readout" color="db">
                  {r.figure}
                </Text>
                <Text as="p" color="secondary">
                  {r.label}
                </Text>
              </VStack>
            </VStack>
          ))}
        </Grid>

        <Grid columns={{ minWidth: 400, max: 2 }} columnGap={10} rowGap={8} align="start">
          <VswrSchematic />
          <VStack gap={0}>
            {DB_PRINCIPLES.map((p) => (
              <Point key={p.title} title={<Text type="point">{p.title}</Text>}>
                <Text as="p" color="secondary">
                  {p.desc}
                </Text>
              </Point>
            ))}
          </VStack>
        </Grid>

        <VStack gap={5}>
          <HStack gap={5} justify="between" align="center" wrap="wrap">
            <Heading level={3}>Straight from the live database</Heading>
            <Link
              href="/antennas"
              type="large"
              weight="medium"
              onClick={(e) => inSite(e, () => onOpenAntennas(null))}
            >
              Explore all {catalog.models} models
            </Link>
          </HStack>
          <Card variant="panel" padding={4}>
            <Table
              idKey="name"
              data={catalog.rows}
              columns={[
                {
                  key: 'name',
                  header: 'Model',
                  width: proportional(2),
                  renderCell: (row) =>
                    row.slug ? (
                      <Link
                        href={`/antennas/${encodeURIComponent(row.slug)}`}
                        color="primary"
                        weight="semibold"
                        onClick={(e) => inSite(e, () => onOpenAntennas(row.slug))}
                      >
                        {row.name}
                      </Link>
                    ) : (
                      <Text weight="semibold">{row.name}</Text>
                    ),
                },
                {
                  key: 'polarization',
                  header: 'Polarization',
                  width: proportional(1.1),
                  renderCell: (row) => <Text color="secondary">{row.polarization}</Text>,
                },
                {
                  key: 'gain',
                  header: 'Spec gain',
                  width: proportional(1),
                  renderCell: (row) => <Text type="mono">{row.gain}</Text>,
                },
                {
                  key: 'swr',
                  header: 'Median min SWR',
                  width: proportional(1.1),
                  renderCell: (row) => (
                    <Text type="mono" color="db">
                      {row.swr}
                    </Text>
                  ),
                },
                {
                  key: 'bandwidth',
                  header: 'BW ≤ 1.5',
                  width: proportional(1),
                  renderCell: (row) => <Text type="mono">{row.bandwidth}</Text>,
                },
                {
                  key: 'sweeps',
                  header: 'Sweeps',
                  width: proportional(0.7),
                  renderCell: (row) => <Text type="mono">{row.sweeps}</Text>,
                },
              ]}
            />
          </Card>
        </VStack>
      </Band>

      {/* 03 — AI-first */}
      <Band id="ai" variant="page">
        <ChapterHead
          eyebrow="03 — AI-first"
          color="ai"
          title="Paste one line. Your agent does the RF research."
          lead="WebVNA runs a public MCP server with no API key and no config files to edit. Tell Claude, Cursor, ChatGPT or Antigravity to connect, and it can search the database, compare measured curves and warn you about models with factory-defect problems."
        />

        <Grid columns={{ minWidth: 400, max: 2 }} columnGap={10} rowGap={8} align="start">
          <VStack gap={4} hAlign="start">
            <VStack width="100%">
              <AgentPromptPanel />
            </VStack>
            <SiteAiHelpButton
              size="md"
              variant="ghost"
              buttonLabel="More ready-made prompts"
              title="Use WebVNA with your AI agent"
              summary="No manual setup needed — paste one line and let your AI connect to WebVNA and show you what it can do."
              prompts={MORE_PROMPTS}
            />
          </VStack>

          <VStack gap={0} hAlign="start">
            <VStack paddingBlockEnd={3}>
              <Text type="eyebrow" color="muted">
                Three ways in
              </Text>
            </VStack>
            <VStack gap={0} width="100%">
              {AI_WAYS_IN.map((way) => (
                <Point
                  key={way.title}
                  title={<Text type="point">{way.title}</Text>}
                  aside={
                    <Text type="mono-sm" color={way.ready ? 'db' : 'caution'}>
                      {way.ready ? 'works today' : 'experimental'}
                    </Text>
                  }
                >
                  <Text type="mono-sm" color="ai">
                    {way.how}
                  </Text>
                  <Text as="p" color="secondary">
                    {way.desc}
                  </Text>
                </Point>
              ))}
            </VStack>
            <Link
              href="/docs/ai-mcp"
              type="large"
              weight="medium"
              onClick={(e) => inSite(e, () => onOpenDocs('ai-mcp'))}
            >
              Read the AI &amp; MCP guide
            </Link>
          </VStack>
        </Grid>
      </Band>

      {/* Hardware */}
      <Band id="hardware" variant="page-band">
        <ChapterHead
          eyebrow="Hardware"
          color="muted"
          title="Works with the analyzer you already own."
          titleType="display-3"
          lead={`${HARDWARE_STATUS_MEANING.bench} ${HARDWARE_STATUS_MEANING.beta}`}
        />

        <Card variant="panel" padding={4}>
          <Table
            idKey="id"
            data={HARDWARE_MATRIX}
            columns={[
              {
                key: 'model',
                header: 'Analyzer',
                width: proportional(2.4),
                renderCell: (row) => <Text weight="semibold">{row.model}</Text>,
              },
              {
                key: 'protocol',
                header: 'Protocol',
                width: proportional(1),
                renderCell: (row) => <Text color="secondary">{row.protocol}</Text>,
              },
              {
                key: 'range',
                header: 'Range',
                width: proportional(1.3),
                renderCell: (row) => <Text type="mono">{row.range}</Text>,
              },
              {
                key: 'points',
                header: 'Sweep points',
                width: proportional(1.6),
                renderCell: (row) => <Text color="secondary">{row.points}</Text>,
              },
              {
                key: 'status',
                header: 'Status',
                width: proportional(1.2),
                renderCell: (row) => <HardwareStatusText status={row.status} />,
              },
            ]}
          />
        </Card>

        <VStack maxWidth={LEAD_WIDTH}>
          <Text as="p" color="secondary">
            Own a community-beta analyzer? Run a sweep, copy the VNA debug log and{' '}
            <Link href={ISSUES_URL}>report your test result</Link>. It takes about a minute and moves
            your model to bench-tested. Firmware versions and per-model capabilities are in{' '}
            <Link href="/docs/connect" onClick={(e) => inSite(e, () => onOpenDocs('connect'))}>
              Hardware &amp; USB
            </Link>
            .
          </Text>
        </VStack>
      </Band>

      {/* Closing call */}
      <Band variant="page-grid">
        <VStack gap={6}>
          <Heading level={2} type="display-2" textWrap="balance">
            Plug in. Open a tab. Measure.
          </Heading>
          <HStack gap={5} align="center" wrap="wrap">
            <Button
              variant="primary"
              size="lg"
              label="Launch WebVNA"
              href={APP_URL}
              endContent={<ArrowRight size={18} />}
            />
            <Link
              href="/antennas"
              type="large"
              weight="medium"
              onClick={(e) => inSite(e, () => onOpenAntennas(null))}
            >
              Explore the antenna DB
            </Link>
            <Link
              href="/docs/overview"
              type="large"
              weight="medium"
              onClick={(e) => inSite(e, () => onOpenDocs('overview'))}
            >
              Read the manual
            </Link>
          </HStack>
          <VStack maxWidth={LEAD_WIDTH}>
            <Text as="p" type="mono-sm" color="muted">
              Sweeps, calibrations and your library stay in your browser. Sharing to the community
              database is opt-in and needs no account.
            </Text>
          </VStack>
        </VStack>
      </Band>

      {/* Footer */}
      <Section variant="page-footer">
        <HStack hAlign="center">
          <HStack
            as="footer"
            gap={5}
            justify="between"
            align="center"
            wrap="wrap"
            width="100%"
            maxWidth={CONTENT_WIDTH}
          >
            <Text type="supporting" color="muted">
              WebVNA · Browser vector network analyzer
            </Text>
            <HStack as="nav" aria-label="Footer" gap={5} wrap="wrap">
              <Link
                href="/antennas"
                color="secondary"
                onClick={(e) => inSite(e, () => onOpenAntennas(null))}
              >
                Antenna DB
              </Link>
              <Link
                href="/docs/overview"
                color="secondary"
                onClick={(e) => inSite(e, () => onOpenDocs('overview'))}
              >
                Manual
              </Link>
              <Link href="#ai" color="secondary">
                AI &amp; MCP
              </Link>
              <Link href={GITHUB_URL} color="secondary">
                GitHub
              </Link>
              <Link href={ISSUES_URL} color="secondary">
                Report an issue
              </Link>
            </HStack>
          </HStack>
        </HStack>
      </Section>
    </VStack>
  );
};
