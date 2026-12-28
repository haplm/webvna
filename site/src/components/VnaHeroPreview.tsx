import React, { useState } from 'react';

type PreviewTab = 'analyzer' | 'tune' | 'cable' | 'filter' | 'compare';

const TABS: { id: PreviewTab; label: string; caption: string }[] = [
  {
    id: 'analyzer',
    label: 'Analyzer',
    caption: 'S11 VSWR, Return Loss & Smith Chart with DJI O4 5.1 + 5.8 GHz band shading',
  },
  {
    id: 'tune',
    label: 'Live Tune',
    caption: 'Real-time match verdict, physical trim guidance & hands-free acoustic audio pitch',
  },
  {
    id: 'cable',
    label: 'Cable TDR',
    caption: 'Hann-windowed IFFT TDR distance, Open/Short polarity, loss (dB/m) & Z0 test',
  },
  {
    id: 'filter',
    label: 'Filter & Choke',
    caption: 'Auto LPF/HPF/BPF/Notch −3 dB cutoffs, THRU normalization & common-mode |Z|',
  },
  {
    id: 'compare',
    label: 'Compare',
    caption: 'IndexedDB antenna library (#1, #2…) with Gaussian-smoothed multi-trace overlays',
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
          <span style={{ fontSize: 12, fontFamily: 'ui-monospace, monospace', color: '#38bdf8', fontWeight: 700 }}>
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
            LiteVNA-64 · 4.06V
          </span>
        </div>

        <div className="webvna-preview-tabs" role="tablist" aria-label="WebVNA modes preview">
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

      <div style={{ padding: '16px 18px 14px' }}>
        {tab === 'analyzer' && (
          <svg viewBox="0 0 880 270" width="100%" style={{ display: 'block' }} aria-label="Analyzer VSWR and Smith preview">
            {/* Left band stats panel */}
            <rect x="0" y="0" width="235" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="14" y="24" fill="#94a3b8" fontSize="10" fontWeight="700" fontFamily="sans-serif">
              BAND MATCH · EU
            </text>
            <rect x="12" y="36" width="211" height="104" rx="8" fill="#0b1120" stroke="#0284c7" strokeOpacity="0.6" />
            <text x="22" y="54" fill="#38bdf8" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              ● DJI O4 5.1 GHz
            </text>
            <rect x="150" y="42" width="64" height="16" rx="8" fill="rgba(16,185,129,0.18)" />
            <text x="182" y="53" fill="#34d399" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
              EXCELLENT
            </text>
            <text x="22" y="74" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
              min 1.24 · avg 1.28 · max 1.33
            </text>
            <text x="22" y="92" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch36  5180 MHz  1.26  -18.8 dB
            </text>
            <text x="22" y="108" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch40  5200 MHz  1.25  -19.1 dB
            </text>
            <text x="22" y="124" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch48  5240 MHz  1.30  -17.7 dB
            </text>

            <rect x="12" y="152" width="211" height="104" rx="8" fill="#0b1120" stroke="#f59e0b" strokeOpacity="0.6" />
            <text x="22" y="170" fill="#fbbf24" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              ● DJI O4 5.8 GHz
            </text>
            <rect x="166" y="158" width="48" height="16" rx="8" fill="rgba(14,165,233,0.2)" />
            <text x="190" y="169" fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
              GOOD
            </text>
            <text x="22" y="190" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
              min 1.56 · avg 1.67 · max 1.79
            </text>
            <text x="22" y="208" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch1   5768.5M   1.65  -12.2 dB
            </text>
            <text x="22" y="224" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch2   5789.5M   1.68  -11.9 dB
            </text>
            <text x="22" y="240" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Ch3   5814.5M   1.74  -11.3 dB
            </text>

            {/* Right VSWR Chart */}
            <rect x="250" y="0" width="630" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="266" y="22" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              S11 VSWR · 4.800 GHz – 6.000 GHz · 1001 pts
            </text>
            {/* Band highlights */}
            <rect x="435" y="34" width="66" height="204" fill="rgba(56,189,248,0.14)" stroke="rgba(56,189,248,0.45)" strokeDasharray="3 3" />
            <text x="468" y="48" fill="#38bdf8" fontSize="9.5" textAnchor="middle" fontWeight="700" fontFamily="sans-serif">
              O4 5.1G
            </text>
            <rect x="700" y="34" width="84" height="204" fill="rgba(245,158,11,0.14)" stroke="rgba(245,158,11,0.45)" strokeDasharray="3 3" />
            <text x="742" y="48" fill="#fbbf24" fontSize="9.5" textAnchor="middle" fontWeight="700" fontFamily="sans-serif">
              O4 5.8G
            </text>
            {/* Grid */}
            {[60, 105, 150, 195, 238].map((y, idx) => (
              <g key={y}>
                <line x1="292" y1={y} x2="862" y2={y} stroke="rgba(148,163,184,0.14)" />
                <text x="286" y={y + 3} fill="#64748b" fontSize="9.5" textAnchor="end" fontFamily="monospace">
                  {['2.50', '2.00', '1.75', '1.50', '1.00'][idx]}
                </text>
              </g>
            ))}
            <line x1="292" y1="195" x2="862" y2="195" stroke="rgba(34,197,94,0.45)" strokeDasharray="4 4" />
            <line x1="292" y1="105" x2="862" y2="105" stroke="rgba(245,158,11,0.45)" strokeDasharray="4 4" />
            {/* Trace */}
            <path
              d="M 294 178 Q 360 198 440 212 Q 520 220 595 196 Q 680 165 745 135 Q 815 104 860 66"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.6"
            />
            {/* Channel dots */}
            {[
              [446, 212, '#38bdf8'],
              [462, 214, '#38bdf8'],
              [478, 213, '#38bdf8'],
              [492, 211, '#38bdf8'],
              [722, 146, '#fbbf24'],
              [740, 138, '#fbbf24'],
              [758, 130, '#fbbf24'],
            ].map(([cx, cy, col], i) => (
              <circle key={i} cx={cx as number} cy={cy as number} r="4" fill={col as string} stroke="#0b1120" strokeWidth="1.5" />
            ))}
            <text x="294" y="256" fill="#64748b" fontSize="9.5" fontFamily="monospace">4.800G</text>
            <text x="468" y="256" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="monospace">5.200G</text>
            <text x="645" y="256" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="monospace">5.600G</text>
            <text x="860" y="256" fill="#64748b" fontSize="9.5" textAnchor="end" fontFamily="monospace">6.000G</text>
          </svg>
        )}

        {tab === 'tune' && (
          <svg viewBox="0 0 880 270" width="100%" style={{ display: 'block' }} aria-label="Acoustic Live Tune preview">
            <rect x="0" y="0" width="560" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="18" y="28" fill="#94a3b8" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
              TARGET BAND · FPV 5.8G RACEBAND (5.658 – 5.917 GHz)
            </text>
            <text x="18" y="78" fill="#fbbf24" fontSize="42" fontWeight="800" fontFamily="monospace">
              1.68
            </text>
            <text x="140" y="56" fill="#94a3b8" fontSize="10.5" fontFamily="sans-serif">Global Dip</text>
            <text x="140" y="76" fill="#38bdf8" fontSize="18" fontWeight="700" fontFamily="monospace">
              1.21 @ 5.510 GHz
            </text>
            <rect x="468" y="34" width="74" height="24" rx="12" fill="rgba(245,158,11,0.18)" stroke="rgba(245,158,11,0.5)" />
            <text x="505" y="50" fill="#fbbf24" fontSize="10.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
              FAIR
            </text>
            {/* SWR meter */}
            <rect x="18" y="102" width="524" height="14" rx="7" fill="#1e293b" />
            <rect x="18" y="102" width="105" height="14" rx="7" fill="rgba(16,185,129,0.45)" />
            <rect x="123" y="102" width="105" height="14" fill="rgba(245,158,11,0.45)" />
            <rect x="228" y="102" width="314" height="14" rx="7" fill="rgba(244,63,94,0.3)" />
            <rect x="160" y="99" width="6" height="20" rx="3" fill="#ffffff" />
            {/* Action banner */}
            <rect x="18" y="138" width="524" height="112" rx="10" fill="rgba(245,158,11,0.1)" stroke="rgba(245,158,11,0.45)" />
            <text x="34" y="166" fill="#fde68a" fontSize="14" fontWeight="700" fontFamily="sans-serif">
              ✂ Too long — shorten radiator by ~4.8%
            </text>
            <text x="34" y="192" fill="#fcd34d" fontSize="11.5" fontFamily="sans-serif">
              Resonance dip (1.21) sits at 5.510 GHz, which is 277 MHz below 5.787 GHz.
            </text>
            <text x="34" y="214" fill="#fcd34d" fontSize="11.5" fontFamily="monospace">
              Trim ~4.8% (~0.6 mm on a λ/4 element) and re-sweep in Live mode.
            </text>

            {/* Right Acoustic Card */}
            <rect x="576" y="0" width="304" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="594" y="28" fill="#94a3b8" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
              ACOUSTIC LIVE TUNE
            </text>
            <text x="862" y="28" fill="#34d399" fontSize="11" fontFamily="monospace" textAnchor="end">
              842 Hz
            </text>
            <rect x="594" y="46" width="268" height="40" rx="8" fill="#059669" />
            <text x="728" y="70" fill="#ffffff" fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
              🔊 Audio Feedback ON (Pulse)
            </text>
            {/* Audio waveform visual */}
            <path
              d="M 596 155 Q 618 115 640 155 T 684 155 T 728 155 T 772 155 T 816 155 T 860 155"
              fill="none"
              stroke="#34d399"
              strokeWidth="2.4"
            />
            <text x="594" y="218" fill="#94a3b8" fontSize="11" fontFamily="sans-serif">
              Higher pitch &amp; faster pulse = lower SWR.
            </text>
            <text x="594" y="238" fill="#64748b" fontSize="10.5" fontFamily="sans-serif">
              Tune hands-free while bending or trimming.
            </text>
          </svg>
        )}

        {tab === 'cable' && (
          <svg viewBox="0 0 880 270" width="100%" style={{ display: 'block' }} aria-label="Cable TDR and Z0 preview">
            <rect x="0" y="0" width="205" height="82" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="14" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">LENGTH / FAULT</text>
            <text x="14" y="52" fill="#38bdf8" fontSize="22" fontWeight="800" fontFamily="monospace">14.2 cm</text>
            <text x="14" y="70" fill="#64748b" fontSize="9.5" fontFamily="monospace">1.35 ns · uFL 1.13 VF 0.70</text>

            <rect x="220" y="0" width="205" height="82" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="234" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">TERMINATION</text>
            <rect x="234" y="34" width="66" height="22" rx="11" fill="rgba(16,185,129,0.18)" stroke="rgba(16,185,129,0.5)" />
            <text x="267" y="49" fill="#34d399" fontSize="10.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">OPEN</text>
            <text x="234" y="70" fill="#64748b" fontSize="9.5" fontFamily="monospace">Peak |ρ| = 0.89 (+0.87)</text>

            <rect x="440" y="0" width="210" height="82" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="454" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">ONE-WAY LOSS @ 5.8G</text>
            <text x="454" y="52" fill="#fbbf24" fontSize="22" fontWeight="800" fontFamily="monospace">0.54 dB</text>
            <text x="454" y="70" fill="#64748b" fontSize="9.5" fontFamily="monospace">3.80 dB/m (−RL / 2)</text>

            <rect x="665" y="0" width="215" height="82" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="679" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">COAX TEST Z₀</text>
            <text x="679" y="52" fill="#34d399" fontSize="22" fontWeight="800" fontFamily="monospace">50.4 Ω</text>
            <text x="679" y="70" fill="#64748b" fontSize="9.5" fontFamily="monospace">50 Ω RF Coax (±0.8 Ω)</text>

            {/* TDR Impulse plot */}
            <rect x="0" y="96" width="880" height="174" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="16" y="118" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              TDR Impulse Reflection (|ρ| envelope &amp; signed polarity)
            </text>
            <line x1="48" y1="216" x2="860" y2="216" stroke="rgba(148,163,184,0.28)" />
            <path
              d="M 48 216 L 120 214 L 240 212 L 320 206 L 352 132 L 384 206 L 470 214 L 860 216"
              fill="rgba(56,189,248,0.16)"
              stroke="#38bdf8"
              strokeWidth="2.4"
            />
            <line x1="352" y1="126" x2="352" y2="246" stroke="#22c55e" strokeDasharray="4 3" strokeWidth="1.5" />
            <circle cx="352" cy="132" r="5" fill="#22c55e" stroke="#ffffff" strokeWidth="1.5" />
            <text x="364" y="142" fill="#34d399" fontSize="11" fontWeight="700" fontFamily="monospace">
              OPEN @ 14.2 cm
            </text>
            <text x="48" y="260" fill="#64748b" fontSize="9.5" fontFamily="monospace">0 cm</text>
            <text x="352" y="260" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="monospace">14.2 cm</text>
            <text x="860" y="260" fill="#64748b" fontSize="9.5" textAnchor="end" fontFamily="monospace">35.0 cm</text>
          </svg>
        )}

        {tab === 'filter' && (
          <svg viewBox="0 0 880 270" width="100%" style={{ display: 'block' }} aria-label="Filter S21 and Choke preview">
            <rect x="0" y="0" width="208" height="74" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="14" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">TOPOLOGY</text>
            <text x="14" y="52" fill="#a78bfa" fontSize="22" fontWeight="800" fontFamily="sans-serif">BPF</text>
            <rect x="224" y="0" width="212" height="74" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="238" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">−3 dB CUTOFFS</text>
            <text x="238" y="52" fill="#fbbf24" fontSize="16" fontWeight="700" fontFamily="monospace">1072 – 1108 MHz</text>
            <rect x="452" y="0" width="206" height="74" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="466" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">PASSBAND LOSS</text>
            <text x="466" y="52" fill="#34d399" fontSize="22" fontWeight="800" fontFamily="monospace">1.15 dB</text>
            <rect x="674" y="0" width="206" height="74" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="688" y="22" fill="#94a3b8" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">STOPBAND REJECT</text>
            <text x="688" y="52" fill="#38bdf8" fontSize="22" fontWeight="800" fontFamily="monospace">48.6 dB</text>

            <rect x="0" y="88" width="880" height="182" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="16" y="110" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              S21 Gain / Insertion Loss (dB) · THRU Normalized · ADS-B 1090 MHz SAW Filter
            </text>
            <path
              d="M 48 242 Q 210 238 340 232 Q 390 218 414 130 Q 440 116 466 130 Q 492 218 545 234 Q 680 242 860 244"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="2.8"
            />
            <line x1="414" y1="120" x2="414" y2="250" stroke="#f59e0b" strokeDasharray="3 3" />
            <line x1="466" y1="120" x2="466" y2="250" stroke="#f59e0b" strokeDasharray="3 3" />
            <circle cx="414" cy="136" r="4.5" fill="#f59e0b" stroke="#0b1120" strokeWidth="1.5" />
            <circle cx="466" cy="136" r="4.5" fill="#f59e0b" stroke="#0b1120" strokeWidth="1.5" />
            <text x="404" y="132" fill="#fbbf24" fontSize="10" textAnchor="end" fontFamily="monospace">-3dB L</text>
            <text x="476" y="132" fill="#fbbf24" fontSize="10" fontFamily="monospace">-3dB H</text>
          </svg>
        )}

        {tab === 'compare' && (
          <svg viewBox="0 0 880 270" width="100%" style={{ display: 'block' }} aria-label="Multi-antenna Compare preview">
            <rect x="0" y="0" width="530" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="16" y="22" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              S11 VSWR Overlay · Smooth: Med (11-pt Gaussian)
            </text>
            <rect x="348" y="34" width="110" height="204" fill="rgba(245,158,11,0.12)" stroke="rgba(245,158,11,0.4)" strokeDasharray="3 3" />
            <line x1="382" y1="34" x2="382" y2="238" stroke="#f43f5e" strokeWidth="1.4" />
            <path d="M 32 198 Q 160 205 260 185 Q 360 158 430 124 Q 480 100 515 80" fill="none" stroke="#38bdf8" strokeWidth="2.6" />
            <path d="M 32 182 Q 160 188 260 162 Q 360 132 430 98 Q 480 78 515 62" fill="none" stroke="#f59e0b" strokeWidth="2.6" />
            <path d="M 32 214 Q 160 218 260 200 Q 360 174 430 144 Q 480 122 515 104" fill="none" stroke="#22c55e" strokeWidth="2.6" />
            <circle cx="382" cy="146" r="5" fill="#38bdf8" stroke="#fff" strokeWidth="1.8" />
            <circle cx="382" cy="122" r="5" fill="#f59e0b" stroke="#fff" strokeWidth="1.8" />
            <circle cx="382" cy="166" r="5" fill="#22c55e" stroke="#fff" strokeWidth="1.8" />

            <rect x="546" y="0" width="334" height="270" rx="10" fill="#0f172a" stroke="#1e293b" />
            <text x="562" y="24" fill="#94a3b8" fontSize="10" fontWeight="700" fontFamily="sans-serif">
              CHANNEL PARAMETERS · Ch1 (5768.5 MHz)
            </text>
            {[
              { rank: '🏆 #1', name: 'Singularity 5.8 #3', col: '#22c55e', swr: '1.38', delta: 'best', rl: '-16.0 dB', z: '44+12j Ω' },
              { rank: '#2', name: 'MOMODA 2 #1', col: '#38bdf8', swr: '1.65', delta: '+0.27', rl: '-12.2 dB', z: '61+24j Ω' },
              { rank: '#3', name: 'MOMODA 2 #2', col: '#f59e0b', swr: '1.84', delta: '+0.46', rl: '-10.6 dB', z: '67+32j Ω' },
            ].map((row, idx) => (
              <g key={row.name} transform={`translate(560, ${42 + idx * 72})`}>
                <rect
                  x="0"
                  y="0"
                  width="306"
                  height="62"
                  rx="8"
                  fill={idx === 0 ? 'rgba(16,185,129,0.08)' : '#0b1120'}
                  stroke={idx === 0 ? 'rgba(16,185,129,0.35)' : '#1e293b'}
                />
                <text x="10" y="22" fill={idx === 0 ? '#34d399' : '#94a3b8'} fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
                  {row.rank}
                </text>
                <circle cx="56" cy="18" r="4" fill={row.col} />
                <text x="66" y="22" fill="#f1f5f9" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                  {row.name}
                </text>
                <text x="296" y="22" fill={row.col} fontSize="12.5" fontWeight="800" textAnchor="end" fontFamily="monospace">
                  SWR {row.swr}
                </text>
                <text x="10" y="46" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                  RL {row.rl} · Z {row.z} · {row.delta}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      <div
        style={{
          padding: '8px 16px',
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
          Zero install · Web Serial API
        </span>
      </div>
    </div>
  );
};
