import { useEffect, useRef } from 'react';
import {
  buildAiLibrarySummary,
  computeLinkBudget,
  evaluateAntennaInBand,
  evaluateUnitHealth,
  resolveEffectiveSpec,
} from '../rf/advisor';
import {
  buildAntennaResearchPrompt,
  parseAntennaSpecJson,
  type AntennaSpec,
} from '../rf/antennaSpec';
import { summarizeSweep, formatAntennaLabel, type SavedAntenna } from '../storage/antennaDb';
import { inferAntennaTaxonomy } from '../rf/taxonomy';
import type { MarkerBand, SweepPoint } from '../rf/math';

export interface WebVnaAgentContext {
  savedAntennas: SavedAntenna[];
  bands: MarkerBand[];
  livePoints: SweepPoint[];
  liveLabel: string;
  onUpdateAntenna: (antenna: SavedAntenna) => Promise<void>;
  onSwitchView?: (mode: 'analyzer' | 'tune' | 'cable' | 'filter' | 'library' | 'compare') => void;
}

export interface WebVnaAgentApi {
  version: string;
  help: () => Record<string, string>;
  listBands: () => { id: string; name: string; enabled: boolean; startMhz: number; stopMhz: number }[];
  listAntennas: () => Record<string, unknown>[];
  getAiSummary: (bandId?: string) => Record<string, unknown>;
  analyzeBand: (bandId?: string, polarization?: string) => Record<string, unknown>;
  computeLinkBudget: (txId: string, rxId: string, bandId?: string) => Record<string, unknown>;
  getResearchPrompt: (idOrName: string) => string;
  setAntennaSpec: (
    antennaId: string,
    specOrJson: AntennaSpec | string
  ) => Promise<{ ok: boolean; error?: string; warnings?: string[]; label?: string }>;
  getLiveSweepSummary: () => Record<string, unknown>;
  switchView: (mode: 'analyzer' | 'tune' | 'cable' | 'filter' | 'library' | 'compare') => void;
}

declare global {
  interface Window {
    __webvna?: WebVnaAgentApi;
  }
}

interface WebMcpModelContext {
  registerTool?: (tool: {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
  }) => void;
}

export function useWebVnaAgentBridge(ctx: WebVnaAgentContext): void {
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  useEffect(() => {
    const resolveBand = (bandId?: string): MarkerBand | null => {
      const { bands } = ctxRef.current;
      const enabled = bands.filter((b) => b.enabled);
      if (bandId) {
        const exact =
          bands.find((b) => b.id === bandId) ??
          bands.find((b) => b.name.toLowerCase().includes(bandId.toLowerCase()));
        if (exact) return exact;
      }
      return enabled[0] ?? bands[0] ?? null;
    };

    const api: WebVnaAgentApi = {
      version: '1.0',
      help: () => ({
        listBands: 'List configured RF bands with IDs and frequency ranges (MHz).',
        listAntennas: 'List all saved antennas with variants, specs, and unit health.',
        getAiSummary: 'getAiSummary(bandId?) -> Compact JSON summary of all antennas without raw sweeps.',
        analyzeBand: 'analyzeBand(bandId?, polarization?) -> VTX & VRX Advisor rankings + Realized Gain.',
        computeLinkBudget: 'computeLinkBudget(txId, rxId, bandId?) -> Combined TX+RX link gain per channel.',
        getResearchPrompt: 'getResearchPrompt(idOrName) -> Ready-to-use anti-hallucination spec research prompt.',
        setAntennaSpec: 'setAntennaSpec(antennaId, specOrJson) -> Validate, normalize, and save RF spec to IndexedDB.',
        getLiveSweepSummary: 'Summary of the currently loaded live sweep.',
        switchView: 'switchView("analyzer" | "tune" | "cable" | "filter" | "library" | "compare")',
      }),
      listBands: () =>
        ctxRef.current.bands.map((b) => ({
          id: b.id,
          name: b.name,
          enabled: b.enabled,
          startMhz: Number((b.startHz / 1e6).toFixed(3)),
          stopMhz: Number((b.stopHz / 1e6).toFixed(3)),
        })),
      listAntennas: () => {
        const band = resolveBand();
        return ctxRef.current.savedAntennas.map((a) => {
          const resolved = resolveEffectiveSpec(a);
          const health = evaluateUnitHealth(a.points, resolved.spec, band);
          return {
            id: a.id,
            label: formatAntennaLabel(a),
            name: a.name,
            unitNumber: a.unitNumber,
            polarization: a.polarization || null,
            connector: a.connector || null,
            lengthMm: a.lengthMm ?? null,
            taxonomy: inferAntennaTaxonomy(a),
            minSwr: Number(a.minSwr.toFixed(2)),
            minSwrMhz: Number((a.minSwrFreq / 1e6).toFixed(2)),
            specOrigin: resolved.origin,
            spec: resolved.spec,
            health: { status: health.status, label: health.label, detail: health.detail },
          };
        });
      },
      getAiSummary: (bandId?: string) => {
        const { savedAntennas, bands } = ctxRef.current;
        const target = bandId ? resolveBand(bandId) : null;
        return buildAiLibrarySummary(savedAntennas, target ? [target] : bands);
      },
      analyzeBand: (bandId?: string, polarization?: string) => {
        const band = resolveBand(bandId);
        if (!band) return { error: 'No bands configured.' };
        const polNorm = polarization?.trim().toUpperCase();
        const evals = ctxRef.current.savedAntennas
          .filter((a) => !polNorm || polNorm === 'ALL' || (a.polarization || '').toUpperCase() === polNorm)
          .map((a) => evaluateAntennaInBand(a, band))
          .filter((e) => e.inBand);

        const formatRow = (e: ReturnType<typeof evaluateAntennaInBand>) => ({
          id: e.antenna.id,
          label: e.label,
          polarization: e.polarization || null,
          radiationType: e.radiationType,
          specOrigin: e.specOrigin,
          health: e.health.status,
          avgSwr: Number(e.avgSwr.toFixed(2)),
          maxSwr: Number(e.maxSwr.toFixed(2)),
          avgMismatchLossDb: Number(e.avgMismatchLossDb.toFixed(2)),
          realizedGainAvgDb:
            e.realizedGainAvgDb != null ? Number(e.realizedGainAvgDb.toFixed(2)) : null,
          gainUnit: e.gainUnit,
          axialRatioDb: e.axialRatioDb,
          vtxSafe: e.vtxSafe,
          vtxScore: e.vtxScore,
          vtxVerdict: e.vtxVerdict,
          vtxWarnings: e.vtxWarnings,
          vrxScore: e.vrxScore,
          vrxSlot: e.vrxSlot,
          vrxVerdict: e.vrxVerdict,
        });

        const vtxRanking = [...evals]
          .filter((e) => e.radiationType === 'omni')
          .sort((a, b) => b.vtxScore - a.vtxScore)
          .map(formatRow);
        const vrxDirectional = [...evals]
          .filter((e) => e.vrxSlot === 'directional')
          .sort((a, b) => b.vrxScore - a.vrxScore)
          .map(formatRow);
        const vrxOmni = [...evals]
          .filter((e) => e.vrxSlot === 'omni')
          .sort((a, b) => b.vrxScore - a.vrxScore)
          .map(formatRow);

        return {
          band: { id: band.id, name: band.name, startMhz: band.startHz / 1e6, stopMhz: band.stopHz / 1e6 },
          vtxRanking,
          vrxDirectional,
          vrxOmni,
        };
      },
      computeLinkBudget: (txId: string, rxId: string, bandId?: string) => {
        const band = resolveBand(bandId);
        if (!band) return { error: 'No bands configured.' };
        const tx = ctxRef.current.savedAntennas.find((a) => a.id === txId);
        const rx = ctxRef.current.savedAntennas.find((a) => a.id === rxId);
        if (!tx || !rx) return { error: 'TX or RX antenna ID not found.' };
        return computeLinkBudget(tx, rx, band) as unknown as Record<string, unknown>;
      },
      getResearchPrompt: (idOrName: string) => {
        const found = ctxRef.current.savedAntennas.find(
          (a) => a.id === idOrName || a.name.toLowerCase() === idOrName.toLowerCase()
        );
        if (found) {
          return buildAntennaResearchPrompt({
            name: found.name,
            polarization: found.polarization,
            connector: found.connector,
            lengthMm: found.lengthMm,
            notes: found.notes,
          });
        }
        return buildAntennaResearchPrompt({ name: idOrName });
      },
      setAntennaSpec: async (antennaId: string, specOrJson: AntennaSpec | string) => {
        const target = ctxRef.current.savedAntennas.find((a) => a.id === antennaId);
        if (!target) return { ok: false, error: `Antenna "${antennaId}" not found.` };
        const raw = typeof specOrJson === 'string' ? specOrJson : JSON.stringify(specOrJson);
        const parsed = parseAntennaSpecJson(raw);
        if (parsed.error || !parsed.spec) {
          return { ok: false, error: parsed.error ?? 'Invalid spec JSON.' };
        }
        await ctxRef.current.onUpdateAntenna({ ...target, spec: parsed.spec });
        return {
          ok: true,
          label: formatAntennaLabel(target),
          warnings: parsed.warnings,
        };
      },
      getLiveSweepSummary: () => {
        const { livePoints, liveLabel } = ctxRef.current;
        const s = summarizeSweep(livePoints);
        return {
          label: liveLabel,
          pointCount: livePoints.length,
          startMhz: Number((s.startHz / 1e6).toFixed(3)),
          stopMhz: Number((s.stopHz / 1e6).toFixed(3)),
          minSwr: Number(s.minSwr.toFixed(2)),
          minSwrMhz: Number((s.minSwrFreq / 1e6).toFixed(3)),
        };
      },
      switchView: (mode) => ctxRef.current.onSwitchView?.(mode),
    };

    window.__webvna = api;

    // Progressive enhancement: register tools with WebMCP (navigator.modelContext) when available
    const modelCtx = (navigator as Navigator & { modelContext?: WebMcpModelContext }).modelContext;
    if (modelCtx?.registerTool) {
      try {
        modelCtx.registerTool({
          name: 'webvna_get_ai_summary',
          description: 'Get a compact JSON summary of all saved VNA antennas, band SWR metrics, specs, and VTX/VRX scores.',
          inputSchema: {
            type: 'object',
            properties: { bandId: { type: 'string', description: 'Optional band ID or name filter' } },
          },
          execute: (input) => api.getAiSummary(typeof input.bandId === 'string' ? input.bandId : undefined),
        });
        modelCtx.registerTool({
          name: 'webvna_analyze_band',
          description: 'Rank saved antennas for VTX (drone TX) and VRX (goggles RX) in a frequency band.',
          inputSchema: {
            type: 'object',
            properties: {
              bandId: { type: 'string' },
              polarization: { type: 'string', enum: ['ALL', 'RHCP', 'LHCP', 'Linear'] },
            },
          },
          execute: (input) =>
            api.analyzeBand(
              typeof input.bandId === 'string' ? input.bandId : undefined,
              typeof input.polarization === 'string' ? input.polarization : undefined
            ),
        });
        modelCtx.registerTool({
          name: 'webvna_set_antenna_spec',
          description: 'Attach or update manufacturer/lab RF specifications (gain, axial ratio, bandwidth) on a saved antenna.',
          inputSchema: {
            type: 'object',
            required: ['antennaId', 'specJson'],
            properties: {
              antennaId: { type: 'string' },
              specJson: { type: 'string', description: 'AntennaSpec schemaVersion 1 JSON string' },
            },
          },
          execute: (input) =>
            api.setAntennaSpec(String(input.antennaId ?? ''), String(input.specJson ?? '')),
        });
      } catch {
        // Ignore if browser's experimental WebMCP API rejects duplicate registration
      }
    }

    return () => {
      if (window.__webvna === api) {
        delete window.__webvna;
      }
    };
  }, []);
}
