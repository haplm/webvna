-- WebVNA Community Antenna Database Schema (D1 / SQLite)

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  website TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS antennas (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  brand_id TEXT NOT NULL REFERENCES brands(id),
  brand_name TEXT NOT NULL,
  model TEXT NOT NULL,
  category TEXT NOT NULL,          -- fpv_video | fpv_control | ham | lora_iot | wifi_cell | aviation_sat | other
  target_bands TEXT NOT NULL,      -- JSON array of band labels / IDs
  antenna_type TEXT NOT NULL,      -- omni | patch | dipole | whip | yagi | helical | pcb | other
  polarization TEXT NOT NULL,      -- RHCP | LHCP | linear | other
  connector TEXT NOT NULL,         -- SMA | RP-SMA | uFL | MMCX | BNC | N-Type | PL-259 | other
  nominal_freq_mhz REAL,
  status TEXT NOT NULL DEFAULT 'approved', -- approved | pending | rejected | merged
  merged_into_id TEXT REFERENCES antennas(id),
  sample_count INTEGER NOT NULL DEFAULT 0,
  grade_a_count INTEGER NOT NULL DEFAULT 0,
  median_min_swr REAL,
  median_min_swr_hz REAL,
  median_bw15_mhz REAL,
  median_bw20_mhz REAL,
  median_curve_json TEXT,          -- Precomputed median + P25/P75 SWR/RL/S11 curve JSON
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_antennas_status_cat ON antennas(status, category);
CREATE INDEX IF NOT EXISTS idx_antennas_brand ON antennas(brand_id);
CREATE INDEX IF NOT EXISTS idx_antennas_samples ON antennas(status, sample_count DESC);

CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  antenna_id TEXT NOT NULL REFERENCES antennas(id),
  status TEXT NOT NULL DEFAULT 'approved', -- approved | pending | rejected
  vna_model TEXT NOT NULL,
  vna_firmware TEXT,
  cal_quality TEXT NOT NULL,       -- sol_connector | sol_vna | uncalibrated
  mount_env TEXT NOT NULL,         -- free_space | mounted | handheld
  adapter_type TEXT NOT NULL,      -- direct | pigtail | adapter
  quality_grade TEXT NOT NULL,     -- A | B | C
  quality_notes TEXT NOT NULL DEFAULT '[]',
  contributor TEXT,                -- optional public callsign / nickname
  notes TEXT,                      -- optional short bench note
  start_hz REAL NOT NULL,
  stop_hz REAL NOT NULL,
  point_count INTEGER NOT NULL,
  min_swr REAL NOT NULL,
  min_swr_hz REAL NOT NULL,
  best_rl_db REAL NOT NULL,
  bw15_mhz REAL NOT NULL,
  bw20_mhz REAL NOT NULL,
  sweep_sha256 TEXT NOT NULL UNIQUE,
  submitter_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_measurements_antenna_status ON measurements(antenna_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_measurements_status ON measurements(status, created_at DESC);

CREATE TABLE IF NOT EXISTS measurement_sweeps (
  measurement_id TEXT PRIMARY KEY REFERENCES measurements(id) ON DELETE CASCADE,
  points_json TEXT NOT NULL        -- Compact [[freqHz, s11Re, s11Im], ...]
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
