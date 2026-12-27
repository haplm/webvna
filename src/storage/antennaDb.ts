import { s11ToSwr, type SweepPoint } from '../rf/math';

export interface SavedAntenna {
  id: string;
  name: string; // Model / antenna name, e.g. "DJI O4 Pro Stock"
  unitNumber: string; // Piece identifier, e.g. "1", "2", "3" -> displayed as "#1"
  notes: string; // Optional notes (e.g. "uFL LHCP, mounted on 5in")
  color: string;
  createdAt: string;
  startHz: number;
  stopHz: number;
  minSwr: number;
  minSwrFreq: number;
  points: SweepPoint[];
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

export function formatAntennaLabel(a: Pick<SavedAntenna, 'name' | 'unitNumber'>): string {
  const unit = a.unitNumber.trim();
  if (!unit) return a.name;
  return unit.startsWith('#') ? `${a.name} ${unit}` : `${a.name} #${unit}`;
}

export function suggestNextUnitNumber(existing: SavedAntenna[], name: string): string {
  const clean = name.trim().toLowerCase();
  if (!clean) return '1';
  const same = existing.filter((a) => a.name.trim().toLowerCase() === clean);
  if (!same.length) return '1';
  let maxNum = 0;
  for (const a of same) {
    const n = parseInt(a.unitNumber.replace(/^#/, ''), 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return String(maxNum + 1);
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
// IndexedDB storage ("litevna_web_db", store "antennas")
// ---------------------------------------------------------------------------
const DB_NAME = 'litevna_web_db';
const DB_VERSION = 1;
const STORE = 'antennas';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSavedAntennas(): Promise<SavedAntenna[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedAntenna[]) ?? [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function putSavedAntenna(antenna: SavedAntenna): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(antenna);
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
