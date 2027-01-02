-- Subvariant metadata per individual measurement (length, connector, polarization)
-- Allows one primary antenna model to hold sweeps across multiple subvariants and plot them individually or overlaid.

ALTER TABLE measurements ADD COLUMN variant_polarization TEXT;
ALTER TABLE measurements ADD COLUMN variant_connector TEXT;
ALTER TABLE measurements ADD COLUMN variant_length_mm INTEGER;
