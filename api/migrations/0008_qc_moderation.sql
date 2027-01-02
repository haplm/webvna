-- QC Moderation, Spec Compliance Checks & Manufacturing Defect Tracking
-- Adds:
--   antennas.defect_count: count of curator-confirmed out-of-spec / factory-defective units
--   antennas.defect_curve_json: precomputed compact curves for confirmed defect units (for Defects toggle)
--   measurements.spec_check_status: auto-evaluated 'in_spec' | 'marginal' | 'out_of_spec' | 'unknown'
--   measurements.spec_check_notes: JSON array of deviation reasons vs spec & healthy baseline
--   measurements.user_flagged_defect: 1 if submitter verified calibration & flagged unit as suspected defect
--   measurements.moderation_note: optional curator note on defect / rejection

ALTER TABLE antennas ADD COLUMN defect_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE antennas ADD COLUMN defect_curve_json TEXT;

ALTER TABLE measurements ADD COLUMN spec_check_status TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE measurements ADD COLUMN spec_check_notes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE measurements ADD COLUMN user_flagged_defect INTEGER NOT NULL DEFAULT 0;
ALTER TABLE measurements ADD COLUMN moderation_note TEXT;
