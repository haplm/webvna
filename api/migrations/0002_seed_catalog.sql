-- Seed canonical RF brands & iconic antennas (sample_count = 0; only real community VNA sweeps populate curves)

INSERT OR IGNORE INTO brands (id, slug, name, website, created_at) VALUES
  ('b_truerc', 'truerc', 'TrueRC', 'https://www.truerc.ca', 1735460000000),
  ('b_foxeer', 'foxeer', 'Foxeer', 'https://www.foxeer.com', 1735460000000),
  ('b_dji', 'dji', 'DJI', 'https://www.dji.com', 1735460000000),
  ('b_walksnail', 'walksnail', 'Walksnail / Caddx', 'https://caddxfpv.com', 1735460000000),
  ('b_geprc', 'geprc', 'GEPRC', 'https://geprc.com', 1735460000000),
  ('b_rushfpv', 'rushfpv', 'RushFPV', 'https://www.rushfpv.com', 1735460000000),
  ('b_lumenier', 'lumenier', 'Lumenier', 'https://www.lumenier.com', 1735460000000),
  ('b_flyfishrc', 'flyfishrc', 'FlyFishRC', 'https://www.flyfish-rc.com', 1735460000000),
  ('b_iflight', 'iflight', 'iFlight', 'https://iflight-rc.com', 1735460000000),
  ('b_tbs', 'tbs', 'TBS (Team BlackSheep)', 'https://www.team-blacksheep.com', 1735460000000),
  ('b_radiomaster', 'radiomaster', 'RadioMaster', 'https://www.radiomasterrc.com', 1735460000000),
  ('b_happymodel', 'happymodel', 'HappyModel', 'https://www.happymodel.cn', 1735460000000),
  ('b_maple', 'maple-wireless', 'Maple Wireless', NULL, 1735460000000),
  ('b_vas', 'vas', 'VAS (Video Aerial Systems)', 'https://www.videoaerialsystems.com', 1735460000000),
  ('b_diamond', 'diamond', 'Diamond Antenna', 'https://www.diamondantenna.net', 1735460000000),
  ('b_nagoya', 'nagoya', 'Nagoya', NULL, 1735460000000),
  ('b_signalstuff', 'signal-stuff', 'Signal Stuff', 'https://signalstuff.com', 1735460000000),
  ('b_muziworks', 'muzi-works', 'Muzi Works', 'https://muzi.works', 1735460000000),
  ('b_rak', 'rakwireless', 'RAKwireless', 'https://www.rakwireless.com', 1735460000000),
  ('b_alfa', 'alfa-network', 'Alfa Network', 'https://www.alfa.com.tw', 1735460000000),
  ('b_diy', 'diy', 'DIY / Homemade', NULL, 1735460000000);

INSERT OR IGNORE INTO antennas (
  id, slug, brand_id, brand_name, model, category, target_bands,
  antenna_type, polarization, connector, nominal_freq_mhz, status, created_at, updated_at
) VALUES
  -- FPV Video (DJI O4 / O3 / 5.8 GHz)
  ('a_geprc_momoda2_lhcp_sma', 'geprc-momoda-2-58g-lhcp-sma', 'b_geprc', 'GEPRC', 'Momoda 2 5.8G', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_geprc_momoda2_lhcp_ufl', 'geprc-momoda-2-58g-lhcp-ufl', 'b_geprc', 'GEPRC', 'Momoda 2 5.8G (uFL)', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_dji_o4_pro_stock', 'dji-o4-air-unit-pro-stock-lhcp-ufl', 'b_dji', 'DJI', 'O4 Air Unit Pro Stock', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5500, 'approved', 1735460000000, 1735460000000),
  ('a_dji_o3_stock', 'dji-o3-air-unit-stock-lhcp-ufl', 'b_dji', 'DJI', 'O3 Air Unit Stock Dual-Band', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_truerc_singularity_58_rhcp_sma', 'truerc-singularity-58-rhcp-sma', 'b_truerc', 'TrueRC', 'Singularity 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_truerc_singularity_58_lhcp_sma', 'truerc-singularity-58-lhcp-sma', 'b_truerc', 'TrueRC', 'Singularity 5.8', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_truerc_ocp_58_rhcp_sma', 'truerc-ocp-58-rhcp-sma', 'b_truerc', 'TrueRC', 'OCP 5.8', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_truerc_matchstick_58_lhcp_ufl', 'truerc-matchstick-58-lhcp-ufl', 'b_truerc', 'TrueRC', 'Matchstick 5.8', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_truerc_xair_mk2_lhcp_sma', 'truerc-x-air-58-mkii-lhcp-sma', 'b_truerc', 'TrueRC', 'X-AIR 5.8 MK II', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_foxeer_lollipop4p_rhcp_sma', 'foxeer-lollipop-4-plus-rhcp-sma', 'b_foxeer', 'Foxeer', 'Lollipop 4+', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5750, 'approved', 1735460000000, 1735460000000),
  ('a_foxeer_lollipop4p_lhcp_sma', 'foxeer-lollipop-4-plus-lhcp-sma', 'b_foxeer', 'Foxeer', 'Lollipop 4+', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5750, 'approved', 1735460000000, 1735460000000),
  ('a_foxeer_echo2_rhcp_sma', 'foxeer-echo-2-patch-rhcp-sma', 'b_foxeer', 'Foxeer', 'Echo 2 Patch 9dBi', 'fpv_video', '["FPV 5.8G Raceband"]', 'patch', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_rushfpv_cherry2_rhcp_sma', 'rushfpv-cherry-2-rhcp-sma', 'b_rushfpv', 'RushFPV', 'Cherry 2', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_rushfpv_cherry2_lhcp_sma', 'rushfpv-cherry-2-lhcp-sma', 'b_rushfpv', 'RushFPV', 'Cherry 2', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_lumenier_axii2_rhcp_sma', 'lumenier-axii-2-rhcp-sma', 'b_lumenier', 'Lumenier', 'AXII 2', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_flyfishrc_osprey_lhcp_sma', 'flyfishrc-osprey-58g-lhcp-sma', 'b_flyfishrc', 'FlyFishRC', 'Osprey 5.8G', 'fpv_video', '["DJI O4 5.1 GHz","DJI O4 5.8 GHz"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_iflight_albatross_v2_lhcp_sma', 'iflight-albatross-v2-lhcp-sma', 'b_iflight', 'iFlight', 'Albatross V2 5.8G', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'omni', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_walksnail_avatar_stock_lhcp_ufl', 'walksnail-avatar-v2-stock-lhcp-ufl', 'b_walksnail', 'Walksnail / Caddx', 'Avatar V2 Stock', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'LHCP', 'uFL', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_tbs_triumph_pro_rhcp_sma', 'tbs-triumph-pro-rhcp-sma', 'b_tbs', 'TBS (Team BlackSheep)', 'Triumph Pro', 'fpv_video', '["FPV 5.8G Raceband"]', 'omni', 'RHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),
  ('a_maple_moxon_58', 'maple-wireless-11dbi-patch-58g-lhcp-sma', 'b_maple', 'Maple Wireless', '5.8G 11dBi Patch', 'fpv_video', '["DJI O4 5.8 GHz","FPV 5.8G Raceband"]', 'patch', 'LHCP', 'SMA', 5800, 'approved', 1735460000000, 1735460000000),

  -- FPV Control (ELRS / Crossfire)
  ('a_tbs_immortal_t_v2_868', 'tbs-immortal-t-v2-868-915-ufl', 'b_tbs', 'TBS (Team BlackSheep)', 'Immortal T V2 (868/915)', 'fpv_control', '["ELRS / Crossfire 868 MHz (EU)","ELRS / Crossfire 915 MHz (US)"]', 'dipole', 'linear', 'uFL', 868, 'approved', 1735460000000, 1735460000000),
  ('a_radiomaster_elrs_t_24g', 'radiomaster-elrs-24g-t-antenna-ufl', 'b_radiomaster', 'RadioMaster', 'ELRS 2.4GHz T-Antenna', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'dipole', 'linear', 'uFL', 2440, 'approved', 1735460000000, 1735460000000),
  ('a_radiomaster_moxon_24g', 'radiomaster-moxon-24g-sma', 'b_radiomaster', 'RadioMaster', 'Moxon 2.4GHz', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'patch', 'linear', 'SMA', 2440, 'approved', 1735460000000, 1735460000000),
  ('a_happymodel_elrs_t_24g', 'happymodel-elrs-24g-t-antenna-ufl', 'b_happymodel', 'HappyModel', 'ELRS 2.4GHz T-Antenna', 'fpv_control', '["ExpressLRS 2.4 GHz"]', 'dipole', 'linear', 'uFL', 2440, 'approved', 1735460000000, 1735460000000),

  -- Amateur Radio (HAM)
  ('a_diamond_srh771', 'diamond-srh771-2m-70cm-sma', 'b_diamond', 'Diamond Antenna', 'SRH771 (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735460000000, 1735460000000),
  ('a_diamond_x50', 'diamond-x50-2m-70cm-n-type', 'b_diamond', 'Diamond Antenna', 'X50N Base (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'N-Type', 145, 'approved', 1735460000000, 1735460000000),
  ('a_nagoya_na771', 'nagoya-na-771-2m-70cm-sma', 'b_nagoya', 'Nagoya', 'NA-771 (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735460000000, 1735460000000),
  ('a_signalstuff_stick', 'signal-stuff-signal-stick-2m-70cm-sma', 'b_signalstuff', 'Signal Stuff', 'Signal Stick (2m/70cm)', 'ham', '["HAM 2m (VHF)","HAM 70cm (UHF)"]', 'whip', 'linear', 'SMA', 145, 'approved', 1735460000000, 1735460000000),

  -- LoRa / Meshtastic
  ('a_muzi_whip_868', 'muzi-works-whip-868mhz-sma', 'b_muziworks', 'Muzi Works', '17cm Whip 868 MHz', 'lora_iot', '["LoRa / Meshtastic EU868"]', 'whip', 'linear', 'SMA', 869.5, 'approved', 1735460000000, 1735460000000),
  ('a_muzi_whip_915', 'muzi-works-whip-915mhz-sma', 'b_muziworks', 'Muzi Works', '17cm Whip 915 MHz', 'lora_iot', '["LoRa / Meshtastic US915"]', 'whip', 'linear', 'SMA', 915, 'approved', 1735460000000, 1735460000000),
  ('a_rak_fiberglass_868', 'rakwireless-58dbi-fiberglass-868-n-type', 'b_rak', 'RAKwireless', '5.8dBi Fiberglass 868 MHz', 'lora_iot', '["LoRa / Meshtastic EU868"]', 'omni', 'linear', 'N-Type', 869.5, 'approved', 1735460000000, 1735460000000),
  ('a_rak_fiberglass_915', 'rakwireless-58dbi-fiberglass-915-n-type', 'b_rak', 'RAKwireless', '5.8dBi Fiberglass 915 MHz', 'lora_iot', '["LoRa / Meshtastic US915"]', 'omni', 'linear', 'N-Type', 915, 'approved', 1735460000000, 1735460000000),

  -- Wi-Fi & Aviation / DIY
  ('a_alfa_apam25', 'alfa-network-apa-m25-dualband-rp-sma', 'b_alfa', 'Alfa Network', 'APA-M25 2.4/5GHz Panel', 'wifi_cell', '["Wi-Fi 2.4 GHz","Wi-Fi 5 GHz"]', 'patch', 'linear', 'RP-SMA', 5200, 'approved', 1735460000000, 1735460000000),
  ('a_diy_quarter_wave', 'diy-quarter-wave-ground-plane-sma', 'b_diy', 'DIY / Homemade', 'Quarter-Wave Ground Plane', 'other', '["Custom / General"]', 'whip', 'linear', 'SMA', NULL, 'approved', 1735460000000, 1735460000000),
  ('a_diy_dipole', 'diy-half-wave-dipole-sma', 'b_diy', 'DIY / Homemade', 'Half-Wave Dipole', 'other', '["Custom / General"]', 'dipole', 'linear', 'SMA', NULL, 'approved', 1735460000000, 1735460000000);
