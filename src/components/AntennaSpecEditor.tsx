import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Radio,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AiHelpTrigger } from './AiHelpTrigger';
import {
  ANTENNA_SPEC_PRESETS,
  buildAntennaResearchPrompt,
  cloneSpec,
  createEmptyAntennaSpec,
  formatSourceTierLabel,
  matchAntennaSpecPreset,
  normalizeAxialRatioToDb,
  parseAntennaSpecJson,
  type AntennaSpec,
  type EfficiencyBasis,
  type GainBasis,
  type GainUnit,
  type RadiationType,
  type SpecSourceTier,
} from '../rf/antennaSpec';

interface AntennaSpecEditorProps {
  antennaName: string;
  polarization?: string;
  connector?: string;
  lengthMm?: number | null;
  notes?: string;
  measuredMinSwr?: number | null;
  measuredMinSwrMhz?: number | null;
  spec: AntennaSpec | undefined;
  onChange: (spec: AntennaSpec | undefined) => void;
  defaultCollapsed?: boolean;
}

function parseOptionalNumber(val: string): number | null {
  const cleaned = val.trim().replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export const AntennaSpecEditor: React.FC<AntennaSpecEditorProps> = ({
  antennaName,
  polarization,
  connector,
  lengthMm,
  notes,
  measuredMinSwr,
  measuredMinSwrMhz,
  spec,
  onChange,
  defaultCollapsed = false,
}) => {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [promptCopied, setPromptCopied] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pasteWarnings, setPasteWarnings] = useState<string[]>([]);
  const [arConvInput, setArConvInput] = useState('');
  const [arConvMode, setArConvMode] = useState<'vas_inverse' | 'linear_ratio'>('vas_inverse');

  const matchedPreset = useMemo(() => matchAntennaSpecPreset(antennaName), [antennaName]);

  const ensureSpec = (): AntennaSpec => {
    if (spec) return cloneSpec(spec);
    if (matchedPreset) return cloneSpec(matchedPreset.spec);
    return createEmptyAntennaSpec(
      /patch|crosshair|yagi|helical|moxon|x-?air/i.test(antennaName) ? 'directional' : 'omni'
    );
  };

  const updateSpec = (mutator: (draft: AntennaSpec) => void) => {
    const next = ensureSpec();
    mutator(next);
    onChange(next);
  };

  const handleCopyPrompt = async () => {
    const prompt = buildAntennaResearchPrompt({
      name: antennaName,
      polarization,
      connector,
      lengthMm,
      notes,
      measuredMinSwr,
      measuredMinSwrMhz,
    });
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      // Fallback: open paste area with prompt if clipboard unavailable
      setPasteOpen(true);
      setPasteText(prompt);
    }
  };

  const handleApplyPastedJson = () => {
    const res = parseAntennaSpecJson(pasteText);
    if (res.error || !res.spec) {
      setPasteError(res.error ?? 'Failed to parse JSON.');
      setPasteWarnings([]);
      return;
    }
    setPasteError(null);
    setPasteWarnings(res.warnings);
    onChange(res.spec);
    setPasteOpen(false);
    setPasteText('');
    setCollapsed(false);
  };

  const handleConvertAr = () => {
    const num = parseOptionalNumber(arConvInput);
    if (num == null) return;
    const db = normalizeAxialRatioToDb(num, arConvMode);
    if (db == null) return;
    updateSpec((d) => {
      d.circularity.axialRatioDb = db;
      d.circularity.axialRatioRaw =
        arConvMode === 'vas_inverse' ? `${num} (VAS ratio)` : `${num} (linear ratio)`;
    });
    setArConvInput('');
  };

  const effectivePreview = spec ?? matchedPreset?.spec ?? null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-100/70 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-1.5 text-left cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
          <Radio className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Manufacturer / Lab RF Specs
          </span>
          {spec ? (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              Custom · {formatSourceTierLabel(spec.provenance.sourceTier)}
            </span>
          ) : matchedPreset ? (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
              Auto Preset
            </span>
          ) : (
            <span className="text-[10px] text-slate-500">Optional</span>
          )}
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            title="Copy an anti-hallucination AI prompt to look up verified specs for this antenna in Gemini / ChatGPT / Claude"
            className="px-2 py-1 rounded-md text-[11px] font-medium border border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 inline-flex items-center gap-1 cursor-pointer"
          >
            {promptCopied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" /> Copied Prompt
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" /> Copy AI Prompt
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setCollapsed(false);
              setPasteOpen((v) => !v);
              setPasteError(null);
            }}
            className={`px-2 py-1 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 cursor-pointer ${
              pasteOpen
                ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
            }`}
          >
            <ClipboardPaste className="w-3 h-3" /> Paste AI JSON
          </button>

          <AiHelpTrigger
            iconOnly
            size="xs"
            title="AI Spec Research & QC Thresholds"
            summary="Use an AI agent (or WebVNA MCP) to research verified Gain, Axial Ratio, and Spec VSWR bandwidth so WebVNA computes Realized Gain and detects out-of-spec units."
            mcpTools={['get_spec_research_prompt', 'get_antenna_detail']}
            howItWorks={[
              'Copy the pre-filled anti-hallucination prompt below and paste it into Claude, Gemini, ChatGPT, or Cursor (or let an MCP agent call get_spec_research_prompt).',
              'If you have a manufacturer datasheet screenshot or radiation pattern plot, attach it alongside the prompt so the agent extracts exact polar lobes.',
              'Copy the returned JSON and click "Paste AI JSON" right here — WebVNA validates axial ratio units and computes Realized Gain + QC compliance automatically.',
            ]}
            prompt={buildAntennaResearchPrompt({
              name: antennaName,
              polarization,
              connector,
              lengthMm,
              notes,
              measuredMinSwr,
              measuredMinSwrMhz,
            })}
          />
        </div>
      </div>

      {/* Collapsed Quick Summary */}
      {collapsed && effectivePreview && (
        <div className="px-3.5 py-2 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
            <span className="capitalize font-sans text-slate-300">
              {effectivePreview.radiationType}
            </span>
            {effectivePreview.gain.value != null && (
              <span>
                Gain <b className="text-slate-200">{effectivePreview.gain.value} {effectivePreview.gain.unit}</b>
              </span>
            )}
            {effectivePreview.circularity.axialRatioDb != null && (
              <span>
                AR <b className="text-slate-200">{effectivePreview.circularity.axialRatioDb} dB</b>
              </span>
            )}
            {effectivePreview.bandwidth.minMhz != null && effectivePreview.bandwidth.maxMhz != null && (
              <span>
                BW {effectivePreview.bandwidth.minMhz}–{effectivePreview.bandwidth.maxMhz} MHz
              </span>
            )}
          </div>
          {!spec && matchedPreset && (
            <button
              type="button"
              onClick={() => {
                onChange(cloneSpec(matchedPreset.spec));
                setCollapsed(false);
              }}
              className="text-sky-400 hover:underline font-sans cursor-pointer"
            >
              Customize preset
            </button>
          )}
        </div>
      )}

      {!collapsed && (
        <div className="p-3.5 space-y-3 text-xs">
          {/* Preset Match Banner or Preset Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {!spec && matchedPreset ? (
                <div className="flex items-center gap-2 text-[11px] text-sky-400">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Matched preset: <b>{matchedPreset.label}</b> (active automatically in Advisor)
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange(cloneSpec(matchedPreset.spec))}
                    className="px-2 py-0.5 rounded bg-sky-600 text-white font-semibold hover:bg-sky-500 cursor-pointer"
                  >
                    Save to Unit
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">Load preset:</span>
                  <select
                    value=""
                    onChange={(e) => {
                      const found = ANTENNA_SPEC_PRESETS.find((p) => p.id === e.target.value);
                      if (found) onChange(cloneSpec(found.spec));
                    }}
                    className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                  >
                    <option value="">— Choose built-in model —</option>
                    {ANTENNA_SPEC_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.spec.gain.value} {p.spec.gain.unit})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {spec && (
              <button
                type="button"
                onClick={() => onChange(undefined)}
                className="text-[11px] text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                title="Clear custom specs (falls back to auto preset if matched)"
              >
                <Trash2 className="w-3 h-3" /> Clear Custom Spec
              </button>
            )}
          </div>

          {/* Paste JSON from AI Drawer */}
          {pasteOpen && (
            <div className="p-2.5 rounded-lg border border-violet-500/40 bg-violet-500/10 space-y-2">
              <div className="text-[11px] text-violet-200">
                Paste the JSON returned by Gemini / ChatGPT / Claude (markdown fences are stripped automatically, and VAS axial ratios are normalized to dB):
              </div>
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='{"schemaVersion": 1, "radiationType": "omni", "gain": { ... }}'
                className="w-full px-2.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
              {pasteError && <div className="text-[11px] text-rose-400">{pasteError}</div>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="px-2.5 py-1 rounded-md border border-slate-600 text-[11px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyPastedJson}
                  className="px-3 py-1 rounded-md bg-violet-600 text-white font-semibold text-[11px] hover:bg-violet-500 cursor-pointer"
                >
                  Validate &amp; Apply JSON
                </button>
              </div>
            </div>
          )}

          {pasteWarnings.length > 0 && (
            <div className="p-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-300 space-y-0.5">
              {pasteWarnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {/* Core Spec Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Radiation Type</label>
              <select
                value={effectivePreview?.radiationType ?? 'omni'}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.radiationType = e.target.value as RadiationType;
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="omni">Omni (VTX / VRX)</option>
                <option value="directional">Directional (VRX Patch)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nominal Gain</label>
              <div className="flex">
                <input
                  type="number"
                  step="0.05"
                  value={effectivePreview?.gain.value ?? ''}
                  onChange={(e) =>
                    updateSpec((d) => {
                      d.gain.value = parseOptionalNumber(e.target.value);
                    })
                  }
                  placeholder="e.g. 1.9"
                  className="w-full px-2 py-1.5 rounded-l-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <select
                  value={effectivePreview?.gain.unit ?? 'dBic'}
                  onChange={(e) =>
                    updateSpec((d) => {
                      d.gain.unit = e.target.value as GainUnit;
                    })
                  }
                  className="px-1.5 py-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-[11px] font-mono"
                >
                  <option value="dBic">dBic</option>
                  <option value="dBi">dBi</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Gain Rated @ MHz</label>
              <input
                type="number"
                step="1"
                value={effectivePreview?.gain.atFreqMhz ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.gain.atFreqMhz = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="5800"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Gain Basis</label>
              <select
                value={effectivePreview?.gain.basis ?? 'unknown'}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.gain.basis = e.target.value as GainBasis;
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="unknown">Unknown</option>
                <option value="horizon_avg">Horizon Avg</option>
                <option value="boresight">Boresight</option>
                <option value="peak">Peak</option>
              </select>
            </div>
          </div>

          {/* Bandwidth & Unit Health Reference */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">BW Min (MHz)</label>
              <input
                type="number"
                value={effectivePreview?.bandwidth.minMhz ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.bandwidth.minMhz = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="5500"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">BW Max (MHz)</label>
              <input
                type="number"
                value={effectivePreview?.bandwidth.maxMhz ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.bandwidth.maxMhz = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="6000"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label
                className="block text-[11px] text-slate-400 mb-1"
                title="Used by Unit Health Check to detect damaged or detuned units"
              >
                Spec Max SWR
              </label>
              <input
                type="number"
                step="0.05"
                value={effectivePreview?.bandwidth.specMaxSwr ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.bandwidth.specMaxSwr = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="1.5"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label
                className="block text-[11px] text-slate-400 mb-1"
                title="Normalized Axial Ratio in dB (0 dB = ideal circular, <1.5 dB excellent)"
              >
                Axial Ratio (dB)
              </label>
              <input
                type="number"
                step="0.05"
                min={0}
                value={effectivePreview?.circularity.axialRatioDb ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.circularity.axialRatioDb = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="0.5"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Efficiency (%)</label>
              <input
                type="number"
                step="0.5"
                min={1}
                max={100}
                value={effectivePreview?.efficiency.pct ?? ''}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.efficiency.pct = parseOptionalNumber(e.target.value);
                  })
                }
                placeholder="85"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {effectivePreview?.radiationType === 'directional' ? 'Beamwidth (°)' : 'X-Pol (dB)'}
              </label>
              {effectivePreview?.radiationType === 'directional' ? (
                <input
                  type="number"
                  step="1"
                  value={effectivePreview?.pattern.beamwidthH_deg ?? ''}
                  onChange={(e) =>
                    updateSpec((d) => {
                      const v = parseOptionalNumber(e.target.value);
                      d.pattern.beamwidthH_deg = v;
                      if (d.pattern.beamwidthV_deg == null) d.pattern.beamwidthV_deg = v;
                    })
                  }
                  placeholder="60"
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              ) : (
                <input
                  type="number"
                  step="1"
                  value={effectivePreview?.circularity.xpolRejectionDb ?? ''}
                  onChange={(e) =>
                    updateSpec((d) => {
                      const v = parseOptionalNumber(e.target.value);
                      d.circularity.xpolRejectionDb = v != null ? Math.abs(v) : null;
                    })
                  }
                  placeholder="20"
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              )}
            </div>
          </div>

          {/* Quick Axial Ratio Scale Converter + Source Tier */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 shrink-0">AR → dB:</span>
              <select
                value={arConvMode}
                onChange={(e) => setArConvMode(e.target.value as 'vas_inverse' | 'linear_ratio')}
                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[10px]"
              >
                <option value="vas_inverse">VAS (0.9x)</option>
                <option value="linear_ratio">Linear (1.x)</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={arConvInput}
                onChange={(e) => setArConvInput(e.target.value)}
                placeholder={arConvMode === 'vas_inverse' ? '0.94' : '1.15'}
                className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={handleConvertAr}
                className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 hover:bg-sky-600 hover:text-white text-[10px] font-medium cursor-pointer"
              >
                Convert
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <label className="text-[10px] text-slate-500">Source Tier:</label>
              <select
                value={effectivePreview?.provenance.sourceTier ?? 'retail_spec'}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.provenance.sourceTier = e.target.value as SpecSourceTier;
                  })
                }
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
              >
                <option value="anechoic_lab">Anechoic Lab</option>
                <option value="manufacturer_detailed">Manufacturer Detailed</option>
                <option value="retail_spec">Retail Spec</option>
                <option value="estimated">Estimated</option>
              </select>
              <select
                value={effectivePreview?.efficiency.basis ?? 'unknown'}
                onChange={(e) =>
                  updateSpec((d) => {
                    d.efficiency.basis = e.target.value as EfficiencyBasis;
                  })
                }
                title="Efficiency basis"
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
              >
                <option value="unknown">Eff: unknown</option>
                <option value="anechoic_lab">Eff: lab</option>
                <option value="simulated">Eff: simulated</option>
                <option value="datasheet_claim">Eff: claim</option>
              </select>
            </div>
          </div>

          {/* Optional Gain Curve Badge */}
          {effectivePreview?.gain.curve && effectivePreview.gain.curve.length >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-[11px]">
              <span className="font-mono text-emerald-300">
                Gain curve ({effectivePreview.gain.curve.length} pts):{' '}
                {effectivePreview.gain.curve
                  .map((pt) => `${pt.freqMhz}M→${pt.gain}`)
                  .join(' · ')}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateSpec((d) => {
                    d.gain.curve = null;
                  })
                }
                className="text-rose-400 hover:underline cursor-pointer"
              >
                Clear curve
              </button>
            </div>
          )}

          {/* Spec Notes */}
          <div>
            <input
              value={effectivePreview?.provenance.notes ?? ''}
              onChange={(e) =>
                updateSpec((d) => {
                  d.provenance.notes = e.target.value;
                })
              }
              placeholder="Spec notes / caveats (e.g. peak gain rated at 5150 MHz, carbon-resilient pattern)..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
