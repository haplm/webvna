/**
 * Native LiteVNA-64 / NanoVNA-V2 Binary USB Protocol over Web Serial API.
 * Compatible with LiteVNA-64 DipStick PC-link firmware and stock LiteVNA-64 / NanoVNA-V2.
 */
import type { SweepPoint } from '../rf/math';

const CMD_NOP = 0x00;
const CMD_INDICATE = 0x0d;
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

export interface DeviceInfo {
  name: string;
  variant: number;
  protoVersion: number;
  hwRev: number;
  fwMajor: number;
  fwMinor: number;
  vbatMv: number;
  maxFreqHz: number;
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

export class LiteVnaClient {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private rxQueue: number[] = [];
  private abortFlag = false;
  public info: DeviceInfo | null = null;

  get connected(): boolean {
    return this.port !== null && this.writer !== null;
  }

  abort(): void {
    this.abortFlag = true;
  }

  async connect(filterLiteVnaOnly = false): Promise<DeviceInfo> {
    if (!isWebSerialSupported()) {
      throw new Error('Web Serial API is not supported in this browser. Use Chrome, Edge, Brave, or Arc.');
    }
    const options: SerialPortRequestOptions = filterLiteVnaOnly
      ? { filters: [{ usbVendorId: 0x04b4, usbProductId: 0x0008 }] }
      : { filters: [{ usbVendorId: 0x04b4, usbProductId: 0x0008 }, { usbVendorId: 0x0483, usbProductId: 0x5740 }] };

    const port = await navigator.serial.requestPort(options);
    await port.open({ baudRate: 115200, bufferSize: 16384 });
    await port.setSignals({ dataTerminalReady: true, requestToSend: true });

    this.port = port;
    this.rxQueue = [];
    this.writer = port.writable!.getWriter();
    this.reader = port.readable!.getReader();

    try {
      // Flush any stale state with 8 NOPs + INDICATE
      await this.writeBytes(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, CMD_INDICATE]));
      const ind = await this.readExact(1, 2000);
      if (ind[0] !== 0x32) {
        throw new Error(`Unexpected INDICATE response: 0x${ind[0].toString(16)} (expected '2')`);
      }

      const variant = await this.readReg8(REG_DEVICE_VARIANT);
      const protoVersion = await this.readReg8(REG_PROTO_VERSION);
      const hwRev = await this.readReg8(REG_HW_REVISION);
      const fwMajor = await this.readReg8(REG_FW_MAJOR);
      const fwMinor = await this.readReg8(REG_FW_MINOR);
      const vbatMv = await this.readReg16(REG_VBAT_MV);

      const isLite = variant === 2 && (hwRev >= 2 || fwMajor >= 2);
      this.info = {
        name: isLite ? 'LiteVNA-64' : 'NanoVNA-V2',
        variant,
        protoVersion,
        hwRev,
        fwMajor,
        fwMinor,
        vbatMv,
        maxFreqHz: isLite ? 6_300_000_000 : 4_400_000_000,
      };
      return this.info;
    } catch (err) {
      await this.disconnect();
      throw err;
    }
  }

  async refreshVbat(): Promise<number> {
    if (!this.connected) return 0;
    const mv = await this.readReg16(REG_VBAT_MV);
    if (this.info) this.info = { ...this.info, vbatMv: mv };
    return mv;
  }

  async disconnect(): Promise<void> {
    this.abortFlag = true;
    try {
      if (this.writer) {
        // Tell LiteVNA / DipStick to exit PC mode cleanly
        await this.writeBytes(new Uint8Array([CMD_WRITE, REG_RAW_MODE, 0x02]));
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
    if (!this.connected) throw new Error('VNA not connected');
    this.abortFlag = false;

    const points = Math.max(2, Math.min(1001, Math.round(cfg.points)));
    const startHz = Math.max(50_000, Math.round(cfg.startHz));
    const stopHz = Math.max(startHz + 1, Math.round(cfg.stopHz));
    const stepHz = Math.round((stopHz - startHz) / (points - 1));

    // Configure sweep registers
    await this.writeReg64(REG_SWEEP_START, BigInt(startHz));
    await this.writeReg64(REG_SWEEP_STEP, BigInt(stepHz));
    await this.writeReg16(REG_SWEEP_POINTS, points);
    await this.writeReg16(REG_VALS_PER_FREQ, 1);
    await this.writeReg8(REG_AVERAGE, Math.max(1, Math.min(10, Math.round(cfg.average))));
    await this.writeReg8(REG_TX_POWER, Math.max(0, Math.min(3, Math.round(cfg.txPower))));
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

  private async writeBytes(data: Uint8Array): Promise<void> {
    if (!this.writer) throw new Error('Serial port not writable');
    await this.writer.write(data);
  }

  private async readExact(count: number, timeoutMs: number): Promise<Uint8Array> {
    if (!this.reader) throw new Error('Serial port not readable');
    const deadline = performance.now() + timeoutMs;

    while (this.rxQueue.length < count) {
      const left = deadline - performance.now();
      if (left <= 0) {
        throw new Error(`Serial read timeout (got ${this.rxQueue.length}/${count} bytes)`);
      }
      const res = await Promise.race([
        this.reader.read(),
        new Promise<never>((_, rej) =>
          setTimeout(() => rej(new Error(`Serial read timeout (${count} B)`)), left)
        ),
      ]);
      if (res.done) throw new Error('Serial stream closed');
      if (res.value) {
        for (let i = 0; i < res.value.length; i++) this.rxQueue.push(res.value[i]);
      }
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
    await this.writeBytes(new Uint8Array([CMD_NOP]));
  }
}
