import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Blockquote } from '@astryxdesign/core/Blockquote';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Code } from '@astryxdesign/core/Code';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import {
  CalibrationPlaneDiagram,
  DocScreenshot,
  FilterChokeWiringDiagram,
  RealizedGainDiagram,
  SmithGuideDiagram,
  TdrWiringDiagram,
} from '../components/ManualVisuals';
import {
  HARDWARE_BENCH_TESTED,
  HARDWARE_COMMUNITY_BETA,
  HARDWARE_FAMILIES,
  HARDWARE_MATRIX,
  HARDWARE_SHORT,
  HARDWARE_STATUS_MEANING,
} from './hardware';
import { HardwareStatusText } from '../components/HardwareStatus';

/** Sidebar groups, in reading order. */
export const MANUAL_GROUPS = [
  'Getting Started',
  'Operating Modes',
  'Antenna Database',
  'AI & Agents',
  'Reference',
] as const;

export type ManualGroup = (typeof MANUAL_GROUPS)[number];

export interface ManualSection {
  id: string;
  group: ManualGroup;
  title: string;
  shortTitle: string;
  summary: string;
  keywords: string[];
  render: () => React.ReactNode;
}

const APP_URL = 'https://app.webvna.app';

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'overview',
    group: 'Getting Started',
    title: 'Quick Start & Browser Requirements',
    shortTitle: 'Quick Start',
    summary:
      'Launch WebVNA in seconds over USB Web Serial — zero desktop drivers, zero accounts, local-first IndexedDB storage, and six specialized RF workspaces.',
    keywords: ['start', 'browser', 'chrome', 'edge', 'pwa', 'install', 'demo', 'privacy', 'modes'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          WebVNA is a browser-based Vector Network Analyzer and antenna intelligence workbench for{' '}
          <strong>{HARDWARE_SHORT}</strong>: {HARDWARE_FAMILIES}. It talks directly to your
          instrument over USB using the browser&apos;s <Code>Web Serial API</Code> and detects the
          protocol for you — your measurements stay in your local browser storage, with optional
          account-free sharing to the open Community Antenna Database.
        </Text>

        <Text type="body" display="block">
          The <strong>{HARDWARE_BENCH_TESTED}</strong> is bench-tested on real hardware; every
          other model is community beta. <Link href="/docs/connect">Hardware &amp; USB</Link> has the
          full matrix with frequency ranges and sweep points.
        </Text>

        <Banner
          status="info"
          title="Try it right away without hardware"
          description={`Open ${APP_URL} and click Sweep without plugging in a VNA — or import a .s1p Touchstone file or Library JSON backup — to explore every chart, band preset, TDR view, polar diagram, and VTX/VRX Advisor.`}
        />

        <DocScreenshot
          src="/images/analyzer.jpg"
          alt="WebVNA Analyzer workspace with DJI O4 5.1 and 5.8 GHz Band Match, Smith Chart, Return Loss, and VSWR"
          caption="WebVNA Analyzer running in the browser: left Band Match sidebar, 3-chart S11 layout (Smith, Return Loss, VSWR), and single-row instrument toolbar."
        />

        <Heading level={2}>Six Operating Workspaces</Heading>
        <Table
          idKey="mode"
          density="compact"
          data={[
            {
              mode: '1. Analyzer',
              purpose: 'Live Smith Chart, S11 VSWR, Return Loss & S21 LogMag, drag-to-zoom resweep, Gaussian smoothing, Electrical Delay & PNG reports',
            },
            {
              mode: '2. Library',
              purpose: 'Dedicated 4-tab antenna pages, Unit Health badges, Realized Gain, 2D Polar Patterns, 4-axis classification & adaptive Band & Marker Legend',
            },
            {
              mode: '3. Compare',
              purpose: 'Multi-antenna overlays, VTX/VRX & HAM Advisors, Link Budget Pairer, SWR heatmaps & Community DB median benchmarks',
            },
            {
              mode: '4. Tune',
              purpose: 'Hands-free acoustic live tuning with Web Audio pitch/Geiger feedback and λ/4 shorten/lengthen trim advice',
            },
            {
              mode: '5. Cable',
              purpose: 'IFFT Time-Domain Reflectometry (length & open/short fault finding), one-way coax loss (dB/m) & unknown Z₀ / VF test',
            },
            {
              mode: '6. Filter',
              purpose: 'Two-port S21 filter characterization (LPF/HPF/BPF/Notch, −3 dB cutoffs, Q) & common-mode choke/balun |Z| check',
            },
          ]}
          columns={[
            { key: 'mode', header: 'Workspace' },
            { key: 'purpose', header: 'What It Does' },
          ]}
        />

        <Heading level={2}>Supported Browsers</Heading>
        <Table
          idKey="browser"
          density="compact"
          data={[
            {
              browser: 'Chrome / Chromium (Desktop)',
              serial: 'Full Web Serial',
              pwa: 'Installable PWA',
              notes: 'Recommended on macOS, Windows 11, and Linux',
            },
            {
              browser: 'Microsoft Edge / Brave / Arc',
              serial: 'Full Web Serial',
              pwa: 'Installable PWA',
              notes: 'All Chromium-based desktop browsers work identically',
            },
            {
              browser: 'Firefox / Safari',
              serial: 'No Web Serial',
              pwa: 'Read-only / Offline',
              notes: 'Can import .s1p/.s2p files, browse Library, and run Compare/Advisor, but cannot open USB ports',
            },
          ]}
          columns={[
            { key: 'browser', header: 'Browser' },
            { key: 'serial', header: 'USB Web Serial' },
            { key: 'pwa', header: 'Offline PWA' },
            { key: 'notes', header: 'Notes' },
          ]}
        />

        <Heading level={2}>Installing as a Standalone Desktop App (PWA)</Heading>
        <Text type="body" display="block">
          WebVNA ships with a Service Worker and Web App Manifest. Click the{' '}
          <strong>Install App</strong> button in the top toolbar (or your browser&apos;s address-bar
          install icon) to run WebVNA in its own dedicated window, complete with offline support in
          the field or workshop.
        </Text>
      </VStack>
    ),
  },

  {
    id: 'connect',
    group: 'Getting Started',
    title: 'Connecting Your VNA (Hardware & Firmware)',
    shortTitle: 'Hardware & USB',
    summary:
      'Supported VNA models, LiteVNA-64 DipStick firmware compatibility, and USB setup on macOS, Windows 11, and Linux.',
    keywords: ['usb', 'connect', 'litevna', 'nanovna', 'v2', 'dipstick', 'linux', 'windows', 'macos', 'dialout'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          WebVNA now includes <strong>automatic dual-protocol detection</strong> over USB Web Serial
          — supporting both the <strong>V2 Binary protocol</strong> (LiteVNA &amp; NanoVNA-V2) and
          the <strong>ChibiOS ASCII Shell protocol</strong> (<Code>ch&gt;</Code> prompt used by
          NanoVNA-H, H4, DipStick, NanoVNA-F, F V2, F V3, and SYSJOINT SV series), including
          automatic multi-segment sweep stitching up to 1001 points.
        </Text>

        <Banner
          status="warning"
          title="Help us bench-verify Community Beta analyzers!"
          description={`The ${HARDWARE_BENCH_TESTED} is bench-tested on real hardware. The ${HARDWARE_COMMUNITY_BETA} drivers are implemented against official firmware specs & NanoVNA-Saver wire protocols, but need community owners to test on real hardware. If you try one, click ⋯ → Copy VNA Debug Log and share the result on GitHub!`}
          endContent={
            <Button
              variant="primary"
              size="sm"
              label="Report Test Result"
              href="https://github.com/haplm/webvna/issues/new/choose"
            />
          }
        />

        <Heading level={2}>Hardware Compatibility Matrix</Heading>
        <Text type="body" display="block">
          {HARDWARE_STATUS_MEANING.bench} {HARDWARE_STATUS_MEANING.beta} Analyzers that return fewer
          than 1001 points per sweep are stitched from several segments up to 1001 points.
        </Text>
        <Table
          idKey="id"
          verticalAlign="top"
          data={HARDWARE_MATRIX}
          // Four columns, with minimum widths in step with the proportions, fit the
          // reading column without a horizontal scrollbar. Protocol sits under the name.
          columns={[
            {
              key: 'model',
              header: 'Analyzer / Firmware',
              width: proportional(3, { minWidth: 315 }),
              renderCell: (row) => (
                <VStack gap={0.5}>
                  <Text weight="semibold">{row.model}</Text>
                  <Text type="supporting" color="secondary">
                    {row.protocol} · {row.notes}
                  </Text>
                </VStack>
              ),
            },
            { key: 'range', header: 'Freq Range', width: proportional(1.4, { minWidth: 147 }) },
            { key: 'points', header: 'Sweep Points', width: proportional(1.3, { minWidth: 136 }) },
            {
              key: 'status',
              header: 'Status',
              width: proportional(1.5, { minWidth: 157 }),
              renderCell: (row) => <HardwareStatusText status={row.status} />,
            },
          ]}
        />

        <Heading level={2}>First Connection Checklist</Heading>
        <ol className="webvna-docs-list">
          <li>
            Power on your VNA and attach it with a <strong>data-capable USB-C cable</strong> (many
            charging-only cables lack D+/D− wires).
          </li>
          <li>
            Open <strong>app.webvna.app</strong> in Chrome, Edge, Brave, or Arc and click{' '}
            <strong>Connect</strong> in the top bar.
          </li>
          <li>
            Select your VNA serial port (<Code>cu.usbmodem…</Code> on macOS, <Code>COMx</Code> on
            Windows, <Code>/dev/ttyACM0</Code> on Linux) in the browser picker.
          </li>
          <li>
            Once connected, the green badge displays your model and live battery voltage (e.g.{' '}
            <Code>LiteVNA-64 · 4.06V</Code>).
          </li>
        </ol>

        <Heading level={2}>Platform Notes</Heading>
        <Grid columns={{ minWidth: 240, max: 3 }} gap={3}>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="success" label="macOS" />
              <Text type="supporting" display="block">
                No drivers required. Ports appear as <Code>cu.usbmodem…</Code>. If a port disappears
                after sleep, power-cycle the VNA.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="info" label="Windows 11" />
              <Text type="supporting" display="block">
                Uses the built-in <Code>usbser.sys</Code> CDC driver automatically. Make sure no
                other app (NanoVNA-Saver, PuTTY) is holding the COM port open.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="purple" label="Linux" />
              <Text type="supporting" display="block">
                Ensure your user is in the <Code>dialout</Code> (or <Code>uucp</Code>) group so
                Chromium can open <Code>/dev/ttyACM*</Code>.
              </Text>
            </VStack>
          </Card>
        </Grid>

        <CodeBlock
          title="Linux serial permissions (one-time)"
          language="bash"
          width="100%"
          code={`sudo usermod -aG dialout $USER
# Log out and back in, then verify:
ls -l /dev/ttyACM*`}
        />
      </VStack>
    ),
  },

  {
    id: 'rf-basics',
    group: 'Getting Started',
    title: 'RF & VNA Concepts Explained (Plain English)',
    shortTitle: 'RF Concepts Guide',
    summary:
      'New to VNAs? Plain-English explanations of S11/S21, VSWR vs. Return Loss, Smith Charts, Reference Planes, TDR, Velocity Factor, and Chokes.',
    keywords: [
      'basics',
      'beginner',
      'vswr',
      'swr',
      'return loss',
      's11',
      's21',
      'impedance',
      'reactance',
      'smith chart',
      'reference plane',
      'tare',
      'velocity factor',
      'choke',
      'balun',
      'w2aew',
      'learn',
      'tutorial',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          You don&apos;t need an RF engineering degree to get real value out of a LiteVNA or
          NanoVNA. This page translates the core terms shown across WebVNA into practical intuition
          you can immediately use when testing FPV, HAM, LoRa, or Wi-Fi antennas.
        </Text>

        <Heading level={2}>1. S11 vs S21 — Reflection vs Transmission</Heading>
        <Grid columns={{ minWidth: 260, max: 2 }} gap={3}>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="info" label="S11 · Port 1 (Reflection)" />
              <Text type="supporting" display="block">
                Imagine shouting into a tunnel: <strong>S11</strong> measures how much of your
                signal <em>bounces back</em> into Port 1 instead of entering the antenna. Used for{' '}
                <strong>antennas</strong> and <strong>single-port cable TDR</strong>. Lower bounce
                = better 50 Ω impedance match.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="purple" label="S21 · Port 1 → Port 2 (Through)" />
              <Text type="supporting" display="block">
                <strong>S21</strong> measures how much signal makes it <em>through</em> a component
                from Port 1 to Port 2. Used for <strong>filters</strong>,{' '}
                <strong>common-mode chokes / baluns</strong>, attenuators, insertion loss, and DIY
                relative antenna radiation tests.
              </Text>
            </VStack>
          </Card>
        </Grid>

        <Heading level={2}>2. VSWR vs. S11 Return Loss — Are They Different?</Heading>
        <Text type="body" display="block">
          One of the most common questions is whether <strong>VSWR</strong> and{' '}
          <strong>S11 Return Loss (dB)</strong> measure two different physical properties. They
          don&apos;t — <strong>VSWR, Return Loss, Reflected %, and Mismatch Loss</strong> are all
          exact, 1-to-1 mathematical transformations of the exact same reflection magnitude{' '}
          <Code>|Γ| = |S11|</Code>:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <Code>VSWR = (1 + |S11|) / (1 − |S11|)</Code> — intuitive ratio (<Code>1.00</Code> to{' '}
            <Code>∞</Code>), popular for quick field checks.
          </li>
          <li>
            <Code>Return Loss = 20 · log10(|S11|)</Code> — logarithmic scale in dB (more negative =
            better). Because it is logarithmic, Return Loss gives much sharper visual resolution
            when comparing very well-matched antennas (<Code>−18 dB</Code> vs <Code>−28 dB</Code>{' '}
            looks dramatic on Return Loss, even though VSWR only moves from <Code>1.29</Code> to{' '}
            <Code>1.08</Code>).
          </li>
          <li>
            <Code>Mismatch Loss = −10 · log10(1 − |S11|²)</Code> — the actual RF power lost to
            reflection in dB. This is what directly subtracts from your antenna&apos;s gain.
          </li>
        </ul>

        <Table
          idKey="swr"
          density="compact"
          data={[
            { swr: '1.00 : 1', rl: '−∞ dB', refl: '0.0%', deliv: '100.0%', loss: '0.00 dB', verdict: 'Theoretical perfection (or a 50 Ω dummy load!)' },
            { swr: '1.20 : 1', rl: '−20.8 dB', refl: '0.8%', deliv: '99.2%', loss: '0.04 dB', verdict: 'Excellent — virtually lossless' },
            { swr: '1.50 : 1', rl: '−14.0 dB', refl: '4.0%', deliv: '96.0%', loss: '0.18 dB', verdict: 'Great — target sweet spot for tuned antennas' },
            { swr: '1.80 : 1', rl: '−10.9 dB', refl: '8.2%', deliv: '91.8%', loss: '0.37 dB', verdict: 'Good & very flyable (typical wideband 5.1+5.8G)' },
            { swr: '2.00 : 1', rl: '−9.5 dB', refl: '11.1%', deliv: '88.9%', loss: '0.51 dB', verdict: 'Usable band edge (noticeable only at extreme range)' },
            { swr: '3.00 : 1', rl: '−6.0 dB', refl: '25.0%', deliv: '75.0%', loss: '1.25 dB', verdict: 'Poor — retune or check connector; VTX runs warmer' },
            { swr: '5.00+ : 1', rl: '> −3.5 dB', refl: '44%+', deliv: '< 56%', loss: '> 2.5 dB', verdict: 'Bad / open / shorted — do not transmit at high power' },
          ]}
          columns={[
            { key: 'swr', header: 'VSWR' },
            { key: 'rl', header: 'Return Loss' },
            { key: 'refl', header: 'Reflected' },
            { key: 'deliv', header: 'Delivered' },
            { key: 'loss', header: 'Mismatch Loss' },
            { key: 'verdict', header: 'Practical Verdict' },
          ]}
        />

        <Banner
          status="success"
          title="Why S11 alone isn't the whole story"
          description="Going from SWR 1.8 to SWR 1.2 only recovers ~0.33 dB (~7% power). Meanwhile, radiation efficiency, directional gain, and circular Axial Ratio can swing your real-world link by 3–10+ dB! Read the next chapter (Realized Gain & Axial Ratio) to see how WebVNA combines S11 with RF specs."
        />

        <Heading level={2}>3. Impedance (R ± jX Ω) &amp; Reading the Smith Chart</Heading>
        <Text type="body" display="block">
          RF coax and transmitters are standardized around <strong>50 Ω</strong> (a historical
          compromise between lowest coax attenuation at ~77 Ω and highest power handling at ~30 Ω).
          An antenna&apos;s impedance at any frequency has two parts:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Resistance R (real part):</strong> energy actually radiated (plus small wire
            losses). Ideally close to <Code>50 Ω</Code>.
          </li>
          <li>
            <strong>Reactance ±jX (imaginary part):</strong> energy temporarily stored in magnetic
            or electric fields near the antenna instead of radiating.
            <ul>
              <li>
                <strong>Positive (+jX, upper half of Smith Chart):</strong> Inductive — usually
                means the antenna element is <em>electrically too long</em> (resonant frequency is
                too low).
              </li>
              <li>
                <strong>Negative (−jX, lower half of Smith Chart):</strong> Capacitive — usually
                means the antenna element is <em>electrically too short</em> (resonant frequency is
                too high).
              </li>
              <li>
                <strong>Zero (X = 0 Ω, crossing the horizontal centerline):</strong> Exact
                resonance!
              </li>
            </ul>
          </li>
        </ul>

        <SmithGuideDiagram />

        <Heading level={2}>4. The &ldquo;Kitchen Scale&rdquo; Analogy for Calibration Reference Plane</Heading>
        <Text type="body" display="block">
          One of the most confusing VNA terms is <strong>&ldquo;Calibration Reference Plane.&rdquo;</strong>{' '}
          Think of calibrating a VNA like pressing <strong>TARE (Zero)</strong> on a digital kitchen
          scale:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            Zeroing the scale with the <strong>empty bowl on it</strong> means pouring flour in
            shows only the weight of the flour. Calibrating with Open / Short / 50 Ω Load at the{' '}
            <em>end of your SMA adapter or test cable</em> puts the{' '}
            <strong>reference plane</strong> right where your antenna screws in — the adapter
            disappears from the measurement.
          </li>
          <li>
            Zeroing <strong>without the bowl</strong> (calibrating directly on Port 1) and then
            adding an SMA barrel or uFL pigtail measures the adapter <em>plus</em> the antenna. At
            5.8 GHz, just 9 mm of coax is a quarter wavelength, spinning the impedance trace
            halfway around the Smith Chart!
          </li>
          <li>
            <strong>When you can&apos;t calibrate an uFL pigtail:</strong> Use{' '}
            <strong>Tools → Electrical Delay</strong> to mathematically rotate the phase back to the
            antenna, and remember a typical 10–15 cm uFL 1.13 mm pigtail adds ~0.4–0.6 dB one-way
            loss at 5.8 GHz (which slightly &ldquo;flattens&rdquo; measured SWR).
          </li>
        </ul>

        <Heading level={2}>5. Cable TDR, Velocity Factor &amp; Common-Mode Chokes</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>TDR (Time Domain Reflectometry):</strong> Works like radar inside a cable.
            WebVNA sweeps hundreds of frequencies, converts them via an Inverse FFT into travel time
            in nanoseconds, and finds where the wave bounced back — positive peak (<Code>+ρ</Code>)
            = broken/open cable, negative peak (<Code>−ρ</Code>) = pinched/shorted cable.
          </li>
          <li>
            <strong>Velocity Factor (VF):</strong> Radio waves travel slower inside coax dielectric
            than in vacuum — typically <Code>0.66</Code> (solid PE like RG-58), <Code>0.70</Code>{' '}
            (PTFE/FEP like RG-316 and uFL pigtails), or <Code>0.85</Code> (foam dielectric like
            LMR-400). Multiplying travel time by <Code>c · VF / 2</Code> yields physical length.
          </li>
          <li>
            <strong>Common-Mode Choke / Balun:</strong> Coax is meant to carry RF strictly{' '}
            <em>inside</em> the shield. When an unbalanced antenna pushes RF current back down the{' '}
            <em>outside</em> of the braid, the feedline radiates noise and shifts tuning. Winding
            coax through a ferrite core adds high series impedance (<Code>|Z| ≥ 1 kΩ</Code>, ≥ 20 dB
            choking) to stop those stray currents.
          </li>
        </ul>

        <Divider />

        <Heading level={2}>Further Reading &amp; Trusted RF Resources</Heading>
        <Grid columns={{ minWidth: 260, max: 2 }} gap={3}>
          <Card padding={4}>
            <VStack gap={2} height="100%" justify="between">
              <VStack gap={1}>
                <Badge variant="info" label="Video Series" />
                <Heading level={4}>W2AEW — NanoVNA &amp; Smith Charts</Heading>
                <Text type="supporting" display="block">
                  Alan Wolke&apos;s legendary hands-on YouTube playlist covering Smith Charts,
                  calibration planes, TDR, coax loss, and practical VNA measurements.
                </Text>
              </VStack>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  label="Open YouTube Playlist"
                  href="https://www.youtube.com/playlist?list=PL4ZSD4omd_AylEyNCQYR3RcEb0olukPEJ"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </div>
            </VStack>
          </Card>

          <Card padding={4}>
            <VStack gap={2} height="100%" justify="between">
              <VStack gap={1}>
                <Badge variant="success" label="Interactive Guide" />
                <Heading level={4}>Antenna-Theory.com (VSWR &amp; Smith)</Heading>
                <Text type="supporting" display="block">
                  Clear, visual explanations of VSWR, impedance matching, radiation patterns, and
                  how Smith Charts map complex reflection coefficients.
                </Text>
              </VStack>
              <HStack gap={2} wrap="wrap">
                <Button
                  variant="secondary"
                  size="sm"
                  label="VSWR Guide"
                  href="https://www.antenna-theory.com/definitions/vswr.php"
                  target="_blank"
                  rel="noopener noreferrer"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  label="Smith Tutorial"
                  href="https://www.antenna-theory.com/tutorial/smith/chart.php"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </HStack>
            </VStack>
          </Card>

          <Card padding={4}>
            <VStack gap={2} height="100%" justify="between">
              <VStack gap={1}>
                <Badge variant="purple" label="Choke Reference" />
                <Heading level={4}>G3TXQ Common-Mode Choke Charts</Heading>
                <Text type="supporting" display="block">
                  Classic reference database of measured ferrite toroid choking impedance across
                  HF/VHF bands (Mix 31, 43, 52, 61) — great companion to WebVNA&apos;s Choke Check.
                </Text>
              </VStack>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  label="View G3TXQ Charts"
                  href="http://www.karinya.net/g3txq/chokes/"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </div>
            </VStack>
          </Card>

          <Card padding={4}>
            <VStack gap={2} height="100%" justify="between">
              <VStack gap={1}>
                <Badge variant="orange" label="Hardware & Firmware" />
                <Heading level={4}>LiteVNA Community &amp; DipStick</Heading>
                <Text type="supporting" display="block">
                  Official LiteVNA user forum for calibration/hardware deep dives, plus the open
                  NanoVNA-DipStick firmware project that inspired WebVNA&apos;s task modes.
                </Text>
              </VStack>
              <HStack gap={2} wrap="wrap">
                <Button
                  variant="secondary"
                  size="sm"
                  label="LiteVNA Groups.io"
                  href="https://groups.io/g/liteVNA"
                  target="_blank"
                  rel="noopener noreferrer"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  label="NanoVNA-DipStick"
                  href="https://github.com/HamRadioDude/NanoVNA-DipStick"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </HStack>
            </VStack>
          </Card>
        </Grid>
      </VStack>
    ),
  },

  {
    id: 'realized-gain',
    group: 'Getting Started',
    title: 'Realized Gain, Reciprocity & Axial Ratio',
    shortTitle: 'Realized Gain & Specs',
    summary:
      'Why a 50 Ω resistor has perfect SWR 1.00 yet radiates zero power — and how WebVNA combines your VNA sweep with lab specs, reciprocity physics, and Axial Ratio normalization.',
    keywords: [
      'realized gain',
      'dummy load',
      'efficiency',
      'reciprocity',
      'vtx',
      'vrx',
      'axial ratio',
      'dbic',
      'dbi',
      'vas',
      'polar',
      's21 substitution',
      'unit health',
    ],
    render: () => (
      <VStack gap={4}>
        <Heading level={2}>1. The &ldquo;50 Ω Dummy Load Trap&rdquo;</Heading>
        <Text type="body" display="block">
          A 1-port VNA (<Code>S11</Code>) tells you how much RF power is <em>accepted</em> by an
          antenna instead of bouncing back down the coax. It <strong>cannot</strong> by itself tell
          you whether that accepted power was radiated cleanly into the sky or turned into heat in a
          lossy PCB, bad solder joint, or stubby loading coil. A <strong>50 Ω resistor</strong> has
          a textbook <Code>VSWR 1.00</Code> and <Code>−40 dB</Code> Return Loss — and radiates{' '}
          <strong>0%</strong>!
        </Text>

        <RealizedGainDiagram />

        <Heading level={2}>2. How WebVNA Estimates Unit Realized Gain &amp; Health</Heading>
        <Text type="body" display="block">
          Instead of pretending S11 measures radiation, WebVNA combines two complementary sources of
          truth:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Design-level RF Spec (Lab / Manufacturer):</strong> Nominal Gain (or frequency
            gain curve), Radiation Type (Omni vs. Directional), Axial Ratio, −3 dB Beamwidth,
            Efficiency, and rated VSWR specification. WebVNA ships with{' '}
            <strong>20 built-in presets</strong> (15 popular FPV antennas + 5 HAM HT antennas) and a
            1-click <strong>AI Spec Research Prompt</strong> to gather specs for any other model.
          </li>
          <li>
            <strong>Unit-level VNA Sweep (Your exact piece #1, #2…):</strong> Measures your
            individual unit&apos;s real <Code>S11</Code> across the band, computing{' '}
            <Code>Mismatch Loss (dB) = −10 · log10(1 − |S11|²)</Code> at every frequency.
          </li>
          <li>
            <strong>Realized Gain Estimate:</strong>{' '}
            <Code>Realized Gain(f) ≈ Spec Gain(f) − Mismatch Loss(f)</Code>. If a unit&apos;s
            resonance has drifted due to a crash or factory tolerance, WebVNA immediately flags it
            as <Code>Marginal</Code>, <Code>Freq Shifted</Code>, or <Code>Out of Spec</Code> — and
            warns you if a spec&apos;s rated frequency (e.g. 5.15 GHz) is far from the band you are
            evaluating (e.g. 5.8 GHz Raceband).
          </li>
        </ul>

        <Heading level={2}>3. Can You Measure Real Radiation at Home? (S21 Substitution)</Heading>
        <Text type="body" display="block">
          You don&apos;t need an anechoic chamber to compare whether Antenna A actually radiates
          stronger than Antenna B! With a <strong>LiteVNA-64</strong>, you can run a simple{' '}
          <strong>S21 Relative Substitution Test</strong>:
        </Text>
        <ol className="webvna-docs-list">
          <li>
            Place a fixed <strong>Reference Antenna</strong> on <strong>Port 2</strong> (pointing at
            your test spot, mounted on a plastic/wood stand — never held by hand).
          </li>
          <li>
            Mount your Test Antenna (DUT #1) on <strong>Port 1</strong> at least{' '}
            <strong>50 cm – 1.0 m away</strong> in open air (far-field distance{' '}
            <Code>2D²/λ</Code> is ~20–40 cm for 5.8 GHz omnis/patches). Keep the room geometry and
            your body position identical!
          </li>
          <li>
            Read <strong>S21 LogMag (dB)</strong> at your target channel (e.g. 5769 MHz) and click{' '}
            <strong>Set Ref</strong> in Analyzer.
          </li>
          <li>
            Swap DUT #1 for DUT #2 on Port 1 without moving anything else. If DUT #2 reads{' '}
            <Code>+2.4 dB</Code> higher in <Code>S21</Code>, it genuinely puts +2.4 dB more energy
            into the air along that direction — regardless of what marketing labels claim.
          </li>
        </ol>

        <Heading level={2}>4. Reciprocity: Why TX (VTX) and RX (VRX) Still Choose Different Antennas</Heading>
        <Blockquote>
          Physics first: every passive, linear antenna is strictly <strong>reciprocal</strong> — its
          gain, radiation pattern, polarization, and impedance match are identical whether it is
          transmitting or receiving.
        </Blockquote>
        <Text type="body" display="block">
          So why does WebVNA&apos;s Advisor separate <strong>Best for VTX (Drone TX)</strong> from{' '}
          <strong>Best for VRX (Goggles RX)</strong>? Because the <em>system requirements</em> on
          each end of the link are very different:
        </Text>
        <Grid columns={{ minWidth: 260, max: 3 }} gap={3}>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="info" label="Drone VTX (Transmitter)" />
              <Text type="supporting" display="block">
                Needs a <strong>360° omnidirectional</strong> pattern (the quad banks, flips, and
                flies in every direction) plus <strong>strictly low SWR (≤ 1.5–1.8)</strong> to
                protect the VTX Power Amplifier from reflected power and heat. Directional patches
                are automatically gated out of VTX picks.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="purple" label="Goggles VRX (Receiver)" />
              <Text type="supporting" display="block">
                Your head points toward the flight area, so VRX benefits massively from{' '}
                <strong>high-gain directional patches / helicals (9–11 dBic)</strong> paired with an
                omni in diversity — plus <strong>clean Axial Ratio</strong> to reject multipath
                reflections (a bounced RHCP wave flips to LHCP!).
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="success" label="HAM Handheld (HT)" />
              <Text type="supporting" display="block">
                On VHF/UHF handhelds, physical radiator length &amp; counterpoise dominate real
                radiation efficiency. A full <Code>λ/4</Code> 39 cm whip (e.g. Diamond SRH77CA /
                Signal Stick) easily beats a 6 cm stubby by 6–10 dB on 2m even when both measure
                similar SWR.
              </Text>
            </VStack>
          </Card>
        </Grid>

        <Heading level={2}>5. Axial Ratio Scales &amp; Marketing Caveats</Heading>
        <Text type="body" display="block">
          For circularly polarized (RHCP / LHCP) FPV antennas, <strong>Axial Ratio (AR)</strong>{' '}
          measures how &ldquo;round&rdquo; the polarization ellipse is. Unfortunately, manufacturers
          publish AR in <strong>three incompatible scales</strong> — WebVNA normalizes all three to{' '}
          <strong>dB</strong> (where <Code>0 dB</Code> is perfect circularity and{' '}
          <Code>≤ 1.5 dB</Code> is excellent):
        </Text>

        <Table
          idKey="quality"
          density="compact"
          data={[
            {
              quality: 'Ideal Circular',
              db: '0.00 dB',
              linear: '1.00',
              vas: '1.00',
              multipath: '∞ dB cross-pol rejection',
            },
            {
              quality: 'Lab-Grade (e.g. TrueRC / VAS)',
              db: '0.54 dB',
              linear: '1.06',
              vas: '0.94',
              multipath: '~30 dB rejection',
            },
            {
              quality: 'Excellent FPV CP',
              db: '1.21 dB',
              linear: '1.15',
              vas: '0.87',
              multipath: '~23 dB rejection',
            },
            {
              quality: 'Good / Typical',
              db: '2.00 dB',
              linear: '1.26',
              vas: '0.79',
              multipath: '~19 dB rejection',
            },
            {
              quality: 'Elliptical / Weak CP',
              db: '3.10 dB',
              linear: '1.43',
              vas: '0.70',
              multipath: '~15 dB rejection',
            },
            {
              quality: 'Effectively Linear',
              db: '15+ dB',
              linear: '5.6+',
              vas: '≤ 0.18',
              multipath: 'No multipath rejection',
            },
          ]}
          columns={[
            { key: 'quality', header: 'Circularity Grade' },
            { key: 'db', header: 'Normalized dB (WebVNA)' },
            { key: 'linear', header: 'Linear Ratio (≥ 1.0)' },
            { key: 'vas', header: 'VAS / IBCrazy (0–1)' },
            { key: 'multipath', header: 'Multipath Rejection' },
          ]}
        />

        <Banner
          status="warning"
          title="Watch out for marketing specs (dBi vs dBic & 98% efficiency claims)"
          description="Many retail listings quote linear peak dBi instead of circular dBic, or advertise '98% radiation efficiency' on cheap injection-molded antennas (real lab-measured small 5.8 GHz omnis are typically 70–88%). WebVNA labels every spec with its Source Tier (Anechoic Lab, Open-Source Design, Manufacturer, or Estimated) so you can judge confidence honestly."
        />
      </VStack>
    ),
  },

  {
    id: 'analyzer',
    group: 'Operating Modes',
    title: 'Analyzer Mode',
    shortTitle: 'Analyzer',
    summary:
      'Multi-chart RF workbench with Smith Chart, VSWR, Return Loss, S21 LogMag, drag-to-zoom, smoothing, and Electrical Delay.',
    keywords: ['analyzer', 'smith', 'vswr', 'return loss', 's21', 'zoom', 'delay', 'smooth', 'png', 's1p', 'touchstone'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          <strong>Analyzer</strong> is the default full-featured VNA view. The left sidebar shows
          live <strong>Band Match</strong> statistics for every enabled band in your RF catalog plus
          standalone markers; the right canvas renders 1 to 4 interactive charts that automatically
          reflow to fill your screen.
        </Text>

        <DocScreenshot
          src="/images/analyzer.jpg"
          alt="WebVNA Analyzer showing 3-chart S11 layout and Band Match sidebar"
          caption="Analyzer mode with Band Match sidebar, Smith Chart, Return Loss, and VSWR charts. Use Charts (N) to toggle charts or enable Gaussian trace smoothing."
        />

        <SmithGuideDiagram />

        <Heading level={2}>Configuring Charts &amp; Trace Smoothing</Heading>
        <Text type="body" display="block">
          Open the <strong>Charts (N)</strong> menu in the top-right toolbar to pick a layout preset
          (<Code>3 (S11 All)</Code>, <Code>4 (S11 + S21)</Code>, <Code>2 (SWR + RL)</Code>, or{' '}
          <Code>1 (VSWR)</Code>), toggle individual charts on or off, and adjust{' '}
          <strong>Trace Smoothing</strong>.
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Maximize any chart:</strong> Click the expand icon in the top-right corner of
            any chart card to view it full-screen; press <span className="webvna-kbd">Esc</span> or
            click the icon again to restore the grid.
          </li>
          <li>
            <strong>Non-destructive Gaussian smoothing:</strong> Smooths directly in the complex{' '}
            <Code>S11</Code>/<Code>S21</Code> plane (<Code>Off / Light / Med / Strong / Max</Code>),
            suppressing high-frequency noise above 3.5 GHz without distorting Smith chart geometry
            or biasing SWR. Saved library entries and <Code>.s1p</Code> exports always keep the raw
            unsmoothed measurement.
          </li>
        </ul>

        <Heading level={2}>Drag-to-Zoom &amp; Resweep Zoomed Range</Heading>
        <Text type="body" display="block">
          Click and drag horizontally across any frequency chart (VSWR, Return Loss, or S21) to zoom
          into a region of interest. A blue bar appears at the top offering two actions:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Resweep Zoomed Range:</strong> Updates Start/Stop frequencies to your zoomed
            window and immediately re-sweeps at full point resolution.
          </li>
          <li>
            <strong>Reset Zoom:</strong> Returns to the full sweep span without re-measuring.
          </li>
        </ul>

        <Heading level={2}>Electrical Delay (Port Extension)</Heading>
        <Text type="body" display="block">
          Click <strong>Delay</strong> in the toolbar to shift the S11 reference plane in
          picoseconds (<Code>ps</Code>) with an approximate coaxial equivalent in millimeters (VF
          0.70). Positive delay de-embeds an SMA adapter or short uFL pigtail between your
          calibration plane and the antenna feedpoint, rotating the Smith chart trace back to the
          antenna&apos;s true phase.
        </Text>

        <Heading level={2}>Reference Trace, Touchstone &amp; PNG Reports</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Set Ref / Clear Ref:</strong> Freezes the current sweep as a dashed overlay for
            quick before/after comparisons while adjusting an antenna.
          </li>
          <li>
            <strong>Drag-and-drop Touchstone:</strong> Drop any <Code>.s1p</Code> or{' '}
            <Code>.s2p</Code> file (up to 10 MB) directly onto the window to inspect it, or export
            your current sweep as <Code>.s1p</Code>.
          </li>
          <li>
            <strong>Camera icon (PNG Report):</strong> Composites all visible charts and the Band
            Match summary into a single clean PNG image for documentation or sharing.
          </li>
        </ul>
      </VStack>
    ),
  },

  {
    id: 'library',
    group: 'Operating Modes',
    title: 'Antenna Library & Dedicated Antenna Pages',
    shortTitle: 'Library',
    summary:
      'Manage dozens of RC/FPV, HAM, PMR, IoT, and Wi-Fi antennas in IndexedDB with qualitative Unit Health status, 4-tab detail pages, 2D Polar Patterns, and adaptive chart legends.',
    keywords: [
      'library',
      'antenna page',
      'taxonomy',
      'filters',
      'polar pattern',
      'health',
      'in spec',
      'marginal',
      'legend',
      'solo',
      'backup',
      'connectors',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          <strong>Library</strong> gives every measured antenna unit (<Code>#1</Code>,{' '}
          <Code>#2</Code>, <Code>#3</Code>…) its own full-page dashboard. Whether you have 17 FPV
          5.8 GHz antennas or 30 HAM handheld whips, cascading filters and qualitative health
          indicators let you find the exact unit you need in seconds.
        </Text>

        <DocScreenshot
          src="/images/crop-library-overview.jpg"
          alt="Focused view of WebVNA Library Overview showing KPI cards, Realized Gain, VTX/VRX role verdicts, and suitability-colored band cards"
          caption="Tab 1 (Overview & Recommendations): 4 KPI cards (Best SWR, Band Avg, Realized Gain, Axial Ratio), VTX/VRX role verdicts, and suitability-colored per-channel grids."
        />

        <Heading level={2}>Left Panel: Smart Filters, Health Dots &amp; Backups</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Domain Pills &amp; Cascading Filters:</strong> Slice by{' '}
            <Code>RC</Code>, <Code>HAM</Code>, <Code>PMR/CB</Code>, <Code>IoT</Code>,{' '}
            <Code>Wi-Fi</Code>, or <Code>RF</Code>, then narrow further by Application, Band
            Profile, Form Factor, Polarization, Connector, or Unit Health (<Code>In Spec</Code> vs{' '}
            <Code>Issues</Code>).
          </li>
          <li>
            <strong>Qualitative Status Dots:</strong> Every antenna row displays a status dot
            reflecting its measured health (green = In Spec, amber = Marginal, orange = Freq
            Shifted, red = Out of Spec) — never an arbitrary chart color.
          </li>
          <li>
            <strong>Full JSON Backup / Import &amp; Copy AI Summary:</strong> Use the header icons
            to export or import your entire IndexedDB library (including specs, taxonomy, and
            Community DB manage tokens) or copy a compact ~3 KB <strong>AI Summary</strong> for
            ChatGPT / Claude / Gemini.
          </li>
        </ul>

        <Heading level={2}>Tab 2: Measured Charts &amp; Adaptive Band Legend</Heading>
        <DocScreenshot
          src="/images/crop-library-charts.jpg"
          alt="Focused view of WebVNA Library Measured Charts tab showing clean row-aligned Raceband, DJI O4, and FatShark markers, VSWR, Return Loss, Smith Chart, and interactive Band and Marker Legend with Solo"
          caption="Tab 2 (Measured Charts): toggle any combination of VSWR, Return Loss, Smith, and S21 charts; each band's channel labels stay on their own clean horizontal row; click any band in the legend to toggle it or click Solo to inspect one band cleanly."
        />
        <ul className="webvna-docs-list">
          <li>
            <strong>Bands: Auto vs. Toolbar:</strong> In the tab bar, <Code>Auto</Code> evaluates
            the antenna using your global <strong>Antenna Type Bands</strong> for its classification
            (click <strong>Edit</strong> to customize them). Switch to <Code>Toolbar (N)</Code> to
            temporarily inspect against whatever bands are enabled in the top bar.
          </li>
          <li>
            <strong>Interactive Band &amp; Marker Legend:</strong> When 3 charts are visible, the
            legend sits neatly beside the Smith Chart; with 1, 2, or 4 charts it becomes a compact
            horizontal strip. Click any band to hide/show it on the charts, or click{' '}
            <strong>Solo</strong> to isolate a single band instantly.
          </li>
        </ul>

        <Heading level={2}>Tab 3: Specs &amp; 2D Radiation Pattern</Heading>
        <DocScreenshot
          src="/images/crop-library-specs.jpg"
          alt="Focused view of WebVNA Specs and Radiation Pattern tab showing 2D Azimuth H-Plane and Elevation V-Plane polar diagrams, datasheet upload/paste box, Copy AI Prompt, Paste AI JSON, and Axial Ratio converter"
          caption="Tab 3 (Specs & Radiation Pattern): Azimuth (H-Plane) and Elevation (V-Plane) polar plots, Ctrl+V datasheet screenshot attachment, auto-matched built-in presets, Axial Ratio converter, and AI Prompt/JSON tools."
        />
        <ul className="webvna-docs-list">
          <li>
            <strong>2D Polar Diagrams:</strong> Renders measured <Code>polarH</Code> /{' '}
            <Code>polarV</Code> angular curves when present, or a clearly labeled{' '}
            <em>Idealized Model</em> from the antenna&apos;s radiation type and −3 dB beamwidth.
          </li>
          <li>
            <strong>Datasheet / Chamber Image:</strong> Paste any anechoic chamber radiation plot
            directly from your clipboard (<span className="webvna-kbd">Ctrl+V</span> /{' '}
            <span className="webvna-kbd">⌘V</span>) or upload an image — it is resized and saved
            locally with the unit.
          </li>
          <li>
            <strong>AR → dB Converter &amp; AI Importer:</strong> Convert VAS <Code>0.9x</Code> or
            linear <Code>1.x</Code> Axial Ratio directly to dB, or click{' '}
            <strong>Copy AI Prompt</strong> → <strong>Paste AI JSON</strong> to populate verified
            specs in seconds.
          </li>
        </ul>

        <Heading level={2}>Tab 4: Edit, 4-Axis Classification &amp; Sibling Units</Heading>
        <DocScreenshot
          src="/images/library-edit.jpg"
          alt="WebVNA Edit and Units tab showing 4-axis classification (Domain, Application, Target Band Profiles, Form Factor) and Contextual Connectors"
          caption="Tab 4 (Edit & Units): classify antennas across 4 clean axes, pick from contextual connectors tailored to the application (so FPV pilots aren't distracted by PL-259/TNC), and jump straight into Compare All N Units for sibling pieces."
        />
        <Text type="body" display="block">
          Every antenna is classified along four practical axes — <strong>Domain</strong> (RC/FPV,
          HAM Radio, PMR/CB, IoT/LoRa, Wi-Fi/BLE, GNSS/RF), <strong>Application</strong> (e.g. FPV
          Video, RC Control, HAM Handheld, Portable SOTA/POTA, Base),{' '}
          <strong>Target Band Profiles</strong> (multi-select), and{' '}
          <strong>Construction / Form Factor</strong> (Patch, Omni CP, Whip HT, Stubby, Yagi,
          Roll-up J-Pole…). The <strong>Connector</strong> dropdown automatically prioritizes the
          most relevant connectors for that application (such as <Code>SMA</Code>,{' '}
          <Code>RP-SMA</Code>, <Code>uFL</Code>, <Code>MMCX</Code> for FPV vs. <Code>SMA-M</Code>,{' '}
          <Code>SMA-F</Code>, <Code>BNC</Code> for HAM HTs).
        </Text>
      </VStack>
    ),
  },

  {
    id: 'compare',
    group: 'Operating Modes',
    title: 'Compare, VTX/VRX & HAM Advisors, and Link Budget',
    shortTitle: 'Compare & Advisor',
    summary:
      'Overlay multiple units or Community DB medians, rank antennas by Realized Gain and PA safety, and compute end-to-end TX + RX Link Budgets per channel.',
    keywords: [
      'compare',
      'advisor',
      'vtx',
      'vrx',
      'link budget',
      'pairer',
      'ham',
      'multi-band',
      'heatmap',
      'realized gain',
      'polarization',
      'rhcp',
      'lhcp',
      'community',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          When you own multiple copies of the same antenna model — or a drawer full of different
          brands — small manufacturing tolerances, crashes, and frequency shifts create huge
          real-world differences. <strong>Compare</strong> puts your measured sweeps, Realized Gain,
          Community DB medians, and a full role-aware <strong>Selection Advisor</strong> on one
          screen.
        </Text>

        <DocScreenshot
          src="/images/crop-compare-overlay.jpg"
          alt="Focused view of WebVNA Compare mode overlaying four 5.8 GHz FPV antennas on VSWR, Return Loss, and Smith Chart with ranked R4 Channel Parameters including Realized Gain"
          caption="Comparing four 5.8 GHz antennas across Raceband, DJI O4 5.8, and FatShark: synchronized R4 (5769 MHz) marker ranks units by SWR, Return Loss, Mismatch Loss, Realized Gain (dBi / dBic), and Impedance."
        />

        <Heading level={2}>Side-by-Side Overlay &amp; Taxonomy Filters</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Filter &amp; Switch Chart Bands:</strong> Filter the left list by Domain (e.g.{' '}
            <Code>RC (17)</Code>, <Code>HAM</Code>), Application, Polarization, or Connector, use{' '}
            <strong>Select (N) / Clear</strong> to batch-pick filtered units, and click{' '}
            <strong>Switch chart bands</strong> to load that antenna type&apos;s configured bands
            onto the Compare charts in one click.
          </li>
          <li>
            <strong>Channel Parameters Card (with Realized Gain):</strong> Click any channel pill
            (<Code>R4</Code>, <Code>Ch1</Code>, <Code>F4</Code>) or click inside any chart to rank
            all selected antennas by SWR, Δ vs Best, Return Loss, Reflected %, Mismatch Loss,{' '}
            <strong>Realized Gain</strong>, Impedance <Code>R ± jX Ω</Code>, and equivalent L/C.
          </li>
          <li>
            <strong>Community Benchmarks Drawer:</strong> Expand{' '}
            <strong>Community Benchmarks</strong> at the bottom of the left sidebar to overlay
            median curves (plus specs!) from the open Community Antenna Database right on top of
            your own sweeps.
          </li>
        </ul>

        <Heading level={2}>VTX / VRX Advisor &amp; HAM Multi-Band Advisor</Heading>
        <DocScreenshot
          src="/images/crop-compare-advisor.jpg"
          alt="Focused view of WebVNA VTX / VRX Advisor leaderboard ranking 17 FPV antennas on Raceband by Unit Health, Avg/Max SWR, Realized Gain, Axial Ratio, and VTX Score"
          caption="VTX / VRX Advisor ranking 17 real 5.8 GHz antennas on Raceband: combines measured mismatch loss with RF specs, displays Unit Health badges, flags frequency-shifted units, and warns when a spec's rated frequency differs from the evaluated band."
        />
        <ul className="webvna-docs-list">
          <li>
            <strong>Best for VTX (Drone TX):</strong> Prioritizes omnidirectional coverage and
            strictly low SWR across the whole band to protect your VTX Power Amplifier, flagging
            high band-edge SWR and excluding directional patches.
          </li>
          <li>
            <strong>Best for VRX (Goggles RX):</strong> Scores directional patches/helicals and
            high-performing omnis by Realized Gain, clean Axial Ratio (multipath rejection), and
            beamwidth notes.
          </li>
          <li>
            <strong>HAM / Multi-Band Tab:</strong> Automatically selected for non-FPV-video domains
            (HAM HT, PMR/CB, IoT, Wi-Fi), scoring single- or dual-band performance (e.g. 2m + 70cm)
            with honest radiator-length &amp; counterpoise guidance.
          </li>
          <li>
            <strong>Polarization Filter &amp; Copy AI Summary:</strong> Filter the leaderboard to{' '}
            <Code>RHCP</Code> or <Code>LHCP</Code> only, or click{' '}
            <strong>Copy AI Summary</strong> to paste a clean ~3 KB JSON digest of your library into
            any LLM.
          </li>
        </ul>

        <Heading level={2}>Link Budget Pairer (TX + RX Per Channel)</Heading>
        <DocScreenshot
          src="/images/crop-link-budget.jpg"
          alt="Focused view of WebVNA Link Budget Pairer showing matched LHCP polarization check, Avg Link Gain +6.36 dB, Combined Mismatch Loss -0.74 dB, Best Channel R1 vs Weakest Channel R8, and per-channel TX/RX SWR table"
          caption="Link Budget Pairer: pair any Drone TX antenna with any Goggles RX antenna to see exact per-channel TX/RX SWR, realized gains, combined mismatch loss, best/weakest channel, and automatic polarization mismatch protection."
        />
        <Text type="body" display="block">
          Pick any antenna as your <strong>Drone TX (VTX)</strong> and any antenna as your{' '}
          <strong>Goggles RX (VRX)</strong>. WebVNA computes{' '}
          <Code>Total Link Gain(ch) = TX Realized(ch) + RX Realized(ch) − Pol Loss</Code> across
          every channel in the band, highlights your <strong>Best Channel</strong> and{' '}
          <strong>Weakest Channel</strong>, and automatically alerts you to polarization mismatches:
        </Text>
        <HStack gap={2} wrap="wrap">
          <Badge variant="success" label="RHCP ↔ RHCP / LHCP ↔ LHCP: 0 dB" />
          <Badge variant="warning" label="Linear ↔ CP: −3.0 dB penalty" />
          <Badge variant="error" label="RHCP ↔ LHCP: −20 dB cross-pol alert!" />
        </HStack>
      </VStack>
    ),
  },

  {
    id: 'tune',
    group: 'Operating Modes',
    title: 'Antenna Check & Acoustic Live Tune',
    shortTitle: 'Live Tune',
    summary:
      'DipStick-inspired tuning assistant with physical shorten/lengthen guidance and hands-free Web Audio SWR pitch feedback.',
    keywords: ['tune', 'audio', 'sound', 'beep', 'shorten', 'lengthen', 'trim', 'dipstick', 'live'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          Switch to <strong>Tune</strong> when cutting, bending, or positioning an antenna. Instead
          of making you mentally compare frequencies and SWR numbers, WebVNA answers the practical
          question: <em>&ldquo;Is this antenna too long or too short, and by how much?&rdquo;</em>
        </Text>

        <DocScreenshot
          src="/images/tune.jpg"
          alt="WebVNA Antenna Check and Acoustic Live Tune workspace on DJI O4 5.1 GHz"
          caption="Live Tune measuring a real 5 GHz antenna on LiteVNA-64: Band Avg SWR 1.39 (EXCELLENT), global resonance dip marker, and hands-free Acoustic Live Tune panel."
        />

        <Heading level={2}>Workflow</Heading>
        <ol className="webvna-docs-list">
          <li>
            Pick a target band from your active RF catalog pills (e.g. <Code>DJI O4 5.1 GHz</Code>,{' '}
            <Code>FPV 5.8G Raceband</Code>, <Code>2m</Code>) or choose <strong>Custom MHz</strong>{' '}
            to enter any center frequency and bandwidth.
          </li>
          <li>
            Click <strong>Fit Sweep to Target</strong> — WebVNA automatically sets a clean ±4%
            sweep window around the target band so even a significantly mistuned dip stays visible.
          </li>
          <li>
            Click <strong>Start Live Tune</strong> to run continuous sweeps and watch the giant Band
            Avg SWR readout, color-coded SWR gauge, and red global resonance line.
          </li>
        </ol>

        <Heading level={2}>Physical Trim Guidance</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Dip below target:</strong> Antenna is electrically too long → advises shortening
            the radiator by the exact percentage shift plus an approximate millimeter delta for a{' '}
            <Code>λ/4</Code> element.
          </li>
          <li>
            <strong>Dip above target:</strong> Antenna is electrically too short → advises
            lengthening by the required percentage.
          </li>
          <li>
            <strong>Max SWR ≤ 1.5 across band:</strong> Green verdict — ready to fly or transmit.
          </li>
        </ul>

        <Heading level={2}>Hands-Free Acoustic Live Tune</Heading>
        <Text type="body" display="block">
          Click <strong>Enable Audio Feedback</strong> to turn on the Web Audio API synthesizer.
          Lower SWR produces a <strong>higher pitch</strong> (260 Hz at SWR ≥ 3.5 up to 1150 Hz at
          SWR 1.0) and, in <strong>Pulse</strong> mode, a faster Geiger-style beep rate. Switch
          between <strong>Pulse</strong> and continuous <strong>Tone</strong>, choose whether to
          track <Code>Band Avg</Code>, <Code>Band Min</Code>, or <Code>Center Freq</Code>, and tune
          with both hands on the antenna without looking at the screen.
        </Text>
      </VStack>
    ),
  },

  {
    id: 'cable',
    group: 'Operating Modes',
    title: 'Cable Check (TDR & Loss) & Coax Test (Z₀)',
    shortTitle: 'Cable & TDR',
    summary:
      'Measure coax length, open/short faults, one-way attenuation in dB/m, characteristic impedance Z0, and true Velocity Factor.',
    keywords: ['cable', 'tdr', 'ifft', 'coax', 'z0', 'impedance', 'velocity factor', 'vf', 'loss', 'pigtail', 'ufl'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          The <strong>Cable</strong> workspace provides two DipStick-style diagnostic tools using
          Port 1 (<Code>S11</Code>):
        </Text>

        <TdrWiringDiagram />

        <Heading level={2}>1. Cable Check (TDR &amp; Attenuation)</Heading>
        <Text type="body" display="block">
          Connect the coax cable or FPV pigtail to <strong>Port 1</strong> and leave the far end{' '}
          <strong>open</strong> (or shorted). WebVNA performs a Hann-windowed Radix-2 IFFT with
          carrier-phase restoration to compute both the reflection envelope <Code>|ρ(d)|</Code> and
          signed polarity (<Code>+1</Code> for OPEN, <Code>−1</Code> for SHORT).
        </Text>

        <Table
          idKey="preset"
          density="compact"
          data={[
            {
              preset: 'Short Pigtail (50 MHz – 6 GHz)',
              res: '~1.8 cm',
              max: '~7 m',
              best: 'FPV uFL 1.13 mm / 0.81 mm pigtails, RG-316 jumpers',
            },
            {
              preset: 'Medium Coax (1 MHz – 1 GHz)',
              res: '~10 cm',
              max: '~40 m',
              best: 'Bench cables, mobile & portable coax runs',
            },
            {
              preset: 'Long Feedline (50 kHz – 200 MHz)',
              res: '~50 cm',
              max: '~200 m',
              best: 'HF / VHF base station feedlines & fault locating',
            },
          ]}
          columns={[
            { key: 'preset', header: 'Sweep Span Preset' },
            { key: 'res', header: 'Resolution' },
            { key: 'max', header: 'Max Range' },
            { key: 'best', header: 'Best For' },
          ]}
        />

        <Banner
          status="info"
          title="How One-Way Cable Loss works"
          description="With an open or shorted far end, the signal travels down the coax, reflects completely, and returns to Port 1 (two-way travel). One-way loss at your chosen frequency (e.g. 5.8 GHz) is therefore −ReturnLoss / 2."
        />

        <Heading level={2}>2. Coax Test (Z₀ &amp; Velocity Factor)</Heading>
        <ol className="webvna-docs-list">
          <li>
            Connect the cable to Port 1 with the far end <strong>OPEN</strong> and click{' '}
            <strong>Capture Open</strong>.
          </li>
          <li>
            <strong>SHORT</strong> the far end (attach your calibration SHORT load or short center
            to shield) and click <strong>Capture Short</strong>.
          </li>
          <li>
            WebVNA computes <Code>Z₀ = √(Z_open · Z_short)</Code> across all non-resonant points
            (filtering out λ/4 singularities) and reports the median impedance and IQR spread.
          </li>
          <li>
            Optionally enter the cable&apos;s measured physical length to solve its true{' '}
            <strong>Velocity Factor</strong>, then click <strong>Use VF in Cable Check →</strong>.
          </li>
        </ol>
      </VStack>
    ),
  },

  {
    id: 'filter',
    group: 'Operating Modes',
    title: 'Filter Check & Choke / Balun Check (S21)',
    shortTitle: 'Filter & Choke',
    summary:
      'Two-port S21 measurement with 1-click THRU normalization, automatic LPF/HPF/BPF/Notch analysis, and common-mode choke rating.',
    keywords: ['filter', 'choke', 'balun', 's21', 'thru', 'lpf', 'hpf', 'bpf', 'notch', 'cutoff', 'ferrite'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          Switch to <strong>Filter</strong> for two-port transmission measurements between{' '}
          <strong>Port 1</strong> and <strong>Port 2</strong> (<Code>S21</Code>).
        </Text>

        <FilterChokeWiringDiagram />

        <Heading level={2}>1-Click THRU Normalization</Heading>
        <Text type="body" display="block">
          Before measuring a filter or choke, connect your Port 1 and Port 2 test cables directly
          together (using a barrel adapter) and click <strong>Capture THRU (0 dB)</strong>. WebVNA
          divides subsequent <Code>S21</Code> sweeps by the captured THRU trace, zeroing out patch
          cable loss and fixture slope.
        </Text>

        <Heading level={2}>Filter Check</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Automatic topology detection:</strong> <Code>LPF</Code> (Low-Pass),{' '}
            <Code>HPF</Code> (High-Pass), <Code>BPF</Code> (Band-Pass), <Code>NOTCH</Code>{' '}
            (Band-Stop), or <Code>ALL-PASS</Code>.
          </li>
          <li>
            <strong>Extracted metrics:</strong> linearly interpolated <strong>−3 dB cutoff(s)</strong>,
            center frequency <Code>f₀</Code>, bandwidth &amp; <Code>Q</Code>-factor, passband
            insertion loss (dB), and stopband rejection (dB).
          </li>
        </ul>

        <Heading level={2}>Choke / Balun Check</Heading>
        <Text type="body" display="block">
          Wire the coax shield (or common-mode choke winding) in series between Port 1 center and
          Port 2 center with grounds tied together. WebVNA evaluates choking attenuation and series
          impedance <Code>|Z| ≈ 2·Z₀·(1/|S₂₁| − 1)</Code> across every active band in your RF
          catalog:
        </Text>
        <HStack gap={2} wrap="wrap">
          <Badge variant="success" label="GOOD: ≥ 20 dB (≥ 900 Ω)" />
          <Badge variant="warning" label="OKAY: 12 – 20 dB (300 – 900 Ω)" />
          <Badge variant="error" label="WEAK: < 12 dB (< 300 Ω)" />
        </HStack>
      </VStack>
    ),
  },

  {
    id: 'rf-catalog',
    group: 'Antenna Database',
    title: 'RF Catalog & Global Antenna Type Bands',
    shortTitle: 'RF Catalog & Bands',
    summary:
      'Unified 62-set EU/US RF catalog plus global Antenna Type Bands that automatically drive Library, Compare, and 1-click VNA Sweep Range fitting.',
    keywords: [
      'catalog',
      'bands',
      'antenna type bands',
      'markers',
      'eu',
      'us',
      'fpv',
      'dji',
      'o4',
      'raceband',
      'lowband',
      'ham',
      'pmr',
      'wifi',
      'lora',
      'sweep',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          Click the bands pill in the top-right toolbar (or <strong>Edit</strong> next to{' '}
          <Code>Bands: Auto | Toolbar</Code> in Library) to open the unified RF Catalog. It has
          three tabs: <strong>Bands &amp; Channels</strong>, <strong>Standalone Markers</strong>,
          and <strong>Antenna Type Bands</strong>.
        </Text>

        <DocScreenshot
          src="/images/crop-antenna-type-bands.jpg"
          alt="Focused view of WebVNA Antenna Type Bands configuration modal showing per-antenna-type band toggles and 1-click Set VNA Sweep buttons"
          caption="Antenna Type Bands: choose which bands matter to you once per antenna type (e.g. Raceband + DJI O4 5.8 + FatShark for FPV Video, or 2m + 70cm + PMR446 for HAM Handheld) and click Set VNA Sweep to match your hardware sweep span."
        />

        <Heading level={2}>How Antenna Type Bands Work Across WebVNA</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Global per-type preference:</strong> Turn off bands you never fly or operate
            (for example, disable Boscam E or Lowband if you only fly Raceband and DJI O4 5.8 GHz)
            — or enable extra ones like <Code>PMR446</Code> on your HAM Handheld antennas.
          </li>
          <li>
            <strong>Automatic in Library (<Code>Bands: Auto</Code>):</strong> Opening any FPV
            antenna shows your chosen FPV bands; opening a HAM HT whip immediately switches to your
            chosen HAM bands without touching the toolbar.
          </li>
          <li>
            <strong>1-click <Code>Set VNA Sweep</Code>:</strong> Computes the tightest start/stop
            frequency range covering all enabled bands for that antenna type (with margin) and
            applies it straight to your VNA Sweep Settings so you never accidentally clip Lowband or
            band edges during measurement.
          </li>
          <li>
            <strong>Wideband Sweep Preset:</strong> Sweep Settings also includes a 1-click{' '}
            <Code>FPV 5.8G + Lowband (5.35 – 5.95G)</Code> preset for measuring wideband FPV
            antennas cleanly.
          </li>
        </ul>

        <Heading level={2}>Included 62-Set EU / US Catalog</Heading>
        <Table
          idKey="domain"
          density="compact"
          data={[
            {
              domain: 'RC / FPV & Drones',
              examples:
                'DJI O4 / O3 (5.1 GHz Ch36–48 & 5.8 GHz Ch1–3 / 40-60), Analog Raceband R1–R8, FatShark F1–F8, Boscam A/B/E, 5.4G Lowband L1–L8, ExpressLRS 2.4 GHz & 868/915 MHz, Crossfire, 1.3 GHz Video',
            },
            {
              domain: 'Amateur Radio (HAM)',
              examples:
                'Full HF (160m–10m), VHF (6m, 2m, 1.25m US), UHF (70cm, 33cm US, 23cm), and SHF (13cm, 9cm, 6cm) with accurate EU (IARU R1) vs US (FCC) band edges',
            },
            {
              domain: 'License-Free / PMR / CB',
              examples:
                'PMR446 (16 channels), CZ Shared VHF/UHF (VO-R/16), CB 27 MHz (40 ch EU/US), LPD433, FRS & GMRS (US), MURS (US)',
            },
            {
              domain: 'IoT / LPWAN',
              examples: 'LoRa / Meshtastic EU868, US915, ISM 433 MHz, BLE / Zigbee / Thread 2.4 GHz',
            },
            {
              domain: 'Wi-Fi & Cellular',
              examples: 'Wi-Fi 2.4 GHz (Ch 1–13 EU / 1–11 US), Wi-Fi 5 GHz (U-NII-1/2/2e/3), Wi-Fi 6E lower 6 GHz',
            },
            {
              domain: 'GNSS, Aviation & Satellites',
              examples: 'ADS-B 1090 MHz, UAT 978 MHz, Airband 118–137 MHz, NOAA APT 137 MHz, GPS L1 1575.42 MHz, QO-100',
            },
          ]}
          columns={[
            { key: 'domain', header: 'Domain' },
            { key: 'examples', header: 'Included Sets (EU / US Region Switchable)' },
          ]}
        />
      </VStack>
    ),
  },

  {
    id: 'community-db',
    group: 'Antenna Database',
    title: 'Community Antenna Database, QC Defect Tracking & Ownership',
    shortTitle: 'Community DB & QC',
    summary:
      'How the curated CC0 Community Antenna Database screens bad sweeps, tracks factory QC defect rates separately from healthy medians, renders interactive band-overlaid charts, and preserves ownership without accounts.',
    keywords: [
      'community',
      'database',
      'publish',
      'share',
      'manage token',
      'capability',
      'cc0',
      'grade',
      'median',
      'deduplication',
      'account',
      'qc',
      'defect',
      'moderation',
      'out of spec',
      'zoom',
      'bands',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          The <strong>Curated Community Antenna Database</strong> (<Code>webvna.app/antennas</Code>)
          is an opt-in, CC0 public-domain repository of real-world VNA sweeps. It exists to answer
          two practical questions: <em>&ldquo;How does this antenna model perform in the real
          world?&rdquo;</em> and <em>&ldquo;Did I get a healthy unit, or a factory defect?&rdquo;</em>
        </Text>

        <Heading level={2}>Curated-First 3-State Moderation &amp; Factory QC</Heading>
        <Text type="body" display="block">
          Every public submission enters the curator review queue (<Code>pending</Code>) with an
          inline curve preview overlaid against the model&apos;s healthy median and manufacturer
          specification band. Nothing appears publicly until reviewed:
        </Text>
        <Table
          idKey="state"
          density="compact"
          data={[
            {
              state: '1. Approved (Healthy)',
              behavior:
                'Included in the public Community Median + P25–P75 curve, subvariant overlays, and healthy sample count.',
            },
            {
              state: '2. Defect (Out of Spec / QC)',
              behavior:
                'Valid Grade A/B VNA sweep of a unit that clearly violates manufacturer spec or shifts far off-band. Excluded from the healthy median, counted in the model’s QC Defect Rate, and inspectable behind the Healthy / Compare / Defects Only switcher.',
            },
            {
              state: '3. Rejected (Bad Setup)',
              behavior:
                'Calibration errors, handheld sweeps of wrong models, loose adapters, or duplicates. Kept private in admin only — never skews either the healthy median or the manufacturer’s QC defect rate.',
            },
          ]}
          columns={[
            { key: 'state', header: 'Moderation State' },
            { key: 'behavior', header: 'Effect on Public Catalog & QC Stats' },
          ]}
        />

        <Heading level={2}>Pre-Submit Spec Check &amp; QC Warning Thresholds</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Automatic RF Sanity Gate:</strong> Rejects 50 Ω dummy loads (flat SWR &lt;
            1.04), open/unplugged ports (min SWR &gt; 18), non-physical |Γ| &gt; 1.15, and exact
            SHA-256 duplicates before storage.
          </li>
          <li>
            <strong>Pre-Submit Spec &amp; Baseline Check:</strong> Inside{' '}
            <strong>Share to Community DB</strong>, WebVNA checks your sweep against the
            manufacturer&apos;s published <Code>bandwidth.minMhz–maxMhz</Code> &amp;{' '}
            <Code>specMaxSwr</Code> as well as existing healthy community medians. If your unit
            falls significantly outside spec, WebVNA displays a warning asking you to verify SOL
            calibration first — or check{' '}
            <strong>&ldquo;submit as suspected factory defect&rdquo;</strong> so curators can log it
            under QC cleanly.
          </li>
          <li>
            <strong>Statistically Fair QC Warnings:</strong> Fewer than 3 evaluated units with a
            defect displays a neutral <Code>small sample</Code> info badge so a single bad unit
            never exaggerates a model&apos;s reputation. With ≥ 3 evaluated units,{' '}
            <strong>15–30%</strong> triggers an amber <strong>QC Watch</strong> banner, and{' '}
            <strong>&gt; 30%</strong> (or ≥ 3 defects) raises a red{' '}
            <strong>High Defect Rate</strong> warning advising pilots to VNA-screen new units before
            flying.
          </li>
          <li>
            <strong>Quality Grades (A / B / C):</strong> SOL calibration at the antenna connector in
            free space earns <strong>Grade A</strong>; VNA-port SOL earns <strong>Grade B</strong>;
            uncalibrated or handheld sweeps earn <strong>Grade C</strong>. When ≥ 3 Grade A/B sweeps
            exist, the median uses high-grade sweeps only.
          </li>
        </ul>

        <Heading level={2}>Interactive Charts, Subvariant Overlays &amp; RF Bands</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Subvariant Overlays:</strong> Multiple stalk lengths (e.g. 60 / 100 / 150 mm),
            connectors, and polarizations group under one primary model so you can overlay all
            subvariants side-by-side or inspect one cleanly.
          </li>
          <li>
            <strong>Fullscreen Maximize, Drag-to-Zoom &amp; Hover Readout:</strong> Click the expand
            icon on any VSWR or Return Loss chart to open an interactive fullscreen modal. Drag
            horizontally to zoom both charts in sync, hover for exact interpolated frequency &amp;
            SWR/dB readouts across every overlaid series, and double-click (or press{' '}
            <Code>Reset Zoom</Code>) to restore the full span.
          </li>
          <li>
            <strong>Applicable RF Band Overlays:</strong> Toggle any standard band overlapping the
            antenna&apos;s sweep span (e.g. Raceband, DJI O4 5.8G, FatShark, Boscam A/B/E, 5.4G
            Lowband, 2.4G ELRS, 868/915 MHz, HAM 2m/70cm) with row-aligned channel markers both
            inline and inside the enlarged chart modal.
          </li>
        </ul>

        <Heading level={2}>How Persistent Links Work — With Zero Accounts</Heading>
        <Text type="body" display="block">
          You never need to create an account, password, or email login to publish or maintain your
          sweeps. Instead, WebVNA uses <strong>capability manage tokens</strong> paired with local
          IndexedDB links:
        </Text>
        <ol className="webvna-docs-list">
          <li>
            <strong>Smart Catalog Matching:</strong> When you click <strong>Share DB</strong> on a
            unit in Library, WebVNA automatically fuzzy-matches your antenna against existing
            catalog models and pre-fills subvariant fields (connector, polarization, length).
          </li>
          <li>
            <strong>One-Time Secret Capability Token:</strong> On submit, the API generates a
            256-bit random <Code>manageToken</Code>, stores only its <strong>SHA-256 hash</strong>{' '}
            on the server, and returns the token once to your browser. WebVNA saves the link directly
            on that unit in IndexedDB.
          </li>
          <li>
            <strong>Automatic Review &amp; Merge Sync:</strong> Re-opening <strong>Manage DB</strong>{' '}
            queries <Code>GET /v1/measurements/:id/status</Code> — reflecting{' '}
            <Code>pending</Code>, <Code>approved</Code>, <Code>defect</Code>, or merged canonical
            models automatically.
          </li>
          <li>
            <strong>Update or Unpublish Anytime:</strong> Using <Code>X-Manage-Token</Code>, you can
            edit bench notes, propose RF specs (<Code>PATCH</Code>), or unpublish (<Code>DELETE</Code>)
            without creating duplicates.
          </li>
        </ol>

        <Banner
          status="info"
          title="Backups preserve your manage tokens"
          description="Exporting a Library JSON Backup includes each unit's community link and manageToken so moving to another browser or computer keeps your ability to update or remove published sweeps. Treat exported backup files like private files if you have published measurements."
        />
      </VStack>
    ),
  },

  {
    id: 'ai-mcp',
    group: 'AI & Agents',
    title: 'AI Assistants, Contextual Prompts & Remote MCP Server',
    shortTitle: 'AI & MCP Server',
    summary:
      'Use built-in contextual AI / MCP buttons across WebVNA, research verified RF specs & QC thresholds, audit your private local library, or connect Claude/Cursor/Antigravity to api.webvna.app/mcp.',
    keywords: [
      'ai',
      'mcp',
      'claude',
      'cursor',
      'antigravity',
      'llm',
      'prompt',
      'json',
      'webmcp',
      'window.__webvna',
      'api',
      'agent',
      'qc',
    ],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          Because WebVNA is <strong>100% local-first</strong>, your private VNA measurements live
          strictly inside your browser&apos;s IndexedDB and are never uploaded unless you click{' '}
          <strong>Share DB</strong>. That is why WebVNA gives you{' '}
          <strong>three distinct ways to work with AI</strong> — depending on whether you want to
          query the <strong>public Community Database</strong> or analyze{' '}
          <strong>your own private antenna drawer</strong>:
        </Text>

        <Table
          idKey="layer"
          density="balanced"
          data={[
            {
              layer: '1. Public Remote MCP (api.webvna.app/mcp)',
              sees: 'Public curated Community Antenna DB (medians, subvariants, specs, QC defect rates)',
              where: 'Works everywhere today (Claude, Cursor, Windsurf, Antigravity, ChatGPT MCP)',
              how: 'Paste one line telling your AI to connect to https://api.webvna.app/mcp — or click any Ask AI button.',
            },
            {
              layer: '2. Private Copy / Paste (~3 KB Summary & Spec JSON)',
              sees: 'Your private local antenna library in IndexedDB (never uploaded to any server)',
              where: 'Works in every browser today (Edge, Chrome, Brave, Arc, Safari) with zero plugins',
              how: 'Click Copy AI Summary to audit your drawer in any chat, or Copy AI Prompt → Paste AI JSON for RF specs.',
            },
            {
              layer: '3. In-Browser Bridge (window.__webvna & WebMCP)',
              sees: 'Direct live read/write access to your active app.webvna.app tab (local IndexedDB + live sweep)',
              where: 'Browser-embedded agents only (Antigravity browser, Claude in Chrome, ChatGPT Atlas, Chrome DevTools MCP, or WebMCP)',
              how: 'Automatic when an AI agent runs inside or attached to the tab — not needed for regular Edge/Chrome use.',
            },
          ]}
          columns={[
            { key: 'layer', header: 'AI Integration Layer' },
            { key: 'sees', header: 'What the AI Can See' },
            { key: 'where', header: 'Where It Works' },
            { key: 'how', header: 'How to Use It' },
          ]}
        />

        <Heading level={2}>1. Public Community DB via Remote MCP (Works Everywhere Today)</Heading>
        <Text type="body" display="block">
          You don&apos;t need to edit JSON config files or memorize tool names. Modern AI clients
          can connect to WebVNA&apos;s public, zero-auth MCP server automatically — or guide you in
          one step — and discover every capability on their own:
        </Text>

        <CodeBlock
          title="Paste this directly into Claude, Cursor, ChatGPT, or Antigravity"
          language="text"
          width="100%"
          code={`Connect to the public WebVNA MCP server at https://api.webvna.app/mcp (no API key needed) and tell me what you can help me with — or recommend the best measured 5.8 GHz antennas with low factory defect rates.`}
        />

        <Text type="body" display="block">
          Look for the purple <strong>Ask AI</strong> sparkle button across both{' '}
          <Code>app.webvna.app</Code> (Header, Library, Compare, Specs, Share DB) and{' '}
          <Code>webvna.app/antennas</Code> — hover for a quick hint, or click to copy a ready-made
          prompt pre-filled with your current antenna, measured SWR, and active bands.
        </Text>

        <Collapsible
          trigger={
            <Text weight="semibold">
              Manual MCP JSON Config &amp; Available Tools Reference (for clients without auto-add)
            </Text>
          }
          defaultIsOpen={false}
        >
          <VStack gap={3} paddingBlockStart={2}>
            <CodeBlock
              title="MCP Client Configuration (Streamable HTTP · Zero API Keys)"
              language="json"
              width="100%"
              code={`{
  "mcpServers": {
    "webvna": {
      "url": "https://api.webvna.app/mcp"
    }
  }
}`}
            />

            <Table
              idKey="tool"
              density="compact"
              data={[
                {
                  tool: 'search_antennas',
                  desc: 'Search community antennas by query, domain (rc/ham/free/iot/wifi/rf), application, polarization, connector, or measured-only flag — includes live qc defect summary.',
                },
                {
                  tool: 'get_antenna_detail',
                  desc: 'Fetch full RF specs, community healthy median curve checkpoints, subvariant breakdown (lengths/connectors), bandwidths (1.5:1 & 2.0:1), and qc defect rate.',
                },
                {
                  tool: 'compare_antennas',
                  desc: 'Compare 2–8 community antennas side-by-side at a target frequency range (MHz) with Avg/Max SWR, Mismatch Loss, Realized Gain, and qc warnings.',
                },
                {
                  tool: 'recommend_setup',
                  desc: 'Recommend top VTX, VRX, or HAM HT antennas for a band (e.g. fpv_58, ham_2m, lora_868) with polarization compatibility and qc defect awareness.',
                },
                {
                  tool: 'get_spec_research_prompt',
                  desc: 'Generate the official anti-hallucination spec JSON prompt (optionally accepting measured_min_swr & measured_min_swr_mhz to cross-check for factory defects).',
                },
                {
                  tool: 'webvna://taxonomy (Resource)',
                  desc: 'Complete 4-axis antenna taxonomy (domains, applications, band profiles, form factors, contextual connectors, and standard RF band presets).',
                },
              ]}
              columns={[
                { key: 'tool', header: 'MCP Tool / Resource' },
                { key: 'desc', header: 'Purpose' },
              ]}
            />
          </VStack>
        </Collapsible>

        <Heading level={2}>2. Your Private Local Library in Any Browser (Zero Plugins)</Heading>
        <Text type="body" display="block">
          Because your personal sweeps stay private in your browser, our remote server never sees
          them. When using Edge, Chrome, Brave, or Safari normally, two built-in copy/paste tools
          give any LLM instant understanding of your private collection:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Audit Your Whole Drawer (Copy AI Summary · ~3 KB JSON):</strong> Raw VNA backups
            with 17+ antennas × 1001 sweep points are megabytes — too big for chat. Click{' '}
            <strong>Copy AI Summary</strong> in <strong>Library</strong> or{' '}
            <strong>Compare → Advisor</strong> to copy a compact ~3 KB JSON digest of every unit&apos;s
            taxonomy, Unit Health, per-band SWR, realized gain, and VTX/VRX scores. Paste it into
            any AI chat (even better alongside WebVNA Remote MCP) to pick optimal TX+RX pairs or
            spot weak units.
          </li>
          <li>
            <strong>Research Verified RF Specs (Copy AI Prompt → Paste AI JSON):</strong> Open{' '}
            <strong>Library → Specs &amp; Radiation Pattern</strong> and click{' '}
            <strong>Copy AI Prompt</strong>. Paste it into Claude, ChatGPT, Gemini, or Cursor to
            extract verified Gain (<Code>dBi</Code> vs <Code>dBic</Code>), normalized Axial Ratio
            (dB), mandatory <Code>bandwidth.minMhz / maxMhz / specMaxSwr</Code> (for automatic QC
            defect detection), and optional 2D polar lobes. Click <strong>Paste AI JSON</strong> to
            validate and apply instantly.
          </li>
        </ul>

        <Heading level={2}>
          3. In-Browser Agents &amp; WebMCP (Experimental — Direct Tab Access)
        </Heading>
        <Banner
          status="info"
          title="Who is this for?"
          description="Regular desktop AI apps cannot peek inside a normal Chrome or Edge window for security reasons. This layer only applies when an AI agent runs directly inside your browser or is explicitly attached to your tab."
        />
        <Text type="body" display="block">
          If you use a <strong>browser-integrated AI agent</strong> — such as the{' '}
          <strong>Antigravity built-in browser</strong> (which also supports USB Web Serial!),{' '}
          <strong>Claude in Chrome</strong>, <strong>ChatGPT Atlas / OpenAI browser agents</strong>,{' '}
          <strong>Chrome DevTools MCP</strong>, or a browser with the emerging{' '}
          <strong>WebMCP</strong> standard (<Code>navigator.modelContext</Code>) enabled — WebVNA
          exposes a clean structured JavaScript &amp; WebMCP interface inside the active{' '}
          <Code>app.webvna.app</Code> tab.
        </Text>
        <Text type="body" display="block">
          Instead of making the agent squint at screenshots or click buttons blindly, it can read
          your private local library, compute Link Budgets, switch workspaces, and even save
          researched <Code>AntennaSpec</Code> JSON directly back into your IndexedDB in one call:
        </Text>

        <CodeBlock
          title="Browser Agent API (window.__webvna & navigator.modelContext on app.webvna.app)"
          language="javascript"
          width="100%"
          code={`// Discover all available methods
window.__webvna.help();

// Compact ~3 KB summary of all locally saved antennas
await window.__webvna.getAiSummary();

// Rank all local antennas on FPV 5.8G Raceband (VTX & VRX scores)
await window.__webvna.analyzeBand('fpv_raceband');

// Compute TX + RX Link Budget between two local antenna IDs
await window.__webvna.computeLinkBudget(txId, rxId, 'fpv_raceband');

// Apply verified AntennaSpec JSON directly to a local unit in IndexedDB
await window.__webvna.setAntennaSpec(antennaId, specJson);`}
        />
      </VStack>
    ),
  },

  {
    id: 'calibration',
    group: 'Reference',
    title: 'Calibration & Accurate Measurements (VHF to 6 GHz)',
    shortTitle: 'Calibration & Tips',
    summary:
      'On-device vs browser 1-port SOL calibration, reference plane hygiene, adapters, hand-capacitance effects, and HAM HT counterpoise tips.',
    keywords: ['calibration', 'sol', 'open', 'short', 'load', 'adapter', 'hand', '5.8', 'ham', 'counterpoise', 'accuracy'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          A VNA is only as accurate as its calibration plane. WebVNA supports both{' '}
          <strong>on-device calibration</strong> (automatically applied by stock LiteVNA-64 and
          DipStick firmware) and an optional <strong>Browser 1-Port SOL Calibration</strong> (click{' '}
          <strong>Tools → 1-Port SOL Calibration</strong>) for custom test fixtures or uncalibrated
          sweeps.
        </Text>

        <CalibrationPlaneDiagram />

        <Heading level={2}>Best Practices at 2.4 – 6 GHz (FPV / Wi-Fi)</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Don&apos;t hold the VNA or antenna in your hand:</strong> Your body acts as a
            lossy dielectric and counterpoise, easily shifting resonance by 100+ MHz and altering
            SWR. Rest the VNA on a wooden/plastic desk or tripod with the antenna in free space,
            away from laptops, metal lamps, and monitors.
          </li>
          <li>
            <strong>Calibrate at the exact connector plane:</strong> At 5.8 GHz a quarter wavelength
            in coax is only ~9 mm. Always include your short test coax or SMA adapter during
            Open/Short/Load calibration so the reference plane sits right where the antenna screws
            in.
          </li>
          <li>
            <strong>Can&apos;t calibrate an uFL pigtail?</strong> Use{' '}
            <strong>Electrical Delay</strong> to rotate the Smith chart phase back to the antenna,
            and keep in mind a 10–15 cm uFL 1.13 mm pigtail adds ~0.4–0.6 dB one-way loss at
            5.8 GHz (which makes SWR measured at the VNA appear slightly better than at the antenna
            itself).
          </li>
          <li>
            <strong>Use averaging (2–4×) above 3.5 GHz:</strong> LiteVNA-64 switches harmonic
            ranges at high frequencies where noise rises slightly. Setting Averaging to 2–3 in Sweep
            Settings (or enabling Light/Med smoothing) gives crisp, repeatable curves.
          </li>
        </ul>

        <Heading level={2}>Special Tip for HAM Handheld (HT) Whip Antennas (2m / 70cm)</Heading>
        <Text type="body" display="block">
          Unlike balanced FPV dipoles or circular-polarized antennas, a handheld VHF/UHF whip (e.g.
          Diamond SRH77CA, Nagoya NA-771, Signal Stick) is an <strong>unbalanced monopole</strong>{' '}
          that relies on the radio chassis and your hand/body as the other half of the antenna
          (counterpoise). Testing a 2m whip on an isolated plastic desk often shows artificially high
          SWR (&gt; 2.5) and a frequency shift — attach a ~48 cm rat-tail counterpoise wire to Port
          1 ground (or note <em>Handheld</em> in your mount environment) for realistic HT results!
        </Text>

        <Blockquote>
          Always calibrate with the same SOL standards (Open, Short, 50 Ω Load) over the exact
          frequency span you intend to measure, and verify immediately by re-measuring the 50 Ω Load
          — it should sit tightly at the center of the Smith chart with SWR &lt; 1.05.
        </Blockquote>
      </VStack>
    ),
  },

  {
    id: 'faq',
    group: 'Reference',
    title: 'Troubleshooting, Privacy & Architecture',
    shortTitle: 'FAQ & Privacy',
    summary:
      'Common USB issues, local-first privacy guarantees, opt-in Community DB architecture, and offline PWA usage.',
    keywords: ['faq', 'troubleshoot', 'privacy', 'security', 'offline', 'port', 'missing', 'windows', 'data', 'backup'],
    render: () => (
      <VStack gap={4}>
        <Heading level={2}>Frequently Asked Questions</Heading>

        <Collapsible trigger={<Text weight="semibold">My VNA does not show up in the browser serial picker</Text>} defaultIsOpen>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              1. Verify you are using a data USB-C cable (try another cable or port). 2. Make sure
              the VNA is powered on and not in DFU/bootloader mode. 3. Close other serial tools
              (NanoVNA-Saver, NanoVNA-App, PuTTY, Arduino IDE). 4. On Linux, confirm your account is
              in the <Code>dialout</Code> group.
            </Text>
          </VStack>
        </Collapsible>

        <Collapsible trigger={<Text weight="semibold">Why does my LiteVNA show &ldquo;PC CONNECTED&rdquo; and ignore buttons?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              While WebVNA is sweeping, the VNA pauses its local screen sweeps so PC commands have
              exclusive control of the synthesizer and ADC. Click <strong>Disconnect</strong> in
              WebVNA, unplug USB, or wait 10 seconds after the last sweep and DipStick automatically
              returns to normal standalone operation (and restores its default TX output power).
            </Text>
          </VStack>
        </Collapsible>

        <Collapsible trigger={<Text weight="semibold">Where are my saved antennas, specs, and calibrations stored?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              100% locally inside your browser (<Code>IndexedDB</Code> for saved antenna sweeps,
              specs, taxonomy, polar images, and Community DB manage links;{' '}
              <Code>localStorage</Code> for Antenna Type Bands, layout, and browser calibration).
              Nothing is uploaded unless you explicitly click <strong>Share DB</strong> to
              contribute a specific sweep to the open CC0 Community Antenna Database.
            </Text>
          </VStack>
        </Collapsible>

        <Collapsible trigger={<Text weight="semibold">How do I move my Antenna Library to another computer?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              Open <strong>Library</strong> and click the <strong>Download Backup</strong> icon in
              the left sidebar header to save a single <Code>.json</Code> archive containing all
              sweeps, specs, taxonomy tags, and Community DB manage tokens. On your other computer,
              click <strong>Import Backup</strong> to restore everything losslessly.
            </Text>
          </VStack>
        </Collapsible>

        <Collapsible trigger={<Text weight="semibold">Does WebVNA work completely offline in the field?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              Yes! After visiting <Code>https://app.webvna.app</Code> once (or installing it as a
              PWA), all assets are cached locally by the Service Worker. You can open the app at an
              FPV flying field or mountain summit with zero internet connection and connect straight
              to your VNA over USB. Only Community DB sync/sharing requires internet access.
            </Text>
          </VStack>
        </Collapsible>

        <Divider />

        <Banner
          status="success"
          title="Local-First Security & Privacy Architecture"
          description="WebVNA is served as pure static assets with a strict Content-Security-Policy and zero cookies. All RF sweeps and libraries stay on your device; optional Community DB contributions require no account and are protected by hashed capability tokens. Uses cookieless Cloudflare Web Analytics on the docs site for aggregate visit counts only."
        />

        <Banner
          status="info"
          title="Found a bug or missing an RF band?"
          description="WebVNA is open source on GitHub. Report USB/firmware quirks, suggest new EU/US RF band sets, or attach a .s1p file in our structured issue tracker."
          endContent={
            <HStack gap={2}>
              <Button
                variant="secondary"
                size="sm"
                label="GitHub Repo"
                href="https://github.com/haplm/webvna"
              />
              <Button
                variant="primary"
                size="sm"
                label="Report Issue"
                href="https://github.com/haplm/webvna/issues/new/choose"
              />
            </HStack>
          }
        />
      </VStack>
    ),
  },
];
