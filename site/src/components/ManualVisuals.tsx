import React, { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { Text } from '@astryxdesign/core/Text';

interface DocScreenshotProps {
  src: string;
  alt: string;
  caption: string;
}

export const DocScreenshot: React.FC<DocScreenshotProps> = ({ src, alt, caption }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <figure style={{ margin: '8px 0' }}>
        <div
          onClick={() => setOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen(true);
            }
          }}
          title="Click to enlarge screenshot"
          style={{
            position: 'relative',
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid var(--color-border-subtle, rgba(148,163,184,0.22))',
            background: '#0b1120',
            cursor: 'zoom-in',
            boxShadow: '0 14px 36px -18px rgba(2, 6, 23, 0.6)',
          }}
        >
          <img
            src={src}
            alt={alt}
            loading="lazy"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />
          <span
            style={{
              position: 'absolute',
              right: 10,
              bottom: 10,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 8px',
              borderRadius: 7,
              background: 'rgba(2, 6, 23, 0.82)',
              color: '#e2e8f0',
              fontSize: 11,
              border: '1px solid rgba(148,163,184,0.28)',
              pointerEvents: 'none',
            }}
          >
            <Maximize2 size={12} /> Click to enlarge
          </span>
        </div>
        <figcaption style={{ marginTop: 8 }}>
          <Text type="supporting" display="block">
            {caption}
          </Text>
        </figcaption>
      </figure>

      {open && (
        <div
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(2, 6, 23, 0.88)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            cursor: 'zoom-out',
          }}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close enlarged screenshot"
            style={{
              position: 'fixed',
              top: 16,
              right: 16,
              width: 36,
              height: 36,
              borderRadius: 99,
              border: '1px solid rgba(148,163,184,0.35)',
              background: '#0f172a',
              color: '#f8fafc',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
          <img
            src={src}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '95vw',
              maxHeight: '86vh',
              borderRadius: 12,
              border: '1px solid rgba(148,163,184,0.25)',
              cursor: 'default',
            }}
          />
          <div style={{ marginTop: 10, color: '#cbd5e1', fontSize: 13, textAlign: 'center' }}>
            {caption}
          </div>
        </div>
      )}
    </>
  );
};

interface DiagramFrameProps {
  title: string;
  caption: string;
  children: React.ReactNode;
}

const DiagramFrame: React.FC<DiagramFrameProps> = ({ title, caption, children }) => (
  <figure style={{ margin: '8px 0' }}>
    <div
      style={{
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--color-border-subtle, rgba(148,163,184,0.22))',
        background: '#0b1120',
      }}
    >
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid rgba(148,163,184,0.14)',
          background: '#0f172a',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: '#94a3b8',
        }}
      >
        {title}
      </div>
      <div style={{ padding: 14 }}>{children}</div>
    </div>
    <figcaption style={{ marginTop: 8 }}>
      <Text type="supporting" display="block">
        {caption}
      </Text>
    </figcaption>
  </figure>
);

export const SmithGuideDiagram: React.FC = () => (
  <DiagramFrame
    title="Reading the Smith Chart & Electrical Delay"
    caption="Points near the 50 Ω center mean low SWR. Upper half = inductive (+jX), lower half = capacitive (−jX). Positive Electrical Delay rotates the trace counter-clockwise to remove adapter/pigtail phase."
  >
    <svg viewBox="0 0 760 300" width="100%" style={{ display: 'block' }} aria-label="Smith Chart quick reading guide">
      {/* Smith Chart Circle */}
      <g transform="translate(215, 150)">
        <circle cx="0" cy="0" r="122" fill="#080e1c" stroke="#334155" strokeWidth="1.5" />
        {/* Real axis */}
        <line x1="-122" y1="0" x2="122" y2="0" stroke="#334155" strokeWidth="1.2" />
        {/* Constant resistance circles */}
        <circle cx="61" cy="0" r="61" fill="none" stroke="rgba(148,163,184,0.18)" />
        <circle cx="81" cy="0" r="41" fill="none" stroke="rgba(148,163,184,0.15)" />
        <circle cx="30" cy="0" r="92" fill="none" stroke="rgba(148,163,184,0.15)" />
        {/* SWR 2.0 & 1.5 circles */}
        <circle cx="0" cy="0" r="40.6" fill="rgba(245,158,11,0.06)" stroke="#f59e0b" strokeDasharray="4 3" strokeWidth="1.4" />
        <circle cx="0" cy="0" r="24.4" fill="rgba(34,197,94,0.10)" stroke="#22c55e" strokeDasharray="3 3" strokeWidth="1.5" />
        {/* Sample trace */}
        <path d="M -52 54 Q -18 32 -8 6 Q 6 -24 38 -36 Q 68 -46 86 -20" fill="none" stroke="#38bdf8" strokeWidth="2.6" />
        <circle cx="-8" cy="6" r="5" fill="#22c55e" stroke="#ffffff" strokeWidth="1.6" />
        {/* Delay rotation arc */}
        <path d="M 88 -62 A 108 108 0 0 0 40 -100" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="3 2" />
        <polygon points="36,-102 47,-103 43,-94" fill="#fbbf24" />
        <text x="72" y="-88" fill="#fbbf24" fontSize="10" fontFamily="sans-serif" fontWeight="700">+Delay</text>

        {/* Key labels */}
        <text x="-116" y="-6" fill="#f43f5e" fontSize="10" fontFamily="monospace" fontWeight="700">0 Ω SHORT</text>
        <text x="116" y="-6" fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="700" textAnchor="end">∞ OPEN</text>
        <text x="0" y="-62" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif" textAnchor="middle" fontWeight="600">
          +jX · Inductive (above resonance)
        </text>
        <text x="0" y="76" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif" textAnchor="middle" fontWeight="600">
          −jX · Capacitive (below resonance)
        </text>
        <circle cx="0" cy="0" r="3" fill="#ffffff" />
        <text x="6" y="14" fill="#e2e8f0" fontSize="10" fontFamily="monospace" fontWeight="700">50 Ω</text>
      </g>

      {/* Right legend */}
      <g transform="translate(395, 26)">
        <rect x="0" y="0" width="340" height="248" rx="10" fill="#0f172a" stroke="#1e293b" />
        <text x="16" y="28" fill="#f1f5f9" fontSize="12.5" fontWeight="700" fontFamily="sans-serif">
          Quick Interpretation
        </text>

        <circle cx="24" cy="58" r="5" fill="#22c55e" />
        <text x="38" y="62" fill="#e2e8f0" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
          Inner Green Circle (SWR ≤ 1.5)
        </text>
        <text x="38" y="79" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif">
          Excellent match (&gt;96% power delivered, RL ≤ −14 dB).
        </text>

        <circle cx="24" cy="112" r="5" fill="#f59e0b" />
        <text x="38" y="116" fill="#e2e8f0" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
          Outer Amber Circle (SWR ≤ 2.0)
        </text>
        <text x="38" y="133" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif">
          Good usable bandwidth (&gt;89% power delivered, RL ≤ −9.5 dB).
        </text>

        <circle cx="24" cy="166" r="5" fill="#38bdf8" />
        <text x="38" y="170" fill="#e2e8f0" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
          Crossing the Horizontal Axis (X = 0 Ω)
        </text>
        <text x="38" y="187" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif">
          Purely resistive resonance point (zero reactance).
        </text>

        <circle cx="24" cy="218" r="5" fill="#fbbf24" />
        <text x="38" y="222" fill="#e2e8f0" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
          Electrical Delay (Tools → Delay)
        </text>
        <text x="38" y="238" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif">
          De-embeds SMA adapters / uFL pigtails without re-calibrating.
        </text>
      </g>
    </svg>
  </DiagramFrame>
);

export const TdrWiringDiagram: React.FC = () => (
  <DiagramFrame
    title="Cable Check (TDR & Loss) and Coax Z₀ Setup"
    caption="Leave the far end Open (+ρ) or Shorted (−ρ) on Port 1. Round-trip signal travel lets WebVNA extract exact distance via IFFT and one-way attenuation as −RL / 2."
  >
    <svg viewBox="0 0 760 225" width="100%" style={{ display: 'block' }} aria-label="Cable TDR and Coax Z0 measurement wiring diagram">
      {/* VNA box */}
      <rect x="16" y="42" width="142" height="122" rx="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" />
      <text x="87" y="72" fill="#38bdf8" fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">Your VNA</text>
      <text x="87" y="90" fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="sans-serif">LiteVNA · NanoVNA</text>
      <rect x="128" y="96" width="36" height="24" rx="4" fill="#0284c7" />
      <text x="146" y="112" fill="#ffffff" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="monospace">P1</text>

      {/* Coax line */}
      <line x1="164" y1="108" x2="462" y2="108" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
      <line x1="164" y1="108" x2="462" y2="108" stroke="#0f172a" strokeWidth="3" strokeDasharray="8 6" />
      <text x="313" y="88" fill="#e2e8f0" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
        Coax / uFL Pigtail under test (Length L, VF)
      </text>
      {/* Forward / reflected arrows */}
      <line x1="205" y1="128" x2="415" y2="128" stroke="#38bdf8" strokeWidth="1.5" />
      <polygon points="418,128 409,124 409,132" fill="#38bdf8" />
      <text x="313" y="143" fill="#38bdf8" fontSize="10" textAnchor="middle" fontFamily="monospace">
        Forward wave →
      </text>
      <line x1="415" y1="156" x2="205" y2="156" stroke="#fbbf24" strokeWidth="1.5" />
      <polygon points="202,156 211,152 211,160" fill="#fbbf24" />
      <text x="313" y="172" fill="#fbbf24" fontSize="10" textAnchor="middle" fontFamily="monospace">
        ← Reflected wave (round-trip 2L · Loss = −RL / 2)
      </text>

      {/* Far-end options */}
      <rect x="478" y="24" width="264" height="72" rx="10" fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.45)" />
      <text x="494" y="47" fill="#34d399" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
        Step 1 / TDR: Far End OPEN (+ρ peak)
      </text>
      <text x="494" y="66" fill="#cbd5e1" fontSize="10.5" fontFamily="sans-serif">
        Leave connector unplugged. Measures length L
      </text>
      <text x="494" y="82" fill="#94a3b8" fontSize="10" fontFamily="monospace">
        L = (t · c · VF) / 2
      </text>

      <rect x="478" y="112" width="264" height="84" rx="10" fill="rgba(244,63,94,0.08)" stroke="rgba(244,63,94,0.45)" />
      <text x="494" y="135" fill="#fb7185" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">
        Step 2 (Coax Z₀): Far End SHORTED (−ρ)
      </text>
      <text x="494" y="154" fill="#cbd5e1" fontSize="10.5" fontFamily="sans-serif">
        Attach SHORT standard to far end to solve Z₀:
      </text>
      <text x="494" y="174" fill="#f8fafc" fontSize="11" fontWeight="700" fontFamily="monospace">
        Z₀ = √(Z_open · Z_short)   (50 Ω vs 75 Ω)
      </text>
    </svg>
  </DiagramFrame>
);

export const FilterChokeWiringDiagram: React.FC = () => (
  <DiagramFrame
    title="Two-Port S21 Wiring: THRU Calibration, Filter Check & Choke Check"
    caption="Always run Capture THRU (0 dB) with your test cables connected straight together first. For Common-Mode Chokes, place only the shield/winding in series between Port 1 and Port 2 centers."
  >
    <svg viewBox="0 0 760 250" width="100%" style={{ display: 'block' }} aria-label="Two-port S21 filter and choke wiring diagrams">
      {/* Panel A: Filter Check */}
      <rect x="10" y="10" width="362" height="230" rx="10" fill="#0f172a" stroke="#1e293b" />
      <text x="26" y="34" fill="#a78bfa" fontSize="12" fontWeight="700" fontFamily="sans-serif">
        A. Filter Check (LPF / HPF / BPF / Notch)
      </text>
      {/* Port 1 */}
      <rect x="26" y="76" width="66" height="44" rx="7" fill="#0284c7" />
      <text x="59" y="96" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">PORT 1</text>
      <text x="59" y="110" fill="#e0f2fe" fontSize="9" textAnchor="middle" fontFamily="monospace">TX / S11</text>
      {/* DUT */}
      <rect x="138" y="68" width="106" height="60" rx="8" fill="#1e1b4b" stroke="#a78bfa" strokeWidth="1.6" />
      <text x="191" y="94" fill="#e9d5ff" fontSize="11.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">Filter DUT</text>
      <text x="191" y="112" fill="#c4b5fd" fontSize="9.5" textAnchor="middle" fontFamily="monospace">IN → OUT</text>
      {/* Port 2 */}
      <rect x="290" y="76" width="66" height="44" rx="7" fill="#7c3aed" />
      <text x="323" y="96" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">PORT 2</text>
      <text x="323" y="110" fill="#ede9fe" fontSize="9" textAnchor="middle" fontFamily="monospace">RX / S21</text>
      {/* Connections */}
      <line x1="92" y1="98" x2="138" y2="98" stroke="#38bdf8" strokeWidth="3" />
      <line x1="244" y1="98" x2="290" y2="98" stroke="#a78bfa" strokeWidth="3" />
      <text x="26" y="160" fill="#cbd5e1" fontSize="10.5" fontFamily="sans-serif">
        1. Connect Port 1 ↔ Port 2 via barrel → Capture THRU.
      </text>
      <text x="26" y="180" fill="#cbd5e1" fontSize="10.5" fontFamily="sans-serif">
        2. Insert filter between Port 1 and Port 2 → Measure DUT.
      </text>
      <text x="26" y="206" fill="#94a3b8" fontSize="10" fontFamily="monospace">
        Extracts −3 dB cutoffs, BW, Q, IL &amp; stopband dB.
      </text>

      {/* Panel B: Common-Mode Choke */}
      <rect x="388" y="10" width="362" height="230" rx="10" fill="#0f172a" stroke="#1e293b" />
      <text x="404" y="34" fill="#34d399" fontSize="12" fontWeight="700" fontFamily="sans-serif">
        B. Common-Mode Choke / Balun Check
      </text>
      <rect x="404" y="76" width="66" height="44" rx="7" fill="#0284c7" />
      <text x="437" y="96" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">PORT 1</text>
      <text x="437" y="110" fill="#e0f2fe" fontSize="9" textAnchor="middle" fontFamily="monospace">Center</text>

      {/* Ferrite coil symbol */}
      <rect x="512" y="64" width="114" height="52" rx="8" fill="#064e3b" stroke="#34d399" strokeWidth="1.6" />
      <path d="M 526 90 Q 536 72 546 90 Q 556 72 566 90 Q 576 72 586 90 Q 596 72 606 90" fill="none" stroke="#6ee7b7" strokeWidth="2.4" />
      <text x="569" y="109" fill="#a7f3d0" fontSize="9" textAnchor="middle" fontFamily="monospace">Choke Shield</text>

      <rect x="668" y="76" width="66" height="44" rx="7" fill="#059669" />
      <text x="701" y="96" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">PORT 2</text>
      <text x="701" y="110" fill="#d1fae5" fontSize="9" textAnchor="middle" fontFamily="monospace">Center</text>

      <line x1="470" y1="90" x2="512" y2="90" stroke="#38bdf8" strokeWidth="2.6" />
      <line x1="626" y1="90" x2="668" y2="90" stroke="#34d399" strokeWidth="2.6" />
      {/* Ground return wire */}
      <line x1="437" y1="120" x2="437" y2="138" stroke="#64748b" strokeWidth="2" />
      <line x1="437" y1="138" x2="701" y2="138" stroke="#64748b" strokeWidth="2" strokeDasharray="5 3" />
      <line x1="701" y1="120" x2="701" y2="138" stroke="#64748b" strokeWidth="2" />
      <text x="569" y="152" fill="#94a3b8" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
        Short fixture GND ↔ GND bypass
      </text>

      <text x="404" y="178" fill="#cbd5e1" fontSize="10.5" fontFamily="sans-serif">
        Series impedance: |Z| ≈ 2·Z₀·(1/|S₂₁| − 1)
      </text>
      <text x="404" y="202" fill="#34d399" fontSize="10" fontFamily="monospace">
        GOOD ≥ 20 dB (≥ 900 Ω) · OKAY 12–20 dB · WEAK &lt; 12 dB
      </text>
    </svg>
  </DiagramFrame>
);

export const CalibrationPlaneDiagram: React.FC = () => (
  <DiagramFrame
    title="Why the Calibration Reference Plane Matters at 5.8 GHz"
    caption="Calibrate at the exact SMA connector where the antenna mounts — and keep hands and metal objects away during sweeps."
  >
    <svg viewBox="0 0 760 185" width="100%" style={{ display: 'block' }} aria-label="Calibration reference plane diagram">
      <rect x="16" y="42" width="136" height="92" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
      <text x="84" y="76" fill="#f1f5f9" fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">LiteVNA-64</text>
      <text x="84" y="96" fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="sans-serif">On wooden desk</text>
      <text x="84" y="112" fill="#34d399" fontSize="9.5" textAnchor="middle" fontFamily="sans-serif">(hands off!)</text>

      {/* Short test cable + adapter */}
      <line x1="152" y1="88" x2="365" y2="88" stroke="#94a3b8" strokeWidth="6" />
      <text x="258" y="72" fill="#cbd5e1" fontSize="10.5" textAnchor="middle" fontFamily="sans-serif">
        Test jumper / SMA adapter
      </text>
      <text x="258" y="114" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
        Included inside SOL cal!
      </text>

      {/* Reference plane line */}
      <line x1="378" y1="18" x2="378" y2="168" stroke="#22c55e" strokeWidth="2" strokeDasharray="5 4" />
      <rect x="302" y="16" width="152" height="22" rx="6" fill="rgba(16,185,129,0.18)" stroke="rgba(16,185,129,0.5)" />
      <text x="378" y="31" fill="#34d399" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
        CALIBRATION PLANE
      </text>
      <text x="378" y="176" fill="#34d399" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
        Attach OPEN / SHORT / 50Ω LOAD here
      </text>

      {/* Antenna */}
      <line x1="378" y1="88" x2="480" y2="88" stroke="#38bdf8" strokeWidth="4" />
      <circle cx="510" cy="88" r="28" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2" />
      <path d="M 498 76 Q 510 66 522 76 M 494 88 Q 510 74 526 88 M 498 100 Q 510 90 522 100" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
      <text x="510" y="138" fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
        Antenna in free space
      </text>

      {/* Note box */}
      <rect x="570" y="32" width="174" height="114" rx="10" fill="rgba(245,158,11,0.08)" stroke="rgba(245,158,11,0.4)" />
      <text x="584" y="54" fill="#fbbf24" fontSize="11" fontWeight="700" fontFamily="sans-serif">
        5.8 GHz Rule of Thumb
      </text>
      <text x="584" y="74" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        λ/4 in coax ≈ 9 mm.
      </text>
      <text x="584" y="92" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        Even one uncalibrated
      </text>
      <text x="584" y="108" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        SMA barrel rotates Smith
      </text>
      <text x="584" y="124" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        phase by ~180°!
      </text>
    </svg>
  </DiagramFrame>
);

export const RealizedGainDiagram: React.FC = () => (
  <DiagramFrame
    title="How WebVNA Estimates Realized Gain & End-to-End Link Budget"
    caption="A VNA measures impedance matching (S11 Mismatch Loss), not radiation efficiency. Combining your measured Mismatch Loss with lab/manufacturer Gain & Axial Ratio reveals real-world performance per channel."
  >
    <svg viewBox="0 0 760 220" width="100%" style={{ display: 'block' }} aria-label="Realized Gain and Link Budget pipeline diagram">
      {/* Box 1: Measured VNA S11 */}
      <rect x="12" y="18" width="214" height="84" rx="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="26" y="40" fill="#38bdf8" fontSize="11" fontWeight="700" fontFamily="sans-serif">
        1. Your VNA Sweep (S11)
      </text>
      <text x="26" y="59" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        Measures impedance match of
      </text>
      <text x="26" y="74" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        your exact physical unit (#1, #2…)
      </text>
      <text x="26" y="92" fill="#34d399" fontSize="10" fontFamily="monospace">
        ML(f) = −10·log₁₀(1 − |S₁₁|²)
      </text>

      {/* Box 2: Manufacturer / Lab Spec */}
      <rect x="12" y="118" width="214" height="84" rx="10" fill="#0f172a" stroke="#a78bfa" strokeWidth="1.5" />
      <text x="26" y="140" fill="#a78bfa" fontSize="11" fontWeight="700" fontFamily="sans-serif">
        2. Lab / Manufacturer Spec
      </text>
      <text x="26" y="159" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        Radiation efficiency, pattern,
      </text>
      <text x="26" y="174" fill="#cbd5e1" fontSize="10" fontFamily="sans-serif">
        Nominal Gain, Axial Ratio &amp; BW
      </text>
      <text x="26" y="192" fill="#c4b5fd" fontSize="10" fontFamily="monospace">
        Preset / AI Prompt / Manual
      </text>

      {/* Connecting arrows into Box 3 */}
      <path d="M 226 60 L 260 60 L 260 110 L 284 110" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
      <path d="M 226 160 L 260 160 L 260 110 L 284 110" fill="none" stroke="#a78bfa" strokeWidth="1.8" />
      <polygon points="288,110 278,105 278,115" fill="#e2e8f0" />

      {/* Box 3: Unit Realized Gain + Health */}
      <rect x="290" y="34" width="210" height="152" rx="10" fill="#082f49" stroke="#38bdf8" strokeWidth="1.6" />
      <text x="304" y="58" fill="#f8fafc" fontSize="12" fontWeight="700" fontFamily="sans-serif">
        Unit Realized Gain
      </text>
      <text x="304" y="80" fill="#38bdf8" fontSize="11.5" fontWeight="700" fontFamily="monospace">
        G_real(f) ≈ G_spec − ML(f)
      </text>
      <rect x="304" y="96" width="182" height="36" rx="6" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.4)" />
      <text x="314" y="112" fill="#34d399" fontSize="10" fontWeight="700" fontFamily="sans-serif">
        Unit Health Check
      </text>
      <text x="314" y="126" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
        In Spec / Marginal / Shifted
      </text>
      <text x="304" y="154" fill="#cbd5e1" fontSize="9.8" fontFamily="sans-serif">
        + VTX PA Safety (low SWR)
      </text>
      <text x="304" y="170" fill="#cbd5e1" fontSize="9.8" fontFamily="sans-serif">
        + VRX Gain &amp; Axial Ratio score
      </text>

      {/* Arrow into Box 4 */}
      <line x1="500" y1="110" x2="534" y2="110" stroke="#34d399" strokeWidth="2" />
      <polygon points="538,110 528,105 528,115" fill="#34d399" />

      {/* Box 4: TX + RX Link Budget */}
      <rect x="540" y="34" width="208" height="152" rx="10" fill="#064e3b" stroke="#34d399" strokeWidth="1.6" />
      <text x="554" y="58" fill="#f8fafc" fontSize="12" fontWeight="700" fontFamily="sans-serif">
        TX + RX Link Budget
      </text>
      <text x="554" y="80" fill="#6ee7b7" fontSize="10.5" fontWeight="700" fontFamily="monospace">
        G_tx(f) + G_rx(f) − L_pol
      </text>
      <text x="554" y="106" fill="#d1fae5" fontSize="10" fontFamily="sans-serif">
        • RHCP ↔ RHCP : 0 dB loss
      </text>
      <text x="554" y="124" fill="#fde68a" fontSize="10" fontFamily="sans-serif">
        • Linear ↔ CP : −3.0 dB loss
      </text>
      <text x="554" y="142" fill="#fda4af" fontSize="10" fontWeight="700" fontFamily="sans-serif">
        • RHCP ↔ LHCP : −20 dB alert!
      </text>
      <text x="554" y="168" fill="#a7f3d0" fontSize="9.5" fontFamily="monospace">
        Finds Best &amp; Weakest Channel
      </text>
    </svg>
  </DiagramFrame>
);
