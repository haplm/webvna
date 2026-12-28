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
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import {
  CalibrationPlaneDiagram,
  DocScreenshot,
  FilterChokeWiringDiagram,
  SmithGuideDiagram,
  TdrWiringDiagram,
} from '../components/ManualVisuals';

export interface ManualSection {
  id: string;
  group: 'Getting Started' | 'Operating Modes' | 'RF Reference & Care';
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
    summary: 'Launch WebVNA in seconds over USB Web Serial — zero desktop drivers, zero accounts, 100% client-side.',
    keywords: ['start', 'browser', 'chrome', 'edge', 'pwa', 'install', 'demo', 'privacy'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          WebVNA is a browser-based Vector Network Analyzer workbench for{' '}
          <strong>LiteVNA-64</strong> and <strong>NanoVNA-V2 (S-A-A-2)</strong> hardware. It talks
          directly to your instrument over the native V2 binary USB protocol using the browser&apos;s{' '}
          <Code>Web Serial API</Code> — nothing is uploaded to any server, and every measurement stays
          in your local browser storage.
        </Text>

        <Banner
          status="info"
          title="Try it right away without hardware"
          description={`Open ${APP_URL} and click Sweep without plugging in a VNA to explore every chart, band preset, TDR view, and multi-antenna comparison using realistic synthetic RF data.`}
        />

        <DocScreenshot
          src="/images/analyzer.jpg"
          alt="WebVNA Analyzer workspace with DJI O4 5.1 and 5.8 GHz Band Match, Smith Chart, Return Loss, and VSWR"
          caption="WebVNA Analyzer running in the browser: left Band Match sidebar, 3-chart S11 layout (Smith, Return Loss, VSWR), and single-row instrument toolbar."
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
              notes: 'Can import .s1p/.s2p files and inspect saved comparisons, but cannot open USB ports',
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
    summary: 'Supported VNA models, LiteVNA-64 DipStick firmware compatibility, and USB setup on macOS, Windows 11, and Linux.',
    keywords: ['usb', 'connect', 'litevna', 'nanovna', 'v2', 'dipstick', 'linux', 'windows', 'macos', 'dialout'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          WebVNA speaks the standard <strong>NanoVNA-V2 / LiteVNA binary protocol</strong> (register
          read/write + 32-byte FIFO frames over 115200 baud USB CDC-ACM). Any instrument speaking
          this wire protocol works out of the box:
        </Text>

        <Table
          idKey="model"
          density="compact"
          data={[
            {
              model: 'LiteVNA-64 (Stock Firmware)',
              range: '50 kHz – 6.3 GHz',
              notes: 'Full S11 + S21 support, battery voltage telemetry, TX power control',
            },
            {
              model: 'LiteVNA-64 (DipStick PC-Link Firmware)',
              range: '50 kHz – 6.3 GHz',
              notes: 'Shows PC CONNECTED screen, auto-applies on-device DipStick cal, restores TX power on exit',
            },
            {
              model: 'NanoVNA-V2 / S-A-A-2 / V2 Plus4',
              range: '50 kHz – 4.4 GHz',
              notes: 'Standard V2 binary protocol (VID 0x04B4 / PID 0x0008)',
            },
          ]}
          columns={[
            { key: 'model', header: 'Instrument / Firmware' },
            { key: 'range', header: 'Frequency Range' },
            { key: 'notes', header: 'Capabilities' },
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
    summary: 'New to VNAs? Plain-English explanations of S11/S21, SWR, Return Loss, Smith Charts, Reference Planes, TDR, Velocity Factor, and Chokes — plus the best external resources.',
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
                signal <em>bounces back</em> into Port 1 instead of leaving into the air. Used for{' '}
                <strong>antennas</strong> and <strong>single-port cable TDR</strong>. Lower bounce
                = better match.
              </Text>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={2}>
              <Badge variant="purple" label="S21 · Port 1 → Port 2 (Through)" />
              <Text type="supporting" display="block">
                <strong>S21</strong> measures how much signal makes it <em>through</em> a component
                from Port 1 to Port 2. Used for <strong>filters</strong>,{' '}
                <strong>common-mode chokes / baluns</strong>, attenuators, and measuring insertion
                loss.
              </Text>
            </VStack>
          </Card>
        </Grid>

        <Heading level={2}>2. SWR, Return Loss &amp; Power — What Numbers Actually Matter?</Heading>
        <Text type="body" display="block">
          <strong>VSWR (SWR)</strong>, <strong>Return Loss (dB)</strong>,{' '}
          <strong>Reflected %</strong>, and <strong>Mismatch Loss (dB)</strong> are all four
          different ways of expressing the exact same reflection ratio <Code>|S11|</Code>. Many
          beginners panic when an antenna reads 1.7 instead of 1.1 — look at how little power is
          actually lost:
        </Text>

        <Table
          idKey="swr"
          density="compact"
          data={[
            { swr: '1.00 : 1', rl: '−∞ dB', refl: '0.0%', deliv: '100.0%', loss: '0.00 dB', verdict: 'Theoretical perfection (ideal 50 Ω resistor)' },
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
          title="Key takeaway for FPV & HAM builders"
          description="Going from SWR 1.8 to SWR 1.2 only recovers ~0.33 dB (~7% power) — barely measurable in range. A good radiation pattern, clean connector, and low-loss pigtail matter far more than chasing SWR 1.05."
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
            If you zero the scale with the <strong>empty bowl on it</strong>, pouring flour in shows
            only the weight of the flour. In RF terms, calibrating with Open / Short / 50 Ω Load at
            the <em>end of your SMA adapter or test cable</em> puts the{' '}
            <strong>reference plane</strong> right where your antenna screws in — the adapter
            disappears from the measurement.
          </li>
          <li>
            If you zero the scale <strong>without the bowl</strong> (calibrating directly on Port 1)
            and then add an SMA barrel or uFL pigtail to connect your antenna, you are measuring the
            adapter <em>plus</em> the antenna. At 5.8 GHz, just 9 mm of coax is a quarter
            wavelength, spinning the impedance trace halfway around the Smith Chart!
          </li>
          <li>
            <strong>When you can&apos;t calibrate an uFL pigtail:</strong> Use{' '}
            <strong>Tools → Electrical Delay</strong> to mathematically rotate the phase back to the
            antenna, and remember a typical 10–15 cm uFL 1.13 mm pigtail adds ~0.4–0.6 dB one-way
            loss at 5.8 GHz (which slightly &ldquo;flattens&rdquo; measured SWR).
          </li>
        </ul>

        <Heading level={2}>5. Wideband Antennas &amp; Why Bands Look Wider Than Channels</Heading>
        <Text type="body" display="block">
          Users testing dual-band FPV antennas (such as <strong>DJI O4 5.1 GHz + 5.8 GHz</strong>)
          often notice two surprises:
        </Text>
        <ul className="webvna-docs-list">
          <li>
            <strong>Why are there only 3–4 channels inside 125 MHz (5.725–5.850 GHz)?</strong>{' '}
            Unlike narrowband FM voice (12.5 kHz) or analog FPV (~20 MHz), digital HD links like DJI
            O4 transmit wide <strong>20, 40, or 60 MHz</strong> OFDM channels — so each channel
            marker represents the center of a wide block of spectrum, with guard bands at the edges
            for regulatory compliance.
          </li>
          <li>
            <strong>Why does a &ldquo;5.8 GHz&rdquo; dual-band antenna dip lowest around 5.2 GHz?</strong>{' '}
            Covering 5.15–5.85 GHz (~13% fractional bandwidth) requires a compromise design.
            Manufacturers often center the broadest low-SWR valley around 5.2–5.5 GHz so both 5.1 GHz
            (SWR ~1.3) and 5.8 GHz (SWR ~1.6–1.9) remain comfortably flyable.
          </li>
        </ul>

        <Heading level={2}>6. Cable TDR, Velocity Factor &amp; Common-Mode Chokes</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>TDR (Time Domain Reflectometry):</strong> Works like radar inside a cable.
            WebVNA sweeps hundreds of frequencies, converts them via an Inverse FFT into travel time
            in nanoseconds, and finds where the wave bounced back — positive peak (<Code>+ρ</Code>)
            = broken/open cable, negative peak (<Code>−ρ</Code>) = pinched/shorted cable.
          </li>
          <li>
            <strong>Velocity Factor (VF):</strong> Radio waves travel slower inside coax plastic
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
        <Text type="supporting" display="block">
          Want to go deeper? These free, community-trusted resources explain RF measurement theory
          clearly without textbook fluff:
        </Text>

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
                  The classic reference database of measured ferrite toroid choking impedance across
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
    id: 'analyzer',
    group: 'Operating Modes',
    title: 'Analyzer Mode',
    shortTitle: 'Analyzer',
    summary: 'Multi-chart RF workbench with Smith Chart, VSWR, Return Loss, S21 LogMag, drag-to-zoom, smoothing, and Electrical Delay.',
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
          alt="WebVNA Analyzer showing 3-chart S11 layout and More menu"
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
    id: 'tune',
    group: 'Operating Modes',
    title: 'Antenna Check & Acoustic Live Tune',
    shortTitle: 'Live Tune',
    summary: 'DipStick-inspired tuning assistant with physical shorten/lengthen guidance and hands-free Web Audio SWR pitch feedback.',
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
        <Text type="body" display="block">
          WebVNA compares your global minimum SWR dip against the target band center:
        </Text>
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
    summary: 'Measure coax length, open/short faults, one-way attenuation in dB/m, characteristic impedance Z0, and true Velocity Factor.',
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
        <Text type="body" display="block">
          Not sure whether a mystery cable is <strong>50 Ω</strong> or <strong>75 Ω</strong>, or
          want its exact Velocity Factor? Switch to the <strong>Coax Test (Z₀ &amp; VF)</strong>{' '}
          sub-tab:
        </Text>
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
    summary: 'Two-port S21 measurement with 1-click THRU normalization, automatic LPF/HPF/BPF/Notch analysis, and common-mode choke rating.',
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
        <Text type="body" display="block">
          Insert your filter between Port 1 and Port 2 and click <strong>Measure DUT</strong>.
          WebVNA automatically classifies the filter and annotates its key parameters on both the{' '}
          <strong>S21 Gain/Insertion</strong> chart and <strong>S11 Return Loss</strong> chart:
        </Text>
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
    id: 'compare',
    group: 'Operating Modes',
    title: 'Antenna Library & Side-by-Side Compare',
    shortTitle: 'Compare & Library',
    summary: 'Save individual antenna units (#1, #2…) into IndexedDB and compare overlays, channel parameters, and SWR heatmaps.',
    keywords: ['compare', 'library', 'indexeddb', 'save', 'unit', 'heatmap', 'smooth', 'ranking'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          When you own multiple copies of the same antenna model (for example, four 5.8 GHz FPV
          antennas from the same batch), small manufacturing tolerances can create big SWR
          differences. <strong>Compare</strong> lets you catalog every individual unit and pick the
          best performer for each band or channel.
        </Text>

        <DocScreenshot
          src="/images/compare.jpg"
          alt="WebVNA Compare mode overlaying two MOMODA 2 antenna units (#1 vs #2) on VSWR, Return Loss, and Smith Chart"
          caption="Comparing two units of the same antenna model (MOMODA 2 #1 vs #2) across DJI O4 5.1 GHz and 5.8 GHz bands with a synchronized Ch1 comparison marker."
        />

        <Heading level={2}>Saving Individual Units (#1, #2, …)</Heading>
        <ol className="webvna-docs-list">
          <li>
            Measure an antenna in <strong>Analyzer</strong> (or <strong>Tune</strong>) and click{' '}
            <strong>Save Antenna</strong> in the top bar.
          </li>
          <li>
            Enter or autocomplete the <strong>Model Name</strong> (e.g.{' '}
            <Code>MOMODA 2 (4.9-6G)</Code>). WebVNA automatically suggests the next free{' '}
            <strong>Unit #</strong> (<Code>#1</Code>, <Code>#2</Code>, <Code>#3</Code>…).
          </li>
          <li>
            Add optional notes (e.g. <em>RHCP SMA, 150 mm stalk</em>) and pick a trace color. The
            raw measurement is saved locally in your browser&apos;s <Code>IndexedDB</Code>.
          </li>
        </ol>

        <Heading level={2}>Side-by-Side Analysis Tools</Heading>
        <ul className="webvna-docs-list">
          <li>
            <strong>Band View &amp; Smoothing:</strong> Zoom all overlay charts instantly to{' '}
            <Code>Full Span</Code>, <Code>All Active Bands</Code>, or any individual band, and
            enable Gaussian <strong>Smooth</strong> (<Code>Light / Med / Strong / Max</Code>) to
            make dense multi-antenna curves effortless to read.
          </li>
          <li>
            <strong>Channel Parameters Card (beside Smith Chart):</strong> Click any channel pill
            (e.g. <Code>Ch1</Code>, <Code>R4</Code>) or click directly in any chart to rank all
            selected units by SWR, Δ vs Best, Return Loss, Reflected %, Mismatch Loss, Impedance{' '}
            <Code>R ± jX Ω</Code>, and equivalent L/C. Click the maximize button on this card (or on
            any chart) to expand it to full-screen tabular view.
          </li>
          <li>
            <strong>Per-Band Rankings &amp; Channel SWR Heatmap:</strong> Below the charts, each
            active band shows an aggregate ranking table (Min/Avg/Max SWR, % ≤ 1.5, Grade) followed
            by a per-channel SWR matrix highlighting the winning unit on every channel.
          </li>
        </ul>
      </VStack>
    ),
  },

  {
    id: 'rf-catalog',
    group: 'RF Reference & Care',
    title: 'Unified 62-Set EU / US RF Catalog',
    shortTitle: 'RF Catalog',
    summary: 'Built-in EU and US band and channel definitions covering FPV, Amateur Radio, License-Free, IoT/LoRa, Wi-Fi, and Aviation.',
    keywords: ['catalog', 'bands', 'markers', 'eu', 'us', 'fpv', 'dji', 'o4', 'raceband', 'ham', 'pmr', 'wifi', 'lora'],
    render: () => (
      <VStack gap={4}>
        <Text type="body" display="block">
          Click <strong>Bands</strong> or <strong>Markers</strong> in the top bar to open the
          unified RF Catalog. Every catalog entry can be added either as a shaded{' '}
          <strong>Band + Channel Markers</strong> (with automatic Band Match statistics) or as{' '}
          <strong>Standalone Markers</strong>.
        </Text>

        <Table
          idKey="domain"
          density="compact"
          data={[
            {
              domain: 'FPV & Drones',
              examples: 'DJI O4 / O3 (5.1 GHz Ch36–48 & 5.8 GHz Ch1–3 / 40-60), Analog Raceband R1–R8, FatShark F1–F8, Boscam A/B/E, Lowband, ExpressLRS 2.4 GHz & 868/915 MHz, Crossfire, 1.3 GHz Video',
            },
            {
              domain: 'Amateur Radio (HAM)',
              examples: 'Full HF (160m–10m), VHF (6m, 2m, 1.25m US), UHF (70cm, 33cm US, 23cm), and SHF (13cm, 9cm, 6cm) with accurate EU (IARU R1) vs US (FCC) band edges',
            },
            {
              domain: 'License-Free / PMR / CB',
              examples: 'PMR446 (16 channels), CB 27 MHz (40 ch EU/US), LPD433, FRS & GMRS (US), MURS (US)',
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
              domain: 'Aviation & Satellites',
              examples: 'ADS-B 1090 MHz, UAT 978 MHz, Airband 118–137 MHz, NOAA APT 137 MHz, GPS L1 1575.42 MHz, QO-100',
            },
          ]}
          columns={[
            { key: 'domain', header: 'Domain' },
            { key: 'examples', header: 'Included Sets (EU / US Region Switchable)' },
          ]}
        />

        <Text type="body" display="block">
          You can also save your own custom band combinations or standalone marker sets inside the
          catalog modal — they are stored persistently in <Code>localStorage</Code>.
        </Text>
      </VStack>
    ),
  },

  {
    id: 'calibration',
    group: 'RF Reference & Care',
    title: 'Calibration & Accurate 5.8 GHz Measurements',
    shortTitle: 'Calibration & Tips',
    summary: 'On-device vs browser 1-port SOL calibration, reference plane hygiene, adapters, and hand-capacitance effects.',
    keywords: ['calibration', 'sol', 'open', 'short', 'load', 'adapter', 'hand', '5.8', 'accuracy'],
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

        <Heading level={2}>Best Practices at 2.4 – 6 GHz</Heading>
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
    group: 'RF Reference & Care',
    title: 'Troubleshooting, Privacy & Architecture',
    shortTitle: 'FAQ & Privacy',
    summary: 'Common USB issues, offline privacy guarantees, and how WebVNA runs 100% inside your browser.',
    keywords: ['faq', 'troubleshoot', 'privacy', 'security', 'offline', 'port', 'missing', 'windows', 'data'],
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

        <Collapsible trigger={<Text weight="semibold">Where are my saved antennas and calibrations stored?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              100% locally inside your browser (<Code>IndexedDB</Code> for saved antenna sweeps,{' '}
              <Code>localStorage</Code> for band presets, layout, and browser calibration).{' '}
              <Code>app.webvna.app</Code> has no backend server, no database, no analytics scripts,
              and no cookies — your RF measurements never leave your computer. This documentation
              site (<Code>webvna.app</Code>) uses cookieless Cloudflare Web Analytics strictly for
              aggregate pageview counts with no cookies or personal data.
            </Text>
          </VStack>
        </Collapsible>

        <Collapsible trigger={<Text weight="semibold">Does WebVNA work completely offline in the field?</Text>} defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            <Text type="supporting" display="block">
              Yes! After visiting <Code>https://app.webvna.app</Code> once (or installing it as a
              PWA), all assets are cached locally by the Service Worker. You can open the app at an
              FPV flying field or mountain summit with zero internet connection and connect straight
              to your VNA over USB.
            </Text>
          </VStack>
        </Collapsible>

        <Divider />

        <Banner
          status="success"
          title="Zero-Server Security & Privacy Architecture"
          description="app.webvna.app is served as pure static assets with a strict script-src 'self' Content-Security-Policy (zero third-party scripts, zero external fonts, zero trackers). Web Serial requires explicit user gesture and port selection for every session."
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
