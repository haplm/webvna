import React, { useState } from 'react';

type PreviewTab = 'analyzer' | 'library' | 'advisor' | 'link-budget' | 'tune';

const TABS: {
  id: PreviewTab;
  label: string;
  src: string;
  alt: string;
  caption: string;
}[] = [
  {
    id: 'analyzer',
    label: 'Analyzer',
    src: '/images/analyzer.jpg',
    alt: 'WebVNA Analyzer showing live 5.8 GHz Smith Chart, Return Loss, VSWR, and Band Match',
    caption: 'Live Smith Chart, S11 Return Loss & VSWR with Raceband, DJI O4 5.8 & FatShark overlays',
  },
  {
    id: 'library',
    label: 'Library',
    src: '/images/crop-library-overview.jpg',
    alt: 'WebVNA Antenna Library detail showing Unit Health, Realized Gain, VTX/VRX roles, and per-channel band grading',
    caption: 'Dedicated antenna pages with Realized Gain, Unit Health badges & suitability-colored band grids',
  },
  {
    id: 'advisor',
    label: 'VTX / VRX Advisor',
    src: '/images/crop-compare-advisor.jpg',
    alt: 'WebVNA VTX and VRX Advisor ranking 17 FPV antennas by Unit Health, Realized Gain, Axial Ratio, and VTX Score',
    caption: 'Combines measured S11 mismatch loss with lab/manufacturer specs for PA-safe VTX & high-gain VRX picks',
  },
  {
    id: 'link-budget',
    label: 'Link Budget',
    src: '/images/crop-link-budget.jpg',
    alt: 'WebVNA Link Budget Pairer computing per-channel TX + RX realized gain and polarization matching',
    caption: 'Pair any Drone TX + Goggles RX antenna per channel with automatic RHCP/LHCP mismatch protection',
  },
  {
    id: 'tune',
    label: 'Live Tune',
    src: '/images/tune.jpg',
    alt: 'WebVNA Acoustic Live Tune with real-time SWR gauge, trim guidance, and Web Audio pitch feedback',
    caption: 'Real-time match verdict, λ/4 physical trim advice & hands-free Web Audio pitch feedback',
  },
];

export const VnaHeroPreview: React.FC = () => {
  const [tab, setTab] = useState<PreviewTab>('analyzer');
  const activeMeta = TABS.find((t) => t.id === tab)!;

  return (
    <div className="webvna-preview-frame">
      <div className="webvna-preview-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'inline-flex', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: 99, background: '#ef4444' }} />
            <span style={{ width: 9, height: 9, borderRadius: 99, background: '#f59e0b' }} />
            <span style={{ width: 9, height: 9, borderRadius: 99, background: '#22c55e' }} />
          </span>
          <span
            style={{
              fontSize: 12,
              fontFamily: 'ui-monospace, monospace',
              color: '#38bdf8',
              fontWeight: 700,
            }}
          >
            app.webvna.app
          </span>
          <span
            style={{
              fontSize: 11,
              fontFamily: 'ui-monospace, monospace',
              color: '#34d399',
              background: 'rgba(16,185,129,0.14)',
              border: '1px solid rgba(16,185,129,0.35)',
              padding: '2px 7px',
              borderRadius: 6,
            }}
          >
            LiteVNA-64 · Live USB
          </span>
        </div>

        <div className="webvna-preview-tabs" role="tablist" aria-label="WebVNA workspaces preview">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-active={tab === t.id}
              className="webvna-preview-tab"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ background: '#090e1a', position: 'relative' }}>
        <img
          key={activeMeta.id}
          src={activeMeta.src}
          alt={activeMeta.alt}
          style={{
            width: '100%',
            height: 'auto',
            maxHeight: 540,
            objectFit: 'contain',
            objectPosition: 'top center',
            display: 'block',
            background: '#090e1a',
          }}
        />
      </div>

      <div
        style={{
          padding: '10px 16px',
          borderTop: '1px solid rgba(148,163,184,0.14)',
          background: '#080e1c',
          fontSize: 12,
          color: '#94a3b8',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <span>{activeMeta.caption}</span>
        <span style={{ fontFamily: 'ui-monospace, monospace', color: '#38bdf8' }}>
          Real LiteVNA-64 data · Zero install
        </span>
      </div>
    </div>
  );
};
