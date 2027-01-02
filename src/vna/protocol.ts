/**
 * Universal Multi-Protocol Web Serial VNA Client for WebVNA.
 *
 * Supports two hardware protocol families with automatic handshake detection:
 *  1. V2 Binary Protocol (`v2-binary`):
 *     - LiteVNA-64 (bench-tested, stock v1.4+ & DipStick PC-Link, 50 kHz – 6.3 GHz)
 *     - LiteVNA-62 (community beta, 50 kHz – 6.3 GHz)
 *     - NanoVNA-V2 / S-A-A-2 / SAA-2N / V2 Plus / V2 Plus4 (community beta, 50 kHz – 4.4 GHz)
 *
 *  2. ChibiOS ASCII Shell Protocol (`nanovna-shell`, `ch>` prompt):
 *     - NanoVNA-H & NanoVNA-H4 (DiSlord 1.x / DipStick firmware, 50 kHz – 1.5 GHz)
 *     - NanoVNA-D / Original 2019 NanoVNA (DiSlord or classic edy555 firmware)
 *     - NanoVNA-F (original SYSJOINT, 50 kHz – 1.5 GHz)
 *     - NanoVNA-F V2 (SYSJOINT 0.2–0.6.x, 50 kHz – 3.0 GHz)
 *     - NanoVNA-F V3 (SYSJOINT, 1 MHz – 6.3 GHz)
 *     - SYSJOINT SV4401A / SV6301A & JNCRadio VNA 3G
 *
 * Features automatic multi-segment sweep stitching up to 1001 points, 3-tier ASCII
 * sweep negotiation (`scan ... 7` -> `scan`+`data` -> `sweep`+`data`), battery telemetry,
 * and a sanitized serial diagnostic log for community hardware testing.
 */
import type { SweepPoint } from '../rf/math';

const CMD_NOP = 0x00;
const CMD_INDICATE = 0x0d; // Also ASCII '\r' — probes BOTH V2 binary ('2') and ASCII shell ('ch>')!
const CMD_READ = 0x10;
const CMD_READ2 = 0x11;
const CMD_READFIFO = 0x18;
const CMD_WRITE = 0x20;
const CMD_WRITE2 = 0x21;
const CMD_WRITE8 = 0x23;

const REG_SWEEP_START = 0x00;
const REG_SWEEP_STEP = 0x10;
const REG_SWEEP_POINTS = 0x20;
const REG_VALS_PER_FREQ = 0x22;
const REG_RAW_MODE = 0x26;
const REG_VALUES_FIFO = 0x30;
const REG_AVERAGE = 0x40;
const REG_TX_POWER = 0x42;
const REG_VBAT_MV = 0x5c;
const REG_DEVICE_VARIANT = 0xf0;
const REG_PROTO_VERSION = 0xf1;
const REG_HW_REVISION = 0xf2;
const REG_FW_MAJOR = 0xf3;
const REG_FW_MINOR = 0xf4;

export type VnaProtocolId = 'v2-binary' | 'nanovna-shell';
export type DeviceSupportTier = 'bench-tested' | 'community-beta';
type ShellSweepMethod = 'scan_mask' | 'scan_data' | 'sweep_data';

export interface DeviceInfo {
  name: string;
  protocol: VnaProtocolId;
  supportTier: DeviceSupportTier;
  variant: number;
  protoVersion: number;
  hwRev: number;
  fwMajor: number;
  fwMinor: number;
  firmwareText: string;
  vbatMv: number;
  minFreqHz: number;
  maxFreqHz: number;
  maxSegmentPoints: number;
  supportsTxPower: boolean;
  supportsAverage: boolean;
  rawInfo?: string;
}

export interface SweepConfig {
  startHz: number;
  stopHz: number;
  points: number;
  average: number; // 1..10
  txPower: number; // 0..3
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('ascii');

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseSemver(text: string): { major: number; minor: number; patch: number; raw: string } {
  const m = text.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return { major: 0, minor: 0, patch: 0, raw: text.trim().slice(0, 48) };
  return {
    major: parseInt(m[1], 10) || 0,
    minor: parseInt(m[2], 10) || 0,
    patch: parseInt(m[3] || '0', 10) || 0,
    raw: m[0],
  };
}

function semverGte(
  v: { major: number; minor: number; patch: number },
  maj: number,
  min: number,
  pat = 0
): boolean {
  if (v.major !== maj) return v.major > maj;
  if (v.minor !== min) return v.minor > min;
  return v.patch >= pat;
}

function parseVbatMv(lines: string[]): number {
  const joined = lines.join(' ');
  const mvMatch = joined.match(/(\d{4})\s*m?v/i);
  if (mvMatch) {
    const val = parseInt(mvMatch[1], 10);
    if (val >= 2500 && val <= 5500) return val;
  }
  const vMatch = joined.match(/(\d\.\d{1,3})\s*v/i);
  if (vMatch) {
    const val = Math.round(parseFloat(vMatch[1]) * 1000);
    if (val >= 2500 && val <= 5500) return val;
  }
  const bareNum = joined.match(/\b(\d{4})\b/);
  if (bareNum) {
    const val = parseInt(bareNum[1], 10);
    if (val >= 2500 && val <= 5500) return val;
  }
  return 0;
}

/**
 * Identifies a ChibiOS ASCII shell VNA from its `info`, `version`, and `help` output.
 * Mirrors NanoVNA-Saver Hardware.py detection rules + VNA Air compatibility matrix.
 */
export function identifyShellDevice(
  infoText: string,
  versionText: string,
  helpText: string
): Omit<DeviceInfo, 'vbatMv'> & { preferredSweepMethod: ShellSweepMethod; hasVbat: boolean } {
  const combined = `${infoText}\n${versionText}`.trim();
  const lower = combined.toLowerCase();
  const helpLower = helpText.toLowerCase();
  const ver = parseSemver(versionText || infoText);
  const isDipStick = lower.includes('dipstick');
  const hasScan = /\bscan\b/.test(helpLower);
  const hasVbat = /\bvbat\b/.test(helpLower);

  let name = 'NanoVNA';
  let minFreqHz = 50_000;
  let maxFreqHz = 1_500_000_000;
  let maxSegmentPoints = 101;
  let preferredSweepMethod: ShellSweepMethod = hasScan ? 'scan_data' : 'sweep_data';

  if (lower.includes('nanovna-f_v3') || lower.includes('nanovna-f v3')) {
    name = 'NanoVNA-F V3';
    minFreqHz = 1_000_000;
    maxFreqHz = 6_300_000_000;
    maxSegmentPoints = 801;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('nanovna-f_v2') || lower.includes('nanovna-f v2')) {
    name = 'NanoVNA-F V2';
    minFreqHz = 50_000;
    maxFreqHz = 3_000_000_000;
    if (semverGte(ver, 0, 5, 0)) maxSegmentPoints = 301;
    else if (semverGte(ver, 0, 2, 0)) maxSegmentPoints = 201;
    else maxSegmentPoints = 101;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('nanovna-f')) {
    name = 'NanoVNA-F';
    minFreqHz = 50_000;
    maxFreqHz = 1_500_000_000;
    maxSegmentPoints = 101;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('sv6301a')) {
    name = 'SYSJOINT SV6301A';
    minFreqHz = 1_000_000;
    maxFreqHz = 6_300_000_000;
    maxSegmentPoints = 201;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('sv4401a')) {
    name = 'SYSJOINT SV4401A';
    minFreqHz = 50_000;
    maxFreqHz = 4_400_000_000;
    maxSegmentPoints = 201;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('jncradio')) {
    name = 'JNCRadio VNA 3G';
    minFreqHz = 50_000;
    maxFreqHz = 3_000_000_000;
    maxSegmentPoints = 201;
    preferredSweepMethod = hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('nanovna-h 4') || lower.includes('nanovna-h4')) {
    name = isDipStick ? 'NanoVNA-H4 (DipStick)' : 'NanoVNA-H4';
    minFreqHz = 50_000;
    maxFreqHz = 1_500_000_000;
    maxSegmentPoints = isDipStick ? 201 : 401;
    preferredSweepMethod = hasScan && (semverGte(ver, 0, 7, 1) || isDipStick) ? 'scan_mask' : hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('nanovna-h')) {
    name = isDipStick ? 'NanoVNA-H (DipStick)' : 'NanoVNA-H';
    minFreqHz = 50_000;
    maxFreqHz = 1_500_000_000;
    maxSegmentPoints = 101;
    preferredSweepMethod = hasScan && (semverGte(ver, 0, 7, 1) || isDipStick) ? 'scan_mask' : hasScan ? 'scan_data' : 'sweep_data';
  } else if (lower.includes('nanovna')) {
    name = isDipStick ? 'NanoVNA (DipStick)' : 'NanoVNA';
    minFreqHz = 50_000;
    maxFreqHz = semverGte(ver, 0, 7, 0) ? 1_500_000_000 : 900_000_000;
    maxSegmentPoints = 101;
    preferredSweepMethod = hasScan && semverGte(ver, 0, 7, 1) ? 'scan_mask' : hasScan ? 'scan_data' : 'sweep_data';
  }

  const fwLabel = versionText.trim()
    ? versionText.trim().split('\n')[0].slice(0, 48)
    : ver.raw
      ? `v${ver.raw}`
      : 'ASCII Shell';

  return {
    name,
    protocol: 'nanovna-shell',
    supportTier: 'community-beta',
    variant: 1,
    protoVersion: 1,
    hwRev: 0,
    fwMajor: ver.major,
    fwMinor: ver.minor,
    firmwareText: fwLabel,
    minFreqHz,
    maxFreqHz,
    maxSegmentPoints,
    supportsTxPower: false,
    supportsAverage: false,
    rawInfo: infoText.slice(0, 600),
    preferredSweepMethod,
    hasVbat,
  };
}

/**
 * Splits `[startHz, stopHz]` with `totalPoints` into contiguous non-overlapping segments
 * each containing at most `maxPerSegment` points (matching NanoVNA-Saver segmentation).
 */
export function buildSweepSegments(
  startHz: number,
  stopHz: number,
  totalPoints: number,
  maxPerSegment: number
): Array<{ startHz: number; stopHz: number; points: number }> {
  const nTotal = Math.max(2, Math.round(totalPoints));
  const maxSeg = Math.max(2, Math.round(maxPerSegment));
  if (nTotal <= maxSeg) {
    return [{ startHz: Math.round(startHz), stopHz: Math.round(stopHz), points: nTotal }];
  }

  const stepHz = (stopHz - startHz) / (nTotal - 1);
  const segments: Array<{ startHz: number; stopHz: number; points: number }> = [];
  let idx = 0;

  while (idx < nTotal) {
    const remaining = nTotal - idx;
    // Avoid a 1-point tail segment (some firmwares reject points=1)
    let count = Math.min(maxSeg, remaining);
    if (remaining - count === 1 && count > 2) {
      count -= 1;
    }
    const segStart = Math.round(startHz + idx * stepHz);
    const segStop =
      idx + count >= nTotal
        ? Math.round(stopHz)
        : Math.round(startHz + (idx + count - 1) * stepHz);
    segments.push({ startHz: segStart, stopHz: Math.max(segStart + 1, segStop), points: count });
    idx += count;
  }

  return segments;
}

export class VnaClient {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private rxQueue: number[] = [];
  private rxClosed = false;
  private rxWaiters: Array<() => void> = [];
  private abortFlag = false;
  private shellSweepMethod: ShellSweepMethod = 'scan_mask';
  private shellHasVbat = false;
  private debugLines: string[] = [];
  public info: DeviceInfo | null = null;

  private startRxPump(): void {
    this.rxClosed = false;
    const reader = this.reader;
    if (!reader) return;
    void (async () => {
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value && value.length > 0) {
            for (let i = 0; i < value.length; i++) this.rxQueue.push(value[i]);
            this.notifyRxWaiters();
          }
        }
      } catch {
        // stream cancelled or port unplugged
      } finally {
        this.rxClosed = true;
        this.notifyRxWaiters();
      }
    })();
  }

  private notifyRxWaiters(): void {
    if (this.rxWaiters.length === 0) return;
    const waiters = this.rxWaiters.splice(0);
    for (const fn of waiters) fn();
  }

  private waitForRx(timeoutMs: number): Promise<void> {
    if (this.rxClosed || timeoutMs <= 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const idx = this.rxWaiters.indexOf(done);
        if (idx >= 0) this.rxWaiters.splice(idx, 1);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.rxWaiters.push(done);
    });
  }

  get connected(): boolean {
    return this.port !== null && this.writer !== null;
  }

  abort(): void {
    this.abortFlag = true;
  }

  private logDebug(entry: string): void {
    const ts = new Date().toISOString().slice(11, 23);
    this.debugLines.push(`[${ts}] ${entry}`);
    if (this.debugLines.length > 60) {
      this.debugLines.splice(0, this.debugLines.length - 60);
    }
  }

  getDebugLog(): string {
    const header = this.info
      ? `Device: ${this.info.name} | Protocol: ${this.info.protocol} | FW: ${this.info.firmwareText} | MaxFreq: ${(this.info.maxFreqHz / 1e6).toFixed(0)} MHz | MaxSegPts: ${this.info.maxSegmentPoints} | SweepMethod: ${this.info.protocol === 'nanovna-shell' ? this.shellSweepMethod : 'v2-fifo'}`
      : 'Device: Not connected';
    return `${header}\n${this.debugLines.join('\n')}`;
  }

  /**
   * Connects over Web Serial and automatically detects either V2 Binary
   * (LiteVNA-64/62, NanoVNA-V2/S-A-A-2) or ChibiOS ASCII Shell
   * (NanoVNA-H, H4, DipStick, NanoVNA-F, F V2, F V3, SV4401A/SV6301A).
   */
  async connect(existingPort?: SerialPort): Promise<DeviceInfo> {
    if (!existingPort && !isWebSerialSupported()) {
      throw new Error('Web Serial API is not supported in this browser. Use Chrome, Edge, Brave, or Arc.');
    }

    this.debugLines = [];
    const port = existingPort ?? (await navigator.serial.requestPort());
    await port.open({ baudRate: 115200, bufferSize: 32768 });
    try {
      await port.setSignals({ dataTerminalReady: true, requestToSend: true });
    } catch {
      // Some virtual/bridge ports ignore DTR/RTS
    }

    this.port = port;
    this.rxQueue = [];
    this.writer = port.writable!.getWriter();
    this.reader = port.readable!.getReader();
    this.startRxPump();

    try {
      const usbInfo = typeof port.getInfo === 'function' ? port.getInfo() : {};
      this.logDebug(
        `Port opened (VID=${usbInfo.usbVendorId ? '0x' + usbInfo.usbVendorId.toString(16) : '?'}, PID=${usbInfo.usbProductId ? '0x' + usbInfo.usbProductId.toString(16) : '?'})`
      );

      await sleep(60);
      await this.drainRx(80);

      const detected = await this.probeProtocol();
      this.logDebug(`Protocol probe result: ${detected}`);

      if (detected === 'v2-binary') {
        return await this.initV2Binary();
      }
      return await this.initNanoVnaShell();
    } catch (err) {
      this.logDebug(`Connect error: ${err instanceof Error ? err.message : String(err)}`);
      await this.disconnect();
      throw err;
    }
  }

  private async probeProtocol(): Promise<VnaProtocolId> {
    // Probe 1: Send single CR (0x0D).
    // - V2 Binary treats 0x0D as CMD_INDICATE and replies with single byte '2' (0x32).
    // - ChibiOS ASCII shell replies with 'ch> ' or '\r\nch> ' or '\r\n?\r\nch> '.
    await this.writeBytes(new Uint8Array([CMD_INDICATE]));
    const firstChunk = await this.readAvailable(350);
    if (firstChunk.length > 0) {
      const txt = textDecoder.decode(firstChunk);
      this.logDebug(`Probe 1 RX (${firstChunk.length}B): ${JSON.stringify(txt.slice(0, 48))}`);
      if (txt.includes('ch>')) return 'nanovna-shell';
      if (firstChunk[0] === 0x32 && firstChunk.length <= 4) return 'v2-binary';
    }

    // Probe 2: V2 reset (8x NOP + INDICATE) in case V2 was stuck mid-register write
    await this.writeBytes(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, CMD_INDICATE]));
    const secondChunk = await this.readAvailable(650);
    if (secondChunk.length > 0) {
      const txt = textDecoder.decode(secondChunk);
      this.logDebug(`Probe 2 RX (${secondChunk.length}B): ${JSON.stringify(txt.slice(0, 48))}`);
      if (txt.includes('ch>')) return 'nanovna-shell';
      if (secondChunk.includes(0x32)) return 'v2-binary';
    }

    // Probe 3: Classic ASCII CR retry (some NanoVNA-H/F firmwares need a second CR after boot)
    await this.writeBytes(textEncoder.encode('\r'));
    const thirdChunk = await this.readAvailable(600);
    if (thirdChunk.length > 0) {
      const txt = textDecoder.decode(thirdChunk);
      this.logDebug(`Probe 3 RX (${thirdChunk.length}B): ${JSON.stringify(txt.slice(0, 48))}`);
      if (txt.includes('ch>')) return 'nanovna-shell';
      if (thirdChunk[0] === 0x32) return 'v2-binary';
    }

    throw new Error(
      'No compatible VNA responded (neither V2 binary nor NanoVNA ch> shell). Check USB data cable, close NanoVNA-Saver/PuTTY, and ensure VNA is not in DFU mode.'
    );
  }

  private async initV2Binary(): Promise<DeviceInfo> {
    const variant = await this.readReg8(REG_DEVICE_VARIANT);
    const protoVersion = await this.readReg8(REG_PROTO_VERSION);
    const hwRev = await this.readReg8(REG_HW_REVISION);
    const fwMajor = await this.readReg8(REG_FW_MAJOR);
    const fwMinor = await this.readReg8(REG_FW_MINOR);

    if (fwMajor === 0xff) {
      throw new Error('Device is in DFU bootloader mode. Power-cycle your VNA normally and reconnect.');
    }

    const isLite = variant === 2 && (hwRev >= 2 || fwMajor >= 2);
    let vbatMv = 0;
    if (isLite) {
      try {
        const rawMv = await this.readReg16(REG_VBAT_MV);
        if (rawMv >= 2500 && rawMv <= 5500) vbatMv = rawMv;
      } catch {
        vbatMv = 0;
      }
    }

    const maxFreqHz = isLite
      ? 6_300_000_000
      : hwRev >= 4
        ? 4_400_000_000
        : 3_000_000_000;

    this.info = {
      name: isLite ? 'LiteVNA-64' : 'NanoVNA-V2 / S-A-A-2',
      protocol: 'v2-binary',
      supportTier: isLite ? 'bench-tested' : 'community-beta',
      variant,
      protoVersion,
      hwRev,
      fwMajor,
      fwMinor,
      firmwareText: `v${fwMajor}.${fwMinor} (HW ${hwRev})`,
      vbatMv,
      minFreqHz: 50_000,
      maxFreqHz,
      maxSegmentPoints: 1001,
      supportsTxPower: isLite,
      supportsAverage: isLite,
    };
    this.logDebug(
      `V2 Binary init OK: ${this.info.name}, variant=${variant}, proto=${protoVersion}, hw=${hwRev}, fw=${fwMajor}.${fwMinor}, vbat=${vbatMv}mV`
    );
    return this.info;
  }

  private async initNanoVnaShell(): Promise<DeviceInfo> {
    await this.drainRx(40);
    const infoLines = await this.execShellCommand('info', 2500).catch(() => [] as string[]);
    const versionLines = await this.execShellCommand('version', 2000).catch(() => [] as string[]);
    const helpLines = await this.execShellCommand('help', 2500).catch(() => [] as string[]);

    const infoText = infoLines.join('\n');
    const versionText = versionLines.join('\n');
    const helpText = helpLines.join(' ');
    this.logDebug(`Shell info: ${infoText.replace(/\n/g, ' | ').slice(0, 220)}`);
    this.logDebug(`Shell version: ${versionText.replace(/\n/g, ' | ').slice(0, 120)}`);

    const identified = identifyShellDevice(infoText, versionText, helpText);
    this.shellSweepMethod = identified.preferredSweepMethod;
    this.shellHasVbat = identified.hasVbat;

    let vbatMv = 0;
    if (this.shellHasVbat) {
      const vbatLines = await this.execShellCommand('vbat', 1500).catch(() => [] as string[]);
      vbatMv = parseVbatMv(vbatLines);
    }

    const { preferredSweepMethod: _p, hasVbat: _h, ...deviceFields } = identified;
    this.info = {
      ...deviceFields,
      vbatMv,
    };
    this.logDebug(
      `ASCII Shell init OK: ${this.info.name} (${this.info.firmwareText}), maxFreq=${(this.info.maxFreqHz / 1e6).toFixed(0)}MHz, maxSeg=${this.info.maxSegmentPoints}, method=${this.shellSweepMethod}`
    );
    return this.info;
  }

  async refreshVbat(): Promise<number> {
    if (!this.connected || !this.info) return 0;
    try {
      if (this.info.protocol === 'v2-binary') {
        if (!this.info.supportsTxPower) return 0; // LiteVNA only
        const mv = await this.readReg16(REG_VBAT_MV);
        const clean = mv >= 2500 && mv <= 5500 ? mv : 0;
        this.info = { ...this.info, vbatMv: clean };
        return clean;
      }
      if (this.shellHasVbat) {
        const lines = await this.execShellCommand('vbat', 1500);
        const mv = parseVbatMv(lines);
        if (mv > 0) this.info = { ...this.info, vbatMv: mv };
        return mv;
      }
    } catch {
      // ignore transient battery poll failure
    }
    return 0;
  }

  async disconnect(): Promise<void> {
    this.abortFlag = true;
    try {
      if (this.writer && this.info) {
        if (this.info.protocol === 'v2-binary') {
          // Tell LiteVNA / DipStick to exit PC mode cleanly
          await this.writeBytes(new Uint8Array([CMD_WRITE, REG_RAW_MODE, 0x02]));
        } else {
          // Resume live screen sweeps on NanoVNA-H / H4 / F
          await this.writeBytes(textEncoder.encode('resume\r'));
        }
      }
    } catch {
      // ignore if unplugged
    }
    try {
      if (this.reader) {
        await this.reader.cancel();
        this.reader.releaseLock();
      }
    } catch {
      // ignore
    }
    try {
      if (this.writer) {
        this.writer.releaseLock();
      }
    } catch {
      // ignore
    }
    try {
      if (this.port) {
        await this.port.close();
      }
    } catch {
      // ignore
    }
    this.reader = null;
    this.writer = null;
    this.port = null;
    this.info = null;
    this.rxQueue = [];
  }

  async sweep(
    cfg: SweepConfig,
    onProgress?: (done: number, total: number, partial: SweepPoint[]) => void
  ): Promise<SweepPoint[]> {
    if (!this.connected || !this.info) throw new Error('VNA not connected');
    this.abortFlag = false;

    if (this.info.protocol === 'v2-binary') {
      return await this.sweepV2Binary(cfg, onProgress);
    }
    return await this.sweepNanoVnaShell(cfg, onProgress);
  }

  private async sweepV2Binary(
    cfg: SweepConfig,
    onProgress?: (done: number, total: number, partial: SweepPoint[]) => void
  ): Promise<SweepPoint[]> {
    const info = this.info!;
    const points = Math.max(2, Math.min(1001, Math.round(cfg.points)));
    const startHz = Math.max(info.minFreqHz, Math.min(info.maxFreqHz - 1000, Math.round(cfg.startHz)));
    const stopHz = Math.max(startHz + 1, Math.min(info.maxFreqHz, Math.round(cfg.stopHz)));
    const stepHz = Math.round((stopHz - startHz) / (points - 1));

    await this.writeReg64(REG_SWEEP_START, BigInt(startHz));
    await this.writeReg64(REG_SWEEP_STEP, BigInt(stepHz));
    await this.writeReg16(REG_SWEEP_POINTS, points);
    await this.writeReg16(REG_VALS_PER_FREQ, 1);
    if (info.supportsAverage) {
      await this.writeReg8(REG_AVERAGE, Math.max(1, Math.min(10, Math.round(cfg.average))));
    }
    if (info.supportsTxPower) {
      await this.writeReg8(REG_TX_POWER, Math.max(0, Math.min(3, Math.round(cfg.txPower))));
    }
    // Clear/reset FIFO
    await this.writeReg8(REG_VALUES_FIFO, 0);

    const out: SweepPoint[] = [];
    const chunkSize = 32;
    let remaining = points;

    while (remaining > 0) {
      if (this.abortFlag) break;
      const n = Math.min(chunkSize, remaining);
      await this.writeBytes(new Uint8Array([CMD_READFIFO, REG_VALUES_FIFO, n]));
      const raw = await this.readExact(n * 32, 15000);
      const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);

      for (let i = 0; i < n; i++) {
        const off = i * 32;
        const fwdRe = dv.getInt32(off + 0, true);
        const fwdIm = dv.getInt32(off + 4, true);
        const rev0Re = dv.getInt32(off + 8, true);
        const rev0Im = dv.getInt32(off + 12, true);
        const rev1Re = dv.getInt32(off + 16, true);
        const rev1Im = dv.getInt32(off + 20, true);
        const freqIdx = dv.getUint16(off + 24, true);

        const fwdMag2 = fwdRe * fwdRe + fwdIm * fwdIm;
        let s11Re = 0;
        let s11Im = 0;
        let s21Re = 0;
        let s21Im = 0;
        if (fwdMag2 > 0) {
          s11Re = (rev0Re * fwdRe + rev0Im * fwdIm) / fwdMag2;
          s11Im = (rev0Im * fwdRe - rev0Re * fwdIm) / fwdMag2;
          s21Re = (rev1Re * fwdRe + rev1Im * fwdIm) / fwdMag2;
          s21Im = (rev1Im * fwdRe - rev1Re * fwdIm) / fwdMag2;
        }

        const freq = startHz + freqIdx * stepHz;
        out.push({
          freq,
          s11: { re: s11Re, im: s11Im },
          s21: { re: s21Re, im: s21Im },
        });
      }

      remaining -= n;
      onProgress?.(out.length, points, out);
    }

    out.sort((a, b) => a.freq - b.freq);
    return out;
  }

  private async sweepNanoVnaShell(
    cfg: SweepConfig,
    onProgress?: (done: number, total: number, partial: SweepPoint[]) => void
  ): Promise<SweepPoint[]> {
    const info = this.info!;
    const totalPoints = Math.max(2, Math.min(1001, Math.round(cfg.points)));
    const startHz = Math.max(info.minFreqHz, Math.min(info.maxFreqHz - 1000, Math.round(cfg.startHz)));
    const stopHz = Math.max(startHz + 1, Math.min(info.maxFreqHz, Math.round(cfg.stopHz)));
    const segments = buildSweepSegments(startHz, stopHz, totalPoints, info.maxSegmentPoints);

    const out: SweepPoint[] = [];
    for (const seg of segments) {
      if (this.abortFlag) break;
      const segPts = await this.sweepShellSegment(seg.startHz, seg.stopHz, seg.points);
      out.push(...segPts);
      onProgress?.(Math.min(out.length, totalPoints), totalPoints, out);
    }

    out.sort((a, b) => a.freq - b.freq);
    return out;
  }

  private async sweepShellSegment(
    startHz: number,
    stopHz: number,
    points: number
  ): Promise<SweepPoint[]> {
    // Tier 1: DiSlord fast single-command `scan {start} {stop} {points} 7`
    // Mask 7 = 0b111 = OUT_FREQ (1) | OUT_DATA0 S11 (2) | OUT_DATA1 S21 (4)
    if (this.shellSweepMethod === 'scan_mask') {
      const lines = await this.execShellCommand(`scan ${startHz} ${stopHz} ${points} 7`, 15000);
      const parsed = this.parseScanMaskLines(lines);
      if (parsed.length >= Math.max(2, Math.floor(points * 0.9))) {
        return parsed;
      }
      this.logDebug(
        `scan_mask returned ${parsed.length}/${points} pts (sample: ${JSON.stringify(lines[0] || '')}); falling back to scan_data`
      );
      this.shellSweepMethod = 'scan_data';
    }

    // Tier 2: `scan {start} {stop} {points}` + `frequencies` + `data 0` + `data 1`
    // Works on NanoVNA-F V2, NanoVNA-F V3, NanoVNA-F, older DiSlord, SV4401A/SV6301A
    if (this.shellSweepMethod === 'scan_data') {
      const scanResp = await this.execShellCommand(`scan ${startHz} ${stopHz} ${points}`, 15000);
      const errText = scanResp.join(' ').toLowerCase();
      if (errText.includes('usage') || errText.includes('?') || errText.includes('invalid')) {
        this.logDebug(`scan 3-arg unsupported (${errText.slice(0, 60)}); falling back to sweep_data`);
        this.shellSweepMethod = 'sweep_data';
      } else {
        return await this.readShellFreqAndData(startHz, stopHz, points);
      }
    }

    // Tier 3: Classic `sweep {start} {stop} {points}` + `frequencies` + `data 0` + `data 1`
    await this.execShellCommand(`sweep ${startHz} ${stopHz} ${points}`, 15000);
    await sleep(250);
    return await this.readShellFreqAndData(startHz, stopHz, points);
  }

  private parseScanMaskLines(lines: string[]): SweepPoint[] {
    const pts: SweepPoint[] = [];
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 3) continue;
      const f = Number(parts[0]);
      const s11Re = Number(parts[1]);
      const s11Im = Number(parts[2]);
      if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(s11Re) || !Number.isFinite(s11Im)) {
        continue;
      }
      const s21Re = parts.length >= 5 && Number.isFinite(Number(parts[3])) ? Number(parts[3]) : 0;
      const s21Im = parts.length >= 5 && Number.isFinite(Number(parts[4])) ? Number(parts[4]) : 0;
      pts.push({
        freq: f,
        s11: { re: s11Re, im: s11Im },
        s21: { re: s21Re, im: s21Im },
      });
    }
    return pts;
  }

  private async readShellFreqAndData(
    startHz: number,
    stopHz: number,
    expectedPoints: number
  ): Promise<SweepPoint[]> {
    const freqLines = await this.execShellCommand('frequencies', 10000).catch(() => [] as string[]);
    const freqs = freqLines
      .map((l) => Number(l.trim().split(/\s+/)[0]))
      .filter((n) => Number.isFinite(n) && n > 0);

    const s11Lines = await this.execShellCommand('data 0', 10000);
    const s11Pairs = this.parseComplexLines(s11Lines);

    let s21Pairs: Array<{ re: number; im: number }> = [];
    try {
      const s21Lines = await this.execShellCommand('data 1', 10000);
      s21Pairs = this.parseComplexLines(s21Lines);
    } catch {
      // S21 optional on 1-port sweeps or older firmwares
    }

    const n = s11Pairs.length;
    if (n === 0) {
      throw new Error('Analyzer returned 0 S11 data points on `data 0`.');
    }

    const stepHz = n > 1 ? (stopHz - startHz) / (n - 1) : 0;
    const pts: SweepPoint[] = [];
    for (let i = 0; i < n; i++) {
      const freq = freqs.length === n ? freqs[i] : Math.round(startHz + i * stepHz);
      pts.push({
        freq,
        s11: s11Pairs[i],
        s21: i < s21Pairs.length ? s21Pairs[i] : { re: 0, im: 0 },
      });
    }
    if (n !== expectedPoints) {
      this.logDebug(`Segment returned ${n} points (requested ${expectedPoints})`);
    }
    return pts;
  }

  private parseComplexLines(lines: string[]): Array<{ re: number; im: number }> {
    const out: Array<{ re: number; im: number }> = [];
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 2) continue;
      const re = Number(parts[0]);
      const im = Number(parts[1]);
      if (Number.isFinite(re) && Number.isFinite(im)) {
        out.push({ re, im });
      }
    }
    return out;
  }

  /**
   * Sends a single ASCII command terminated by `\r` and reads lines until the `ch>` prompt.
   */
  private async execShellCommand(command: string, timeoutMs: number): Promise<string[]> {
    await this.writeBytes(textEncoder.encode(`${command}\r`));
    const rawText = await this.readUntilPrompt(timeoutMs);
    const rawLines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const cmdTrim = command.trim();
    const cleaned: string[] = [];
    let skippedEcho = false;

    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed === 'ch>' || trimmed.startsWith('ch> ')) continue;
      if (!skippedEcho && trimmed === cmdTrim) {
        skippedEcho = true;
        continue;
      }
      // Some firmwares prepend "ch> <command>" on the echoed line
      if (!skippedEcho && trimmed === `ch> ${cmdTrim}`) {
        skippedEcho = true;
        continue;
      }
      cleaned.push(trimmed);
    }
    return cleaned;
  }

  private async readUntilPrompt(timeoutMs: number): Promise<string> {
    const deadline = performance.now() + timeoutMs;
    let acc = '';

    while (true) {
      if (this.rxQueue.length > 0) {
        acc += textDecoder.decode(new Uint8Array(this.rxQueue.splice(0)));
        const promptMatch = acc.match(/(?:^|[\r\n])ch>\s*$/);
        if (promptMatch && promptMatch.index !== undefined) {
          return acc.slice(0, promptMatch.index);
        }
      }
      if (this.rxClosed) throw new Error('Serial stream closed');
      const left = deadline - performance.now();
      if (left <= 0) {
        throw new Error(`Shell command timeout waiting for ch> prompt (got ${acc.length} chars)`);
      }
      await this.waitForRx(left);
    }
  }

  private async drainRx(ms: number): Promise<void> {
    this.rxQueue = [];
    if (ms > 0) await sleep(ms);
    this.rxQueue = [];
  }

  private async readAvailable(windowMs: number): Promise<Uint8Array> {
    const buf: number[] = [];
    const deadline = performance.now() + windowMs;

    while (true) {
      if (this.rxQueue.length > 0) {
        buf.push(...this.rxQueue.splice(0));
      }
      const left = deadline - performance.now();
      if (left <= 0 || this.rxClosed) break;

      if (buf.length > 0) {
        const preview = textDecoder.decode(new Uint8Array(buf));
        if (preview.includes('ch>')) break;
        // Wait a short quiet window for any trailing bytes, then return
        const prevLen = buf.length;
        await this.waitForRx(Math.min(left, 80));
        if (this.rxQueue.length > 0) {
          buf.push(...this.rxQueue.splice(0));
        }
        if (buf.length === prevLen) break;
      } else {
        await this.waitForRx(Math.min(left, 120));
      }
    }
    return new Uint8Array(buf);
  }

  private async writeBytes(data: Uint8Array): Promise<void> {
    if (!this.writer) throw new Error('Serial port not writable');
    await this.writer.write(data);
  }

  private async readExact(count: number, timeoutMs: number): Promise<Uint8Array> {
    const deadline = performance.now() + timeoutMs;

    while (this.rxQueue.length < count) {
      if (this.rxClosed) throw new Error('Serial stream closed');
      const left = deadline - performance.now();
      if (left <= 0) {
        throw new Error(`Serial read timeout (got ${this.rxQueue.length}/${count} bytes)`);
      }
      await this.waitForRx(left);
    }

    return new Uint8Array(this.rxQueue.splice(0, count));
  }

  private async readReg8(addr: number): Promise<number> {
    await this.writeBytes(new Uint8Array([CMD_READ, addr]));
    const b = await this.readExact(1, 2000);
    return b[0];
  }

  private async readReg16(addr: number): Promise<number> {
    await this.writeBytes(new Uint8Array([CMD_READ2, addr]));
    const b = await this.readExact(2, 2000);
    return b[0] | (b[1] << 8);
  }

  private async writeReg8(addr: number, val: number): Promise<void> {
    await this.writeBytes(new Uint8Array([CMD_WRITE, addr, val & 0xff]));
  }

  private async writeReg16(addr: number, val: number): Promise<void> {
    await this.writeBytes(new Uint8Array([CMD_WRITE2, addr, val & 0xff, (val >> 8) & 0xff]));
  }

  private async writeReg64(addr: number, val: bigint): Promise<void> {
    const buf = new Uint8Array(10);
    buf[0] = CMD_WRITE8;
    buf[1] = addr;
    const dv = new DataView(buf.buffer);
    dv.setBigUint64(2, val, true);
    await this.writeBytes(buf);
  }

  async sendNop(): Promise<void> {
    if (this.info?.protocol === 'nanovna-shell') {
      await this.writeBytes(textEncoder.encode('\r'));
      return;
    }
    await this.writeBytes(new Uint8Array([CMD_NOP]));
  }
}

/** Backwards-compatible alias for existing imports. */
export { VnaClient as LiteVnaClient };
