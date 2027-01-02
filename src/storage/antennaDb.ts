import { s11ToSwr, type SweepPoint } from '../rf/math';
import type { AntennaSpec } from '../rf/antennaSpec';
import type { AntennaTaxonomy } from '../rf/taxonomy';

export type ConnectorOption =
  | ''
  | 'SMA'
  | 'SMA-M'
  | 'SMA-F'
  | 'RP-SMA'
  | 'uFL'
  | 'MMCX'
  | 'BNC'
  | 'N-Type'
  | 'PL-259'
  | 'TNC'
  | 'Other';

export type PolarizationOption = '' | 'RHCP' | 'LHCP' | 'Linear' | 'Other';

export const CONNECTOR_OPTIONS: Exclude<ConnectorOption, ''>[] = [
  'SMA',
  'SMA-M',
  'SMA-F',
  'RP-SMA',
  'uFL',
  'MMCX',
  'BNC',
  'N-Type',
  'PL-259',
  'TNC',
  'Other',
];

export const POLARIZATION_OPTIONS: Exclude<PolarizationOption, ''>[] = [
  'RHCP',
  'LHCP',
  'Linear',
  'Other',
];

export const LENGTH_PRESETS_MM = [35, 60, 85, 110, 150, 170, 210, 390];

export interface CommunityLink {
  antennaId: string;
  antennaSlug?: string;
  measurementId: string;
  /** Capability token returned once on publish; allows updating/deleting without an account. */
  manageToken?: string;
  status: 'approved' | 'pending' | 'defect' | 'rejected';
  publishedAt: string;
}

export interface SavedAntenna {
  id: string;
  name: string;                      // Model / antenna name, e.g. "GEPRC Momoda 2"
  unitNumber: string;                // Piece identifier within this unique variant, e.g. "1", "2"
  connector?: ConnectorOption;       // Isolated connector type: SMA, RP-SMA, uFL, MMCX, BNC...
  polarization?: PolarizationOption; // Isolated polarization: RHCP, LHCP, Linear, Other
  lengthMm?: number | null;          // Isolated antenna length in mm (e.g. 40, 85, 150, 390)
  notes: string;                     // Optional bench notes
  color: string;
  createdAt: string;
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrFreq: number;
  points: SweepPoint[];
  variantMigrated?: boolean;
  /** Optional 4-axis antenna taxonomy (domain, application, band profiles, form factor). */
  taxonomy?: AntennaTaxonomy;
  /** Optional manufacturer / lab RF specification (gain, AR, beamwidth, bandwidth, polar pattern). */
  spec?: AntennaSpec;
  /** Optional link back to this measurement in the WebVNA Community Antenna Database. */
  community?: CommunityLink;
}

export const ANTENNA_COLORS = [
  '#38bdf8', // sky
  '#f59e0b', // amber
  '#22c55e', // emerald
  '#f472b6', // pink
  '#a78bfa', // violet
  '#fb7185', // rose
  '#14b8a6', // teal
  '#eab308', // yellow
];

export function formatLengthMm(lengthMm?: number | null): string {
  if (lengthMm == null || !Number.isFinite(lengthMm) || lengthMm <= 0) return '';
  if (lengthMm >= 1000 && lengthMm % 10 === 0) return `${(lengthMm / 10).toFixed(0)}cm`;
  return `${Math.round(lengthMm)}mm`;
}

export function formatAntennaVariant(
  a: Pick<SavedAntenna, 'connector' | 'polarization' | 'lengthMm'>
): string {
  const parts: string[] = [];
  if (a.polarization) parts.push(a.polarization);
  if (a.connector) parts.push(a.connector);
  const len = formatLengthMm(a.lengthMm);
  if (len) parts.push(len);
  return parts.join(' · ');
}

export function formatAntennaLabel(
  a: Pick<SavedAntenna, 'name' | 'unitNumber' | 'connector' | 'polarization' | 'lengthMm'>
): string {
  const variant = formatAntennaVariant(a);
  const base = variant ? `${a.name} (${variant})` : a.name;
  const unit = a.unitNumber.trim();
  if (!unit) return base;
  return unit.startsWith('#') ? `${base} ${unit}` : `${base} #${unit}`;
}

/**
 * Canonical uniqueness key combining model name + connector + polarization + length.
 * Each distinct combination is treated as a separate unique antenna variant.
 */
export function antennaVariantKey(
  a: Pick<SavedAntenna, 'name' | 'connector' | 'polarization' | 'lengthMm'>
): string {
  const name = a.name.trim().toLowerCase();
  const conn = (a.connector ?? '').trim().toLowerCase();
  const pol = (a.polarization ?? '').trim().toLowerCase();
  const len =
    a.lengthMm != null && Number.isFinite(a.lengthMm) && a.lengthMm > 0
      ? String(Math.round(a.lengthMm))
      : '';
  return `${name}|${conn}|${pol}|${len}`;
}

export function suggestNextUnitNumber(
  existing: SavedAntenna[],
  name: string,
  connector: ConnectorOption = '',
  polarization: PolarizationOption = '',
  lengthMm: number | null = null
): string {
  const clean = name.trim();
  if (!clean) return '1';
  const targetKey = antennaVariantKey({ name: clean, connector, polarization, lengthMm });
  const same = existing.filter((a) => antennaVariantKey(a) === targetKey);
  if (!same.length) return '1';
  let maxNum = 0;
  for (const a of same) {
    const n = parseInt(a.unitNumber.replace(/^#/, ''), 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return String(maxNum + 1);
}

/**
 * Extract connector, polarization, and physical length (in mm) from legacy notes & name.
 * Checks notes first (higher specificity), then falls back to name.
 */
export function parseVariantFromText(
  name: string,
  notes: string
): {
  connector: ConnectorOption;
  polarization: PolarizationOption;
  lengthMm: number | null;
} {
  const detectConnector = (text: string): ConnectorOption => {
    if (!text) return '';
    if (/\brp[\s_-]*sma\b/i.test(text)) return 'RP-SMA';
    if (/\b(?:u\.?fl|ipex\d*|ipx)\b/i.test(text)) return 'uFL';
    if (/\bmmcx\b/i.test(text)) return 'MMCX';
    if (/\bbnc\b/i.test(text)) return 'BNC';
    if (/\b(?:n[\s_-]*type|n[\s_-]*(?:male|female|conn))\b/i.test(text)) return 'N-Type';
    if (/\b(?:pl[\s_-]*259|so[\s_-]*239)\b/i.test(text)) return 'PL-259';
    if (/\btnc\b/i.test(text)) return 'TNC';
    if (/\bsma[\s_-]*(?:f|female)\b/i.test(text)) return 'SMA-F';
    if (/\bsma[\s_-]*(?:m|male)\b/i.test(text)) return 'SMA-M';
    if (/\bsma\b/i.test(text)) return 'SMA';
    return '';
  };

  const detectPolarization = (text: string): PolarizationOption => {
    if (!text) return '';
    if (/\blhcp\b/i.test(text)) return 'LHCP';
    if (/\brhcp\b/i.test(text)) return 'RHCP';
    if (/\b(?:linear|lin\b|vertical|dipole|whip)/i.test(text)) return 'Linear';
    return '';
  };

  const detectLengthMm = (text: string): number | null => {
    if (!text) return null;
    // Match explicit length units: mm, cm, m (avoiding MHz / mW / 2m ham band!), inch, ft
    const mmMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*mm\b/i);
    if (mmMatch) {
      const v = parseFloat(mmMatch[1].replace(',', '.'));
      if (v >= 5 && v <= 10000) return Math.round(v);
    }
    const cmMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*cm\b/i);
    if (cmMatch) {
      const v = parseFloat(cmMatch[1].replace(',', '.'));
      if (v >= 1 && v <= 1000) return Math.round(v * 10);
    }
    const inMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*(?:in\b|inch(?:es)?\b|")/i);
    if (inMatch) {
      const v = parseFloat(inMatch[1].replace(',', '.'));
      if (v >= 0.5 && v <= 300) return Math.round(v * 25.4);
    }
    const ftMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*(?:ft|feet)\b/i);
    if (ftMatch) {
      const v = parseFloat(ftMatch[1].replace(',', '.'));
      if (v >= 0.5 && v <= 50) return Math.round(v * 304.8);
    }
    return null;
  };

  const connector = detectConnector(notes) || detectConnector(name);
  const polarization = detectPolarization(notes) || detectPolarization(name);
  const lengthMm = detectLengthMm(notes) ?? detectLengthMm(name);

  return { connector, polarization, lengthMm };
}

export function summarizeSweep(points: SweepPoint[]): {
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrFreq: number;
} {
  if (!points.length) {
    return { startHz: 0, stopHz: 0, minSwr: 0, minSwrFreq: 0 };
  }
  let minSwr = Infinity;
  let minSwrFreq = points[0].freq;
  for (const p of points) {
    const s = s11ToSwr(p.s11);
    if (s < minSwr) {
      minSwr = s;
      minSwrFreq = p.freq;
    }
  }
  return {
    startHz: points[0].freq,
    stopHz: points[points.length - 1].freq,
    minSwr,
    minSwrFreq,
  };
}

// ---------------------------------------------------------------------------
// IndexedDB storage ("litevna_web_db", stores: "antennas" + "antennas_backup_v1")
// ---------------------------------------------------------------------------
const DB_NAME = 'litevna_web_db';
const DB_VERSION = 2;
const STORE = 'antennas';
const BACKUP_STORE = 'antennas_backup_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BACKUP_STORE)) {
        db.createObjectStore(BACKUP_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getAllFromStore(db: IDBDatabase, storeName: string): Promise<SavedAntenna[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as SavedAntenna[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Loads all saved antennas. On first run after upgrading to variant fields,
 * saves a 1:1 snapshot into `antennas_backup_v1` BEFORE non-destructively
 * extracting connector, polarization, and lengthMm from legacy notes/name.
 */
export async function listSavedAntennas(): Promise<SavedAntenna[]> {
  const db = await openDb();
  const items = await getAllFromStore(db, STORE);

  const needsMigration = items.some((a) => !a.variantMigrated);
  if (needsMigration && items.length > 0) {
    const existingBackup = await getAllFromStore(db, BACKUP_STORE);

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE, BACKUP_STORE], 'readwrite');
      const mainStore = tx.objectStore(STORE);
      const backupStore = tx.objectStore(BACKUP_STORE);

      // 1. Preserve unmodified pre-migration snapshot once (never overwrite existing backup)
      if (existingBackup.length === 0) {
        for (const orig of items) {
          backupStore.put(orig);
        }
      }

      // 2. Non-destructively port connector / polarization / lengthMm from notes & name
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        if (a.variantMigrated) continue;
        const parsed = parseVariantFromText(a.name || '', a.notes || '');
        const updated: SavedAntenna = {
          ...a,
          connector: a.connector || parsed.connector,
          polarization: a.polarization || parsed.polarization,
          lengthMm: a.lengthMm !== undefined ? a.lengthMm : parsed.lengthMm,
          variantMigrated: true,
        };
        items[i] = updated;
        mainStore.put(updated);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return items;
}

export async function listPreMigrationBackup(): Promise<SavedAntenna[]> {
  const db = await openDb();
  if (!db.objectStoreNames.contains(BACKUP_STORE)) return [];
  return getAllFromStore(db, BACKUP_STORE);
}

export async function putSavedAntenna(antenna: SavedAntenna): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ ...antenna, variantMigrated: true });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteSavedAntenna(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface LibraryBackupPayload {
  format: 'webvna-library-backup';
  version: 2;
  exportedAt: string;
  count: number;
  antennas: SavedAntenna[];
}

export function buildLibraryBackupJson(antennas: SavedAntenna[]): string {
  const payload: LibraryBackupPayload = {
    format: 'webvna-library-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    count: antennas.length,
    antennas,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importLibraryBackupJson(jsonText: string): Promise<{
  imported: number;
  skipped: number;
}> {
  const parsed = JSON.parse(jsonText) as Partial<LibraryBackupPayload> | SavedAntenna[];
  const rawList = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.antennas)
      ? parsed.antennas
      : null;
  if (!rawList) {
    throw new Error('Invalid backup file: expected WebVNA JSON backup with antennas array.');
  }

  let imported = 0;
  let skipped = 0;
  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);

    for (const raw of rawList) {
      if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !Array.isArray(raw.points)) {
        skipped++;
        continue;
      }
      const fallbackVariant = parseVariantFromText(raw.name, raw.notes || '');
      const item: SavedAntenna = {
        ...raw,
        connector: raw.connector ?? fallbackVariant.connector,
        polarization: raw.polarization ?? fallbackVariant.polarization,
        lengthMm: raw.lengthMm !== undefined ? raw.lengthMm : fallbackVariant.lengthMm,
        variantMigrated: true,
      };
      store.put(item);
      imported++;
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return { imported, skipped };
}
