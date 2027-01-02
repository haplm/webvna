-- Add canonical RF specs, 4-axis taxonomy columns, and community spec/taxonomy moderation queue

ALTER TABLE antennas ADD COLUMN domain TEXT;
ALTER TABLE antennas ADD COLUMN application TEXT;
ALTER TABLE antennas ADD COLUMN band_profiles_json TEXT;
ALTER TABLE antennas ADD COLUMN form_factor TEXT;
ALTER TABLE antennas ADD COLUMN spec_json TEXT;

CREATE TABLE IF NOT EXISTS spec_proposals (
  id TEXT PRIMARY KEY,
  antenna_id TEXT NOT NULL REFERENCES antennas(id) ON DELETE CASCADE,
  spec_json TEXT NOT NULL,
  taxonomy_note TEXT,
  contributor TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  submitter_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_spec_proposals_status ON spec_proposals(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_antennas_domain ON antennas(status, domain, application);

-- Backfill 4-axis taxonomy for existing seeded antennas
UPDATE antennas SET domain = 'rc', application = 'fpv_video', band_profiles_json = '["fpv_58"]'
  WHERE category = 'fpv_video' AND domain IS NULL;
UPDATE antennas SET domain = 'rc', application = 'rc_control', band_profiles_json = '["rc_24_elrs"]'
  WHERE category = 'fpv_control' AND domain IS NULL;
UPDATE antennas SET domain = 'ham', application = 'ham_ht', band_profiles_json = '["ham_2m","ham_70cm"]'
  WHERE category = 'ham' AND domain IS NULL;
UPDATE antennas SET domain = 'free', application = 'free_ht', band_profiles_json = '["cb_27"]'
  WHERE category = 'cb_pmr' AND domain IS NULL;
UPDATE antennas SET domain = 'iot', application = 'iot_node', band_profiles_json = '["lora_868"]'
  WHERE category = 'lora_iot' AND domain IS NULL;
UPDATE antennas SET domain = 'wifi', application = 'wifi_client', band_profiles_json = '["wifi_24"]'
  WHERE category = 'wifi_cell' AND domain IS NULL;
UPDATE antennas SET domain = 'rf', application = 'rf_rx', band_profiles_json = '["adsb_1090"]'
  WHERE category = 'aviation_sat' AND domain IS NULL;

-- Refine form_factor from existing antenna_type
UPDATE antennas SET form_factor = 'omni_cp'
  WHERE domain = 'rc' AND application = 'fpv_video' AND antenna_type = 'omni' AND form_factor IS NULL;
UPDATE antennas SET form_factor = 'patch'
  WHERE antenna_type = 'patch' AND form_factor IS NULL;
UPDATE antennas SET form_factor = 'dipole_t'
  WHERE domain = 'rc' AND antenna_type = 'dipole' AND form_factor IS NULL;
UPDATE antennas SET form_factor = 'whip_ht'
  WHERE domain IN ('ham','free') AND antenna_type = 'whip' AND form_factor IS NULL;
UPDATE antennas SET form_factor = 'yagi'
  WHERE antenna_type = 'yagi' AND form_factor IS NULL;
UPDATE antennas SET form_factor = 'collinear_base'
  WHERE domain IN ('ham','iot') AND antenna_type = 'omni' AND form_factor IS NULL;

-- Seed verified manufacturer / lab RF specs for iconic models already in the catalog
UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":1.9,"unit":"dBic","atFreqMhz":5800,"basis":"horizon_avg","curve":null},"bandwidth":{"minMhz":5600,"maxMhz":6000,"specMaxSwr":1.5},"circularity":{"axialRatioDb":0.5,"axialRatioRaw":"Near 1.0 (X-pol -15 to -30 dB)","xpolRejectionDb":22},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":99,"basis":"datasheet_claim"},"provenance":{"sourceTier":"manufacturer_detailed","sources":["https://www.truerc.ca"],"notes":"Ultra-compact omni; claimed 99% eff. excludes coax/connector loss."}}'
  WHERE id IN ('a_truerc_singularity_58_rhcp_sma', 'a_truerc_singularity_58_lhcp_sma') AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"directional","gain":{"value":10.0,"unit":"dBic","atFreqMhz":5800,"basis":"boresight","curve":null},"bandwidth":{"minMhz":5100,"maxMhz":6700,"specMaxSwr":1.5},"circularity":{"axialRatioDb":1.0,"axialRatioRaw":"X-pol > -15 dB","xpolRejectionDb":15},"pattern":{"beamwidthH_deg":120,"beamwidthV_deg":120,"frontToBackDb":null},"efficiency":{"pct":null,"basis":"unknown"},"provenance":{"sourceTier":"manufacturer_detailed","sources":["https://www.truerc.ca"],"notes":"Wide 120 deg flight beamwidth, 5.1-6.7 GHz wideband directional patch."}}'
  WHERE id = 'a_truerc_xair_mk2_lhcp_sma' AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":2.6,"unit":"dBi","atFreqMhz":5750,"basis":"peak","curve":null},"bandwidth":{"minMhz":5500,"maxMhz":6000,"specMaxSwr":1.5},"circularity":{"axialRatioDb":1.2,"axialRatioRaw":"Close to 1","xpolRejectionDb":null},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":98,"basis":"datasheet_claim"},"provenance":{"sourceTier":"retail_spec","sources":["https://www.foxeer.com"],"notes":"2.6 dBi & 98% eff. are optimistic retail figures; real omni is ~1.5-2.0 dBic."}}'
  WHERE id IN ('a_foxeer_lollipop4p_rhcp_sma', 'a_foxeer_lollipop4p_lhcp_sma') AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":1.6,"unit":"dBic","atFreqMhz":5800,"basis":"horizon_avg","curve":null},"bandwidth":{"minMhz":5500,"maxMhz":6000,"specMaxSwr":1.5},"circularity":{"axialRatioDb":0.09,"axialRatioRaw":"0.99 (VAS/IBCrazy ratio)","xpolRejectionDb":null},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":null,"basis":"unknown"},"provenance":{"sourceTier":"manufacturer_detailed","sources":["https://www.team-blacksheep.com"],"notes":"IBCrazy multi-phase microstrip; resists pattern distortion near carbon frames."}}'
  WHERE id = 'a_tbs_triumph_pro_rhcp_sma' AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":2.8,"unit":"dBi","atFreqMhz":5800,"basis":"peak","curve":null},"bandwidth":{"minMhz":5600,"maxMhz":5950,"specMaxSwr":1.4},"circularity":{"axialRatioDb":3.0,"axialRatioRaw":"<= 3 dB","xpolRejectionDb":25},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":85,"basis":"datasheet_claim"},"provenance":{"sourceTier":"retail_spec","sources":["https://geprc.com"],"notes":"GEPRC Momoda 2 5.8G."}}'
  WHERE id IN ('a_geprc_momoda2_lhcp_sma', 'a_geprc_momoda2_lhcp_ufl') AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":2.2,"unit":"dBic","atFreqMhz":5800,"basis":"horizon_avg","curve":null},"bandwidth":{"minMhz":5300,"maxMhz":6200,"specMaxSwr":1.5},"circularity":{"axialRatioDb":0.0,"axialRatioRaw":"1.0 (near-perfect)","xpolRejectionDb":null},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":98,"basis":"datasheet_claim"},"provenance":{"sourceTier":"manufacturer_detailed","sources":["https://www.lumenier.com"],"notes":"Co-engineered with TrueRC; clean omni pattern and wide bandwidth."}}'
  WHERE id = 'a_lumenier_axii2_rhcp_sma' AND spec_json IS NULL;

UPDATE antennas SET spec_json = '{"schemaVersion":1,"radiationType":"omni","gain":{"value":2.15,"unit":"dBi","atFreqMhz":435,"basis":"horizon_avg","curve":null},"bandwidth":{"minMhz":144,"maxMhz":450,"specMaxSwr":1.5},"circularity":{"axialRatioDb":null,"axialRatioRaw":null,"xpolRejectionDb":null},"pattern":{"beamwidthH_deg":null,"beamwidthV_deg":null,"frontToBackDb":null},"efficiency":{"pct":null,"basis":"unknown"},"provenance":{"sourceTier":"manufacturer_detailed","sources":["https://www.diamondantenna.net"],"notes":"1/4 wave on 2m (~0 dBi), 1/2 wave on 70cm (~2.15 dBi). Requires HT/hand counterpoise."}}'
  WHERE id IN ('a_diamond_srh77ca', 'a_diamond_srj77ca', 'a_diamond_rh77ca', 'a_diamond_srh771') AND spec_json IS NULL;
