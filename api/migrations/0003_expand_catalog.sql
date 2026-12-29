-- Expand canonical RF brands and popular HAM HT, FPV, CB 27 MHz, LoRa, and ADS-B antennas
-- All seeded models start with sample_count = 0 (only real user-submitted VNA sweeps populate curves)

INSERT OR IGNORE INTO brands (id, slug, name, website, created_at) VALUES
  -- HAM Handheld & Portable Brands
  ('b_comet', 'comet', 'Comet Antenna', 'https://cometantenna.com', 1735465000000),
  ('b_abbree', 'abbree', 'Abbree', NULL, 1735465000000),
  ('b_smiley', 'smiley-antenna', 'Smiley Antenna', 'https://www.smileyantenna.com', 1735465000000),
  ('b_icom', 'icom', 'Icom', 'https://www.icomamerica.com', 1735465000000),
  ('b_yaesu', 'yaesu', 'Yaesu', 'https://www.yaesu.com', 1735465000000),
  ('b_kenwood', 'kenwood', 'Kenwood', 'https://www.kenwood.com', 1735465000000),
  ('b_baofeng', 'baofeng', 'Baofeng', NULL, 1735465000000),
  ('b_quansheng', 'quansheng', 'Quansheng', NULL, 1735465000000),
  ('b_retevis', 'retevis', 'Retevis', 'https://www.retevis.com', 1735465000000),
  ('b_tidradio', 'tidradio', 'Tidradio', 'https://tidradio.com', 1735465000000),
  ('b_dxe', 'dx-engineering', 'DX Engineering', 'https://www.dxengineering.com', 1735465000000),
  ('b_arrow', 'arrow-antenna', 'Arrow Antenna', 'https://www.arrowantennas.com', 1735465000000),
  ('b_edfong', 'ed-fong', 'Ed Fong', 'https://edsantennas.weebly.com', 1735465000000),
  ('b_mfj', 'mfj', 'MFJ Enterprises', NULL, 1735465000000),
  ('b_chameleon', 'chameleon-antenna', 'Chameleon Antenna', 'https://chameleonantenna.com', 1735465000000),

  -- Additional FPV Brands
  ('b_menacerc', 'menacerc', 'MenaceRC', 'https://menacerc.co.uk', 1735465000000),
  ('b_hglrc', 'hglrc', 'HGLRC', 'https://www.hglrc.com', 1735465000000),
  ('b_betafpv', 'betafpv', 'BetaFPV', 'https://betafpv.com', 1735465000000),
  ('b_axisflying', 'axisflying', 'Axisflying', 'https://www.axisflying.com', 1735465000000),
  ('b_speedybee', 'speedybee', 'SpeedyBee', 'https://www.speedybee.com', 1735465000000),

  -- CB 27 MHz Brands (EU & US)
  ('b_sirio', 'sirio', 'Sirio Antenne', 'https://www.sirioantenne.it', 1735465000000),
  ('b_president', 'president', 'President Electronics', 'https://president-electronics.com', 1735465000000),
  ('b_wilson', 'wilson', 'Wilson Antennas', 'https://www.wilsonantenna.com', 1735465000000),
  ('b_firestik', 'firestik', 'Firestik', 'https://www.firestik.com', 1735465000000),
  ('b_albrecht', 'albrecht', 'Albrecht', 'https://www.alan-electronics.de', 1735465000000),
  ('b_pni', 'pni', 'PNI', 'https://www.pni.ro', 1735465000000),
  ('b_solarcon', 'solarcon', 'Solarcon', NULL, 1735465000000),

  -- Additional LoRa / ADS-B Brands
  ('b_gizont', 'gizont', 'Gizont', NULL, 1735465000000),
  ('b_paradar', 'paradar', 'Paradar', 'https://www.paradar.co.uk', 1735465000000),
  ('b_flightaware', 'flightaware', 'FlightAware', 'https://www.flightaware.com', 1735465000000);

INSERT OR IGNORE INTO antennas (
  id, slug, brand_id, brand_name, model, category, target_bands,
  antenna_type, polarization, connector, nominal_freq_mhz, status, created_at, updated_at
) VALUES
  -- =========================================================================
  -- HAM HANDHELD (HT) & PORTABLE ANTENNAS
  -- =========================================================================

  -- Diamond Antenna (HT & Base)
  ('a_diamond_srh77ca', 'diamond-srh77ca-2m-70cm-sma-m', 'b_diamond', 'Diamond Antenna', 'SRH77CA (2m/70cm, SMA-M)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srj77ca', 'diamond-srj77ca-2m-70cm-sma-f', 'b_diamond', 'Diamond Antenna', 'SRJ77CA (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_rh77ca', 'diamond-rh77ca-2m-70cm-bnc', 'b_diamond', 'Diamond Antenna', 'RH77CA (2m/70cm, BNC)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh519', 'diamond-srh519-compact-2m-70cm-sma', 'b_diamond', 'Diamond Antenna', 'SRH519 Compact (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh536', 'diamond-srh536-superflex-2m-70cm-sma', 'b_diamond', 'Diamond Antenna', 'SRH536 Super-Flex (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh805s', 'diamond-srh805s-micro-stubby-sma', 'b_diamond', 'Diamond Antenna', 'SRH805S Micro Stubby (2m/70cm/23cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)","HAM 23cm"]', 'whip', 'linear', 'SMA', 435, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh701', 'diamond-srh701-2m-70cm-sma', 'b_diamond', 'Diamond Antenna', 'SRH701 (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh320a', 'diamond-srh320a-triband-2m-125m-70cm-sma', 'b_diamond', 'Diamond Antenna', 'SRH320A Tri-Band (2m/1.25m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 1.25m (US)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 222, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_srh999', 'diamond-srh999-quadband-sma', 'b_diamond', 'Diamond Antenna', 'SRH999 Quad-Band (6m/2m/70cm/23cm)', 'ham', '["HAM 6m","HAM 2m (VHF)","HAM 70cm (UHF)","HAM 23cm"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_rh770', 'diamond-rh770-telescopic-2m-70cm-bnc', 'b_diamond', 'Diamond Antenna', 'RH770 Telescopic (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_rh205', 'diamond-rh205-telescopic-2m-bnc', 'b_diamond', 'Diamond Antenna', 'RH205 Telescopic 5/8w (2m)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_x30n', 'diamond-x30n-base-2m-70cm-n-type', 'b_diamond', 'Diamond Antenna', 'X30N Base (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'omni', 'linear', 'N-Type', 145, 'approved', 1735465000000, 1735465000000),
  ('a_diamond_x200a', 'diamond-x200a-base-2m-70cm-pl259', 'b_diamond', 'Diamond Antenna', 'X200A Base (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'omni', 'linear', 'PL-259', 145, 'approved', 1735465000000, 1735465000000),

  -- Nagoya (HT & Mobile)
  ('a_nagoya_na771_smaf', 'nagoya-na-771-2m-70cm-sma-f', 'b_nagoya', 'Nagoya', 'NA-771 (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na771_bnc', 'nagoya-na-771-2m-70cm-bnc', 'b_nagoya', 'Nagoya', 'NA-771 (2m/70cm, BNC)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na701_smaf', 'nagoya-na-701-compact-2m-70cm-sma-f', 'b_nagoya', 'Nagoya', 'NA-701 Compact (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na701_smam', 'nagoya-na-701-compact-2m-70cm-sma-m', 'b_nagoya', 'Nagoya', 'NA-701 Compact (2m/70cm, SMA-M)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na24j', 'nagoya-na-24j-superflex-2m-70cm-sma-f', 'b_nagoya', 'Nagoya', 'NA-24J Super-Flex (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na320a', 'nagoya-na-320a-triband-sma-f', 'b_nagoya', 'Nagoya', 'NA-320A Tri-Band (2m/1.25m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 1.25m (US)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 222, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_na771g', 'nagoya-na-771g-gmrs-sma-f', 'b_nagoya', 'Nagoya', 'NA-771G (GMRS 462 MHz)', 'cb_pmr', '["GMRS / FRS (US)"]', 'whip', 'linear', 'SMA', 462.6, 'approved', 1735465000000, 1735465000000),
  ('a_nagoya_ut72', 'nagoya-ut-72-mobile-mag-2m-70cm-sma', 'b_nagoya', 'Nagoya', 'UT-72 Super Loading Mag-Mount (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),

  -- Comet Antenna (HT)
  ('a_comet_sma24', 'comet-sma-24-superflex-2m-70cm-sma-m', 'b_comet', 'Comet Antenna', 'SMA-24 Super-Flex (2m/70cm, SMA-M)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_comet_sma24j', 'comet-sma-24j-superflex-2m-70cm-sma-f', 'b_comet', 'Comet Antenna', 'SMA-24J Super-Flex (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_comet_sma501', 'comet-sma-501-mini-stubby-sma-m', 'b_comet', 'Comet Antenna', 'SMA-501 Mini Stubby (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 435, 'approved', 1735465000000, 1735465000000),
  ('a_comet_sma503', 'comet-sma-503-compact-2m-70cm-sma-m', 'b_comet', 'Comet Antenna', 'SMA-503 Compact (2m/70cm, SMA-M)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_comet_sma503j', 'comet-sma-503j-compact-2m-70cm-sma-f', 'b_comet', 'Comet Antenna', 'SMA-503J Compact (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_comet_ht224', 'comet-ht-224-triband-sma-m', 'b_comet', 'Comet Antenna', 'HT-224 Tri-Band (2m/1.25m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 1.25m (US)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 222, 'approved', 1735465000000, 1735465000000),

  -- Signal Stuff (additional connectors)
  ('a_signalstuff_stick_smaf', 'signal-stuff-signal-stick-2m-70cm-sma-f', 'b_signalstuff', 'Signal Stuff', 'Signal Stick (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_signalstuff_stick_bnc', 'signal-stuff-signal-stick-2m-70cm-bnc', 'b_signalstuff', 'Signal Stuff', 'Signal Stick (2m/70cm, BNC)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),

  -- Abbree Tactical & Whip
  ('a_abbree_ar771', 'abbree-ar-771-2m-70cm-sma-f', 'b_abbree', 'Abbree', 'AR-771 Whip (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_abbree_tactical_48', 'abbree-tactical-foldable-48cm-sma-f', 'b_abbree', 'Abbree', 'Tactical Foldable 48cm (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_abbree_tactical_72', 'abbree-tactical-foldable-72cm-sma-f', 'b_abbree', 'Abbree', 'Tactical Foldable 72cm (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_abbree_tactical_108', 'abbree-tactical-foldable-108cm-sma-f', 'b_abbree', 'Abbree', 'Tactical Foldable 108cm (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),

  -- Smiley Antenna
  ('a_smiley_270a', 'smiley-270a-telescopic-2m-70cm-sma', 'b_smiley', 'Smiley Antenna', '270A Telescopic Duck (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_smiley_slimduck_2m', 'smiley-slim-duck-146mhz-sma', 'b_smiley', 'Smiley Antenna', 'Slim Duck 146 MHz (2m)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'SMA', 146, 'approved', 1735465000000, 1735465000000),
  ('a_smiley_superstick2', 'smiley-super-stick-ii-2m-bnc', 'b_smiley', 'Smiley Antenna', 'Super Stick II Telescopic (2m)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'BNC', 146, 'approved', 1735465000000, 1735465000000),

  -- OEM Stock HT Antennas (Icom, Yaesu, Kenwood, Baofeng, Quansheng, Retevis, Tidradio)
  ('a_icom_fas270c', 'icom-fa-s270c-stock-2m-70cm-sma', 'b_icom', 'Icom', 'FA-S270C Stock (ID-51/ID-52/IC-T10)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_icom_fas270e', 'icom-fa-s270e-stock-2m-70cm-bnc', 'b_icom', 'Icom', 'FA-S270E Stock (2m/70cm, BNC)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_icom_fas62vs', 'icom-fa-s62vs-vhf-2m-sma', 'b_icom', 'Icom', 'FA-S62VS Stock (VHF 2m)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_yaesu_yha72', 'yaesu-yha-72-stock-ft5d-ft3d-sma', 'b_yaesu', 'Yaesu', 'YHA-72 Stock (FT-5D/FT-3D/FT-70D)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_yaesu_sra15', 'yaesu-sra-15-stock-ft65-ft4x-sma-f', 'b_yaesu', 'Yaesu', 'SRA-15 Stock (FT-65/FT-4X, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_yaesu_yha67', 'yaesu-yha-67-stock-vx6r-triband-sma', 'b_yaesu', 'Yaesu', 'YHA-67 Stock (VX-6R Tri-Band)', 'ham', '["HAM 6m","HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_kenwood_kra27m', 'kenwood-kra-27m-uhf-sma-f', 'b_kenwood', 'Kenwood', 'KRA-27M (UHF 440-490 MHz)', 'ham', '["HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 450, 'approved', 1735465000000, 1735465000000),
  ('a_kenwood_kra26m', 'kenwood-kra-26m-vhf-sma-f', 'b_kenwood', 'Kenwood', 'KRA-26M (VHF 146-174 MHz)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'SMA', 150, 'approved', 1735465000000, 1735465000000),
  ('a_kenwood_thd75_stock', 'kenwood-th-d74-d75-stock-triband-sma', 'b_kenwood', 'Kenwood', 'TH-D74 / TH-D75 Stock Tri-Band', 'ham', '["HAM 2m (VHF)","HAM 1.25m (US)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_baofeng_uv5r_stock', 'baofeng-uv-5r-stock-duck-sma-f', 'b_baofeng', 'Baofeng', 'UV-5R Stock Rubber Duck', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_quansheng_uvk5_stock', 'quansheng-uv-k5-stock-duck-sma-f', 'b_quansheng', 'Quansheng', 'UV-K5 / UV-K6 Stock Duck', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)","PMR446"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_retevis_rhd771', 'retevis-rhd-771-2m-70cm-sma-f', 'b_retevis', 'Retevis', 'RHD-771 (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_tidradio_td771', 'tidradio-td-771-2m-70cm-sma-f', 'b_tidradio', 'Tidradio', 'TD-771 (2m/70cm, SMA-F)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),

  -- DX Engineering, Arrow, Ed Fong, MFJ, Chameleon (Portable / SOTA / Sat / HF)
  ('a_dxe_ht_whip', 'dx-engineering-2m-70cm-ht-whip-sma', 'b_dxe', 'DX Engineering', '2m/70cm Dual-Band HT Whip', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_dxe_mbve5a', 'dx-engineering-mbve-5a-hf-vertical-pl259', 'b_dxe', 'DX Engineering', 'MBVE-5A Multi-Band HF Vertical', 'ham', '["HAM 40m","HAM 20m","HAM 15m","HAM 10m"]', 'whip', 'linear', 'PL-259', 14.1, 'approved', 1735465000000, 1735465000000),
  ('a_arrow_ii_sat', 'arrow-ii-146-437-10-sat-yagi-bnc', 'b_arrow', 'Arrow Antenna', 'Arrow II 146/437-10 Satellite Yagi', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'yagi', 'linear', 'BNC', 145.9, 'approved', 1735465000000, 1735465000000),
  ('a_edfong_dbj2', 'ed-fong-dbj-2-rollup-jpole-2m-70cm-bnc', 'b_edfong', 'Ed Fong', 'DBJ-2 Roll-Up J-Pole (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'dipole', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_edfong_dbj1', 'ed-fong-dbj-1-base-jpole-2m-70cm-pl259', 'b_edfong', 'Ed Fong', 'DBJ-1 Base J-Pole (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'omni', 'linear', 'PL-259', 145, 'approved', 1735465000000, 1735465000000),
  ('a_mfj_1714', 'mfj-1714-long-ranger-2m-telescopic-bnc', 'b_mfj', 'MFJ Enterprises', 'MFJ-1714 Long Ranger 1/2w (2m)', 'ham', '["HAM 2m (VHF)"]', 'whip', 'linear', 'BNC', 145, 'approved', 1735465000000, 1735465000000),
  ('a_mfj_1717s', 'mfj-1717s-2m-70cm-sma', 'b_mfj', 'MFJ Enterprises', 'MFJ-1717S Flexible Whip (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735465000000, 1735465000000),
  ('a_chameleon_mpas2', 'chameleon-mpas-20-portable-hf-pl259', 'b_chameleon', 'Chameleon Antenna', 'CHA MPAS 2.0 Portable HF', 'ham', '["HAM 40m","HAM 20m","HAM 15m","HAM 10m"]', 'whip', 'linear', 'PL-259', 14.1, 'approved', 1735465000000, 1735465000000),

  -- =========================================================================
  -- EXPANDED FPV VIDEO & CONTROL ANTENNAS
  -- =========================================================================
  ('a_dji_o4_lite_stock', 'dji-o4-air-unit-lite-stock-linear-ufl', 'b_dji', 'DJI', 'O4 Air Unit (Lite) Stock', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'dipole', 'linear', 'uFL', 5500, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_singularity_stubby_lhcp_ufl', 'truerc-singularity-58-stubby-lhcp-ufl', 'b_truerc', 'TrueRC', 'Singularity 5.8 Stubby (O3/O4)', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_singularity_stubby_rhcp_sma', 'truerc-singularity-58-stubby-rhcp-sma', 'b_truerc', 'TrueRC', 'Singularity 5.8 Stubby', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_core_58_rhcp_sma', 'truerc-core-58-rhcp-sma', 'b_truerc', 'TrueRC', 'Core 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_core_58_lhcp_sma', 'truerc-core-58-lhcp-sma', 'b_truerc', 'TrueRC', 'Core 5.8', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_x2air_mk2_lhcp_sma', 'truerc-x2-air-58-mkii-lhcp-sma', 'b_truerc', 'TrueRC', 'X2-AIR 5.8 MK II', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_x2air_mk2_rhcp_sma', 'truerc-x2-air-58-mkii-rhcp-sma', 'b_truerc', 'TrueRC', 'X2-AIR 5.8 MK II', 'fpv_video', '["FPV 5.8G Raceband"]', 'patch', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_matchstick_rhcp_sma', 'truerc-matchstick-58-rhcp-sma', 'b_truerc', 'TrueRC', 'Matchstick 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_mox_24g', 'truerc-mox-24ghz-elrs-sma', 'b_truerc', 'TrueRC', 'Mox 2.4 GHz (ELRS)', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'patch', 'linear', 'SMA', 2440, 'approved', 1735465000000, 1735465000000),
  ('a_truerc_mox_915', 'truerc-mox-915mhz-sma', 'b_truerc', 'TrueRC', 'Mox 915 MHz (Crossfire/ELRS)', 'fpv_control', '["ELRS / Crossfire 915 MHz (US)"]', 'patch', 'linear', 'SMA', 915, 'approved', 1735465000000, 1735465000000),
  ('a_foxeer_lollipop4_rhcp_sma', 'foxeer-lollipop-4-rhcp-sma', 'b_foxeer', 'Foxeer', 'Lollipop 4', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5750, 'approved', 1735465000000, 1735465000000),
  ('a_foxeer_lollipop4_lhcp_sma', 'foxeer-lollipop-4-lhcp-sma', 'b_foxeer', 'Foxeer', 'Lollipop 4', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5750, 'approved', 1735465000000, 1735465000000),
  ('a_foxeer_micro_lollipop_lhcp_ufl', 'foxeer-micro-lollipop-lhcp-ufl', 'b_foxeer', 'Foxeer', 'Micro Lollipop 5.8G', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5750, 'approved', 1735465000000, 1735465000000),
  ('a_foxeer_pagoda_pro_rhcp_sma', 'foxeer-pagoda-pro-rhcp-sma', 'b_foxeer', 'Foxeer', 'Pagoda Pro 5.8G', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_lumenier_axii2_lhcp_sma', 'lumenier-axii-2-lhcp-sma', 'b_lumenier', 'Lumenier', 'AXII 2', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_lumenier_axii_hd2_lhcp_rpsma', 'lumenier-axii-hd-2-patch-lhcp-rp-sma', 'b_lumenier', 'Lumenier', 'AXII HD 2 Patch (Goggles)', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'RP-SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_lumenier_double_axii2_rhcp_sma', 'lumenier-double-axii-2-long-range-rhcp-sma', 'b_lumenier', 'Lumenier', 'Double AXII 2 Long Range', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_lumenier_micro_axii2_lhcp_ufl', 'lumenier-micro-axii-2-lhcp-ufl', 'b_lumenier', 'Lumenier', 'Micro AXII 2', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_vas_ion_pro_rhcp_sma', 'vas-ion-pro-58-rhcp-sma', 'b_vas', 'VAS (Video Aerial Systems)', 'Ion Pro 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_vas_minion_pro_rhcp_sma', 'vas-minion-pro-58-rhcp-sma', 'b_vas', 'VAS (Video Aerial Systems)', 'Minion Pro 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_vas_crosshair_xtreme_rhcp_sma', 'vas-crosshair-xtreme-58-rhcp-sma', 'b_vas', 'VAS (Video Aerial Systems)', 'Crosshair Xtreme 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'patch', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_vas_crosshair_xtreme_lhcp_sma', 'vas-crosshair-xtreme-58-lhcp-sma', 'b_vas', 'VAS (Video Aerial Systems)', 'Crosshair Xtreme 5.8', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_menace_raptor_rhcp_sma', 'menacerc-raptor-58-rhcp-sma', 'b_menacerc', 'MenaceRC', 'Raptor 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_menace_invader_rhcp_sma', 'menacerc-invader-patch-58-rhcp-sma', 'b_menacerc', 'MenaceRC', 'Invader Patch 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'patch', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_menace_pico_patch_lhcp_sma', 'menacerc-pico-patch-58-lhcp-sma', 'b_menacerc', 'MenaceRC', 'Pico Patch 5.8', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_flyfishrc_osprey_dual_lhcp_ufl', 'flyfishrc-osprey-dual-band-o3-o4-lhcp-ufl', 'b_flyfishrc', 'FlyFishRC', 'Osprey Dual-Band (O3/O4)', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5500, 'approved', 1735465000000, 1735465000000),
  ('a_flyfishrc_osprey_rhcp_sma', 'flyfishrc-osprey-58g-rhcp-sma', 'b_flyfishrc', 'FlyFishRC', 'Osprey 5.8G', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_geprc_momoda2_rhcp_sma', 'geprc-momoda-2-58g-rhcp-sma', 'b_geprc', 'GEPRC', 'Momoda 2 5.8G', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_geprc_peano_lhcp_ufl', 'geprc-peano-58g-lhcp-ufl', 'b_geprc', 'GEPRC', 'Peano 5.8G', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_iflight_crystal_hd_lhcp_rpsma', 'iflight-crystal-hd-patch-lhcp-rp-sma', 'b_iflight', 'iFlight', 'Crystal HD Patch 5.8G', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'RP-SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_iflight_albatross_v2_rhcp_sma', 'iflight-albatross-v2-rhcp-sma', 'b_iflight', 'iFlight', 'Albatross V2 5.8G', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_iflight_albatross_lhcp_ufl', 'iflight-albatross-58g-lhcp-ufl', 'b_iflight', 'iFlight', 'Albatross 5.8G (uFL)', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_rushfpv_cherry2_lhcp_ufl', 'rushfpv-cherry-2-lhcp-ufl', 'b_rushfpv', 'RushFPV', 'Cherry 2 (uFL)', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_rushfpv_cherry_13g', 'rushfpv-cherry-13g-rhcp-sma', 'b_rushfpv', 'RushFPV', 'Cherry 1.2G / 1.3G', 'fpv_video', '["FPV 1.3 GHz Video"]', 'omni', 'RHCP', 'SMA', 1280, 'approved', 1735465000000, 1735465000000),
  ('a_hglrc_hammer_lhcp_sma', 'hglrc-hammer-58g-lhcp-sma', 'b_hglrc', 'HGLRC', 'Hammer 5.8G', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_hglrc_hammer_mini_rhcp_ufl', 'hglrc-hammer-mini-58g-rhcp-ufl', 'b_hglrc', 'HGLRC', 'Hammer Mini 5.8G', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'uFL', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_axisflying_o4_lhcp_ufl', 'axisflying-o3-o4-dualband-lhcp-ufl', 'b_axisflying', 'Axisflying', 'O3/O4 Dual-Band 5.8G', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5500, 'approved', 1735465000000, 1735465000000),
  ('a_speedybee_58g_lhcp_sma', 'speedybee-58g-v2-lhcp-sma', 'b_speedybee', 'SpeedyBee', '5.8GHz V2 FPV Antenna', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735465000000, 1735465000000),
  ('a_betafpv_elrs_moxon_24g', 'betafpv-elrs-24ghz-moxon-sma', 'b_betafpv', 'BetaFPV', 'ELRS 2.4GHz Moxon', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'patch', 'linear', 'SMA', 2440, 'approved', 1735465000000, 1735465000000),
  ('a_betafpv_elrs_dipole_24g', 'betafpv-elrs-24ghz-dipole-ufl', 'b_betafpv', 'BetaFPV', 'ELRS 2.4GHz Dipole', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'dipole', 'linear', 'uFL', 2440, 'approved', 1735465000000, 1735465000000),
  ('a_tbs_diamond_868', 'tbs-diamond-868-915mhz-sma', 'b_tbs', 'TBS (Team BlackSheep)', 'Diamond Antenna (868/915 MHz)', 'fpv_control', '["ELRS / Crossfire 868 MHz (EU)","ELRS / Crossfire 915 MHz (US)"]', 'dipole', 'linear', 'SMA', 868, 'approved', 1735465000000, 1735465000000),

  -- =========================================================================
  -- CB 27 MHz ANTENNAS (MOBILE, HANDHELD & BASE — EU & US)
  -- =========================================================================
  -- Sirio Antenne
  ('a_sirio_ml145', 'sirio-ml-145-mag-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'ML-145 Mag (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_turbo_2000', 'sirio-turbo-2000-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Turbo 2000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_turbo_3000', 'sirio-turbo-3000-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Turbo 3000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_turbo_5000', 'sirio-turbo-5000-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Turbo 5000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_performer_5000', 'sirio-performer-5000-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Performer 5000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_omega_27', 'sirio-omega-27-mag-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Omega 27 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_t3_27', 'sirio-t3-27-compact-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'T3-27 Compact (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_gain_master', 'sirio-gain-master-58-base-27mhz-pl259', 'b_sirio', 'Sirio Antenne', 'Gain-Master 5/8 Base (27 MHz)', 'cb_pmr', '["CB 27 MHz","HAM 10m"]', 'omni', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_sirio_boomerang_27a', 'sirio-new-boomerang-27a-balcony-pl259', 'b_sirio', 'Sirio Antenne', 'New Boomerang 27A Balcony (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'dipole', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),

  -- President Electronics
  ('a_president_ml145', 'president-ml-145-export-27mhz-pl259', 'b_president', 'President Electronics', 'ML-145 Export (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_president_missouri', 'president-missouri-27mhz-pl259', 'b_president', 'President Electronics', 'Missouri Mag (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_president_maryland', 'president-maryland-27mhz-pl259', 'b_president', 'President Electronics', 'Maryland (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_president_virginia', 'president-virginia-mag-27mhz-pl259', 'b_president', 'President Electronics', 'Virginia Low-Profile Mag (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_president_florida', 'president-new-florida-mag-27mhz-pl259', 'b_president', 'President Electronics', 'New Florida Mag (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_president_randy_stock', 'president-randy-ii-iii-handheld-27mhz-other', 'b_president', 'President Electronics', 'Randy II/III Handheld Stock (TNC)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'other', 27.2, 'approved', 1735465000000, 1735465000000),

  -- Wilson, Firestik, Albrecht, PNI, Solarcon
  ('a_wilson_1000', 'wilson-1000-mobile-27mhz-pl259', 'b_wilson', 'Wilson Antennas', 'Wilson 1000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_wilson_5000', 'wilson-5000-mobile-27mhz-pl259', 'b_wilson', 'Wilson Antennas', 'Wilson 5000 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_wilson_little_wil', 'wilson-little-wil-mag-27mhz-pl259', 'b_wilson', 'Wilson Antennas', 'Little Wil Mag-Mount (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_firestik_fs4', 'firestik-ii-fs-4-4ft-27mhz-pl259', 'b_firestik', 'Firestik', 'Firestik II FS-4 (4ft, 27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_firestik_fs3', 'firestik-ii-fs-3-3ft-27mhz-pl259', 'b_firestik', 'Firestik', 'Firestik II FS-3 (3ft, 27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_albrecht_hyflex_cl27', 'albrecht-hyflex-cl-27-handheld-bnc', 'b_albrecht', 'Albrecht', 'HyFlex CL 27 Handheld (54cm, BNC)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'BNC', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_pni_ml160', 'pni-ml160-mobile-27mhz-pl259', 'b_pni', 'PNI', 'ML160 (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_pni_extra48', 'pni-extra-48-mag-27mhz-pl259', 'b_pni', 'PNI', 'Extra 48 Magnetic (27 MHz)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_pni_flex130', 'pni-flex-130-handheld-27mhz-bnc', 'b_pni', 'PNI', 'Flex 130 Handheld Telescopic (BNC)', 'cb_pmr', '["CB 27 MHz"]', 'whip', 'linear', 'BNC', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_solarcon_a99', 'solarcon-antron-a-99-base-27mhz-pl259', 'b_solarcon', 'Solarcon', 'Antron A-99 Base (27 MHz)', 'cb_pmr', '["CB 27 MHz","HAM 10m"]', 'omni', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),
  ('a_solarcon_imax2000', 'solarcon-imax-2000-base-27mhz-pl259', 'b_solarcon', 'Solarcon', 'IMAX 2000 Base (27 MHz)', 'cb_pmr', '["CB 27 MHz","HAM 10m"]', 'omni', 'linear', 'PL-259', 27.2, 'approved', 1735465000000, 1735465000000),

  -- =========================================================================
  -- POPULAR LORA / MESHTASTIC & ADS-B ANTENNAS
  -- =========================================================================
  ('a_gizont_whip_868', 'gizont-17cm-whip-868mhz-sma', 'b_gizont', 'Gizont', '17cm Whip 868 MHz (Meshtastic)', 'lora_iot', '["LoRa / Meshtastic EU868"]', 'whip', 'linear', 'SMA', 869.5, 'approved', 1735465000000, 1735465000000),
  ('a_gizont_whip_915', 'gizont-17cm-whip-915mhz-sma', 'b_gizont', 'Gizont', '17cm Whip 915 MHz (Meshtastic)', 'lora_iot', '["LoRa / Meshtastic US915"]', 'whip', 'linear', 'SMA', 915, 'approved', 1735465000000, 1735465000000),
  ('a_paradar_868_fiberglass', 'paradar-868mhz-45dbi-fiberglass-n-type', 'b_paradar', 'Paradar', '868 MHz 4.5dBi Fiberglass', 'lora_iot', '["LoRa / Meshtastic EU868"]', 'omni', 'linear', 'N-Type', 869.5, 'approved', 1735465000000, 1735465000000),
  ('a_flightaware_1090', 'flightaware-1090mhz-adsb-55dbi-n-type', 'b_flightaware', 'FlightAware', '1090 MHz ADS-B 5.5dBi Collinear', 'aviation_sat', '["ADS-B 1090 MHz"]', 'omni', 'linear', 'N-Type', 1090, 'approved', 1735465000000, 1735465000000);
