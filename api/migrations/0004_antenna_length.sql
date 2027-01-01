-- Add isolated physical length (mm) to canonical antenna variants & support TNC connector

ALTER TABLE antennas ADD COLUMN length_mm INTEGER;

-- Backfill known physical lengths from seeded model names
UPDATE antennas SET length_mm = 170  WHERE id IN ('a_muzi_whip_868', 'a_muzi_whip_915', 'a_gizont_whip_868', 'a_gizont_whip_915');
UPDATE antennas SET length_mm = 480  WHERE id = 'a_abbree_tactical_48';
UPDATE antennas SET length_mm = 720  WHERE id = 'a_abbree_tactical_72';
UPDATE antennas SET length_mm = 1080 WHERE id = 'a_abbree_tactical_108';
UPDATE antennas SET length_mm = 540  WHERE id = 'a_albrecht_hyflex_cl27';
UPDATE antennas SET length_mm = 1220 WHERE id = 'a_firestik_fs4';
UPDATE antennas SET length_mm = 915  WHERE id = 'a_firestik_fs3';
UPDATE antennas SET connector = 'TNC' WHERE id = 'a_president_randy_stock';
