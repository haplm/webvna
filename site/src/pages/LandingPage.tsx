import React from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Cable,
  Database,
  Filter,
  GitCompareArrows,
  Layers,
  Radio,
  ShieldCheck,
  Usb,
} from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Code } from '@astryxdesign/core/Code';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VnaHeroPreview } from '../components/VnaHeroPreview';

const APP_URL = 'https://app.webvna.app';
const GITHUB_URL = 'https://github.com/haplm/webvna';
const ISSUES_URL = 'https://github.com/haplm/webvna/issues/new/choose';

interface LandingPageProps {
  onOpenDocs: (sectionId?: string) => void;
  onOpenAntennas: () => void;
}

const FEATURES = [
  {
    icon: Activity,
    badge: 'Analyzer',
    badgeVariant: 'info' as const,
    title: 'Multi-Chart RF Workbench',
    desc: 'Live Smith Chart, S11 VSWR, Return Loss, and S21 LogMag with drag-to-zoom resweep, non-destructive complex Gaussian smoothing, Electrical Delay (ps/mm), and 1-click PNG reports.',
    docId: 'analyzer',
    appPath: '/analyzer',
  },
  {
    icon: Radio,
    badge: 'Live Tune',
    badgeVariant: 'success' as const,
    title: 'Acoustic Hands-Free Antenna Tuning',
    desc: 'Select any target band and get actionable shorten/lengthen trim advice plus real-time Web Audio pitch & Geiger pulse feedback so you can tune antennas without watching the screen.',
    docId: 'tune',
    appPath: '/tune',
  },
  {
    icon: Cable,
    badge: 'Cable & TDR',
    badgeVariant: 'cyan' as const,
    title: 'IFFT TDR, Loss & Coax Z₀ Test',
    desc: 'Locate cable ends or faults down to ~1.8 cm with Open/Short polarity detection, measure one-way coax attenuation (dB & dB/m), and solve unknown Z₀ (50 Ω vs 75 Ω) and Velocity Factor.',
    docId: 'cable',
    appPath: '/cable',
  },
  {
    icon: Filter,
    badge: 'Filter & Choke',
    badgeVariant: 'purple' as const,
    title: 'Automatic S21 Filter & Balun Check',
    desc: '1-click THRU normalization, automatic LPF/HPF/BPF/Notch topology detection with −3 dB cutoffs and Q factor, plus common-mode choke impedance |Z| ratings across all active bands.',
    docId: 'filter',
    appPath: '/filter',
  },
  {
    icon: GitCompareArrows,
    badge: 'Compare',
    badgeVariant: 'orange' as const,
    title: 'Antenna Library & Side-by-Side Compare',
    desc: 'Save individual units (#1, #2, #3…) into local IndexedDB, overlay curves on VSWR/RL/Smith charts, inspect ranked channel parameters, and spot winners in per-channel SWR heatmaps.',
    docId: 'compare',
    appPath: '/compare',
  },
  {
    icon: Layers,
    badge: '62 RF Sets',
    badgeVariant: 'yellow' as const,
    title: 'Unified EU / US RF Band Catalog',
    desc: 'Built-in channel & band definitions for DJI O4 (5.1 & 5.8 GHz), FPV Raceband/FatShark, ExpressLRS, Amateur Radio HF–SHF, PMR446, LoRa/Meshtastic, Wi-Fi 2.4/5/6 GHz, and ADS-B.',
    docId: 'rf-catalog',
    appPath: null as string | null,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenDocs, onOpenAntennas }) => {
  return (
    <main>
      {/* HERO */}
      <section className="webvna-hero-glow" style={{ paddingBlock: '56px 48px' }}>
        <div className="webvna-container webvna-hero-inner">
          <VStack gap={5} align="center">
            <HStack gap={2} wrap="wrap" justify="center">
              <Badge variant="info" label="Web Serial API" />
              <Badge variant="success" label="100% Client-Side & Free" />
              <Badge variant="neutral" label="Installable Offline PWA" />
            </HStack>

            <VStack gap={3} align="center" maxWidth={780}>
              <Heading level={1} type="display-1" justify="center" textWrap="balance">
                Modern Vector Network Analyzer right in your browser
              </Heading>
              <Text type="large" color="secondary" justify="center" textWrap="pretty">
                Plug in your <strong>LiteVNA-64</strong> or <strong>NanoVNA-V2</strong> over USB-C.
                Measure antennas, tune hands-free with audio pitch, run IFFT cable TDR, verify S21
                filters &amp; chokes, and compare antenna batches side by side — with zero desktop
                installs.
              </Text>
            </VStack>

            <HStack gap={3} wrap="wrap" justify="center">
              <Button
                variant="primary"
                size="lg"
                label="Launch WebVNA"
                href={APP_URL}
                endContent={<ArrowRight size={16} />}
              />
              <Button
                variant="secondary"
                size="lg"
                label="Community Antenna DB"
                icon={<Database size={16} />}
                onClick={onOpenAntennas}
              />
              <Button
                variant="secondary"
                size="lg"
                label="Read User Manual"
                icon={<BookOpen size={16} />}
                onClick={() => onOpenDocs('overview')}
              />
              <Button
                variant="ghost"
                size="lg"
                label="New to VNAs? RF Basics"
                onClick={() => onOpenDocs('rf-basics')}
              />
            </HStack>

            <div style={{ width: '100%', marginTop: 12 }}>
              <VnaHeroPreview />
            </div>
          </VStack>
        </div>
      </section>

      <Divider />

      {/* 3-STEP QUICK START */}
      <section style={{ paddingBlock: '48px' }}>
        <div className="webvna-container">
          <VStack gap={5}>
            <VStack gap={1}>
              <Text type="label" color="accent">
                ZERO SETUP WORKFLOW
              </Text>
              <Heading level={2}>From USB plug-in to RF insight in 10 seconds</Heading>
            </VStack>

            <Grid columns={{ minWidth: 260, max: 3 }} gap={4}>
              <Card padding={4}>
                <VStack gap={2}>
                  <HStack gap={2} align="center">
                    <Badge variant="info" label="Step 1" />
                    <Usb size={16} />
                  </HStack>
                  <Heading level={3}>Connect over USB-C</Heading>
                  <Text type="supporting" display="block">
                    Plug your LiteVNA-64 (stock or DipStick firmware) or NanoVNA-V2 into macOS,
                    Windows 11, or Linux. No vendor drivers or Python environments required.
                  </Text>
                </VStack>
              </Card>

              <Card padding={4}>
                <VStack gap={2}>
                  <HStack gap={2} align="center">
                    <Badge variant="success" label="Step 2" />
                    <Activity size={16} />
                  </HStack>
                  <Heading level={3}>Pick a Band &amp; Sweep</Heading>
                  <Text type="supporting" display="block">
                    Choose DJI O4, Raceband, HAM, LoRa, or Wi-Fi from the 62-set EU/US catalog and
                    sweep up to 6.3 GHz with live Band Match grading and channel readouts.
                  </Text>
                </VStack>
              </Card>

              <Card padding={4}>
                <VStack gap={2}>
                  <HStack gap={2} align="center">
                    <Badge variant="purple" label="Step 3" />
                    <ShieldCheck size={16} />
                  </HStack>
                  <Heading level={3}>Tune, Compare &amp; Export</Heading>
                  <Text type="supporting" display="block">
                    Save individual antenna units (#1, #2…) locally in IndexedDB, compare them in
                    smoothed overlays, or export Touchstone <Code>.s1p</Code> &amp; PNG reports.
                  </Text>
                </VStack>
              </Card>
            </Grid>
          </VStack>
        </div>
      </section>

      <Divider />

      {/* FEATURE GRID */}
      <section style={{ paddingBlock: '56px' }}>
        <div className="webvna-container">
          <VStack gap={5}>
            <VStack gap={1}>
              <Text type="label" color="accent">
                FIVE SPECIALIZED WORKSPACES
              </Text>
              <Heading level={2}>Everything you need on the RF bench or in the field</Heading>
              <Text type="body" color="secondary">
                Combines full VNA graphical analysis with task-focused DipStick workflows that
                answer practical RF questions directly.
              </Text>
            </VStack>

            <Grid columns={{ minWidth: 300, max: 3 }} gap={4}>
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title} padding={5}>
                    <VStack gap={3} height="100%" justify="between">
                      <VStack gap={2}>
                        <HStack gap={2} align="center" justify="between">
                          <Badge variant={f.badgeVariant} label={f.badge} />
                          <Icon size={18} />
                        </HStack>
                        <Heading level={3}>{f.title}</Heading>
                        <Text type="supporting" display="block">
                          {f.desc}
                        </Text>
                      </VStack>
                      <HStack gap={2} wrap="wrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          label="Read guide"
                          endContent={<ArrowRight size={14} />}
                          onClick={() => onOpenDocs(f.docId)}
                        />
                        {f.appPath && (
                          <Button
                            variant="secondary"
                            size="sm"
                            label="Open mode"
                            href={`${APP_URL}${f.appPath}`}
                          />
                        )}
                      </HStack>
                    </VStack>
                  </Card>
                );
              })}
            </Grid>
          </VStack>
        </div>
      </section>

      <Divider />

      {/* COMPATIBILITY TABLE */}
      <section style={{ paddingBlock: '48px' }}>
        <div className="webvna-container">
          <VStack gap={4}>
            <VStack gap={1}>
              <Text type="label" color="accent">
                COMPATIBILITY &amp; PRIVACY
              </Text>
              <Heading level={2}>Built for V2 binary VNAs — private by architecture</Heading>
            </VStack>

            <Table
              idKey="item"
              density="balanced"
              data={[
                {
                  item: 'Supported Hardware',
                  detail: 'LiteVNA-64 (50 kHz – 6.3 GHz, stock or DipStick PC-Link firmware), NanoVNA-V2 / S-A-A-2 (50 kHz – 4.4 GHz)',
                },
                {
                  item: 'Desktop Browsers',
                  detail: 'Chrome, Edge, Brave, Arc (Web Serial API on macOS, Windows 11, Linux). Offline Touchstone viewer in all browsers.',
                },
                {
                  item: 'Data & Privacy',
                  detail: '100% client-side RF processing. No accounts, no backend database, no cookies — measurements stay in local IndexedDB. Uses cookieless Cloudflare Web Analytics for basic visit counts only.',
                },
                {
                  item: 'File Formats',
                  detail: 'Import & export standard Touchstone (.s1p / .s2p) and high-resolution composite PNG reports.',
                },
              ]}
              columns={[
                { key: 'item', header: 'Category' },
                { key: 'detail', header: 'Details' },
              ]}
            />

            <Banner
              status="info"
              title="Ready to measure?"
              description="Open the app in Chrome, Edge, Brave, or Arc — or explore the interactive demo even before plugging in your VNA."
              endContent={
                <Button
                  variant="primary"
                  size="sm"
                  label="Launch WebVNA"
                  href={APP_URL}
                  endContent={<ArrowRight size={14} />}
                />
              }
            />
          </VStack>
        </div>
      </section>

      <Divider />

      {/* FOOTER */}
      <footer style={{ paddingBlock: '28px' }}>
        <div className="webvna-container">
          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <HStack gap={2} align="center">
              <img src="/icon.svg" alt="WebVNA" width={20} height={20} />
              <Text type="supporting">
                <strong>WebVNA</strong> · Browser Vector Network Analyzer · Built with React 19 &amp; Meta Astryx
              </Text>
            </HStack>
            <HStack gap={2} wrap="wrap">
              <Button variant="ghost" size="sm" label="Antenna DB" onClick={onOpenAntennas} />
              <Button variant="ghost" size="sm" label="User Manual" onClick={() => onOpenDocs('overview')} />
              <Button variant="ghost" size="sm" label="RF Concepts Guide" onClick={() => onOpenDocs('rf-basics')} />
              <Button variant="ghost" size="sm" label="FAQ & Privacy" onClick={() => onOpenDocs('faq')} />
              <Button variant="ghost" size="sm" label="GitHub" href={GITHUB_URL} />
              <Button variant="ghost" size="sm" label="Report Issue" href={ISSUES_URL} />
              <Button variant="secondary" size="sm" label="Open App" href={APP_URL} />
            </HStack>
          </HStack>
        </div>
      </footer>
    </main>
  );
};
