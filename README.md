<div align="center">
  <img src="public/icon.svg" alt="WebVNA Logo" width="72" height="72" />
  <h1>WebVNA</h1>
  <p><strong>Modern browser-based Vector Network Analyzer for LiteVNA-64 &amp; NanoVNA-V2</strong></p>
  <p>
    Zero install · 100% client-side Web Serial API · Offline PWA · Free &amp; Open Source
  </p>

  <p>
    <a href="https://app.webvna.app"><img src="https://img.shields.io/badge/Launch_App-app.webvna.app-0284c7?style=for-the-badge" alt="Launch WebVNA" /></a>
    <a href="https://webvna.app/docs/overview"><img src="https://img.shields.io/badge/User_Manual-webvna.app-0f172a?style=for-the-badge" alt="User Manual" /></a>
    <a href="https://github.com/haplm/webvna/issues/new/choose"><img src="https://img.shields.io/badge/Report_Bug_/_Request_Feature-Issues-16a34a?style=for-the-badge" alt="Report Issue" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

<p align="center">
  <img src="site/public/images/analyzer.jpg" alt="WebVNA Analyzer showing live Smith Chart, Return Loss, VSWR, and DJI O4 Band Match" width="100%" />
</p>

## What is WebVNA?

**WebVNA** connects directly to your **LiteVNA-64** (50 kHz – 6.3 GHz) or **NanoVNA-V2 / S-A-A-2** (50 kHz – 4.4 GHz) over USB using the browser's **Web Serial API** — no Python environments, no vendor drivers, and no desktop installers required.

It combines a full multi-chart VNA workbench with practical, task-oriented workflows inspired by [NanoVNA-DipStick](https://github.com/HamRadioDude/NanoVNA-DipStick), answering real-world RF questions directly:

- **Analyzer** — Live Smith Chart, S11 VSWR, Return Loss, and S21 LogMag with drag-to-zoom resweep, chart maximize, non-destructive complex Gaussian trace smoothing, Electrical Delay (port extension in `ps`/`mm`), optional browser 1-port SOL calibration, frozen reference traces, Touchstone (`.s1p`/`.s2p`) import/export, and 1-click composite PNG reports.
- **Tune (Hands-Free Acoustic Antenna Check)** — Pick any target band, get actionable *shorten / lengthen* trim advice with a $\lambda/4$ millimeter estimate, and enable real-time **Web Audio pitch & Geiger pulse feedback** so you can trim or bend antennas without staring at the screen.
- **Cable & TDR** — Hann-windowed Radix-2 IFFT Time-Domain Reflectometry down to ~1.8 cm resolution with Open (`+`) / Short (`−`) fault polarity detection, one-way coax attenuation (`dB` and `dB/m`), and a guided 2-step **Coax Test** solving unknown impedance $Z_0 = \sqrt{Z_\text{open}\cdot Z_\text{short}}$ (50 Ω vs 75 Ω) and Velocity Factor.
- **Filter & Choke** — 1-click THRU normalization, automatic LPF / HPF / BPF / Notch topology detection (`−3 dB` cutoffs, bandwidth, Q factor, insertion loss, stopband rejection), plus common-mode **Choke / Balun Check** (`GOOD / OKAY / WEAK` ratings + series $|Z|$).
- **Compare (Multi-Antenna Library & Community Benchmarks)** — Save individual antenna units (`#1`, `#2`, `#3`…) locally in IndexedDB, overlay smoothed VSWR / Return Loss / Smith curves, inspect ranked per-channel parameters, compare batches via per-channel SWR heatmaps, **or overlay median curves from the open [Community Antenna Database](https://webvna.app/antennas)** to benchmark your unit against real-world sweeps!
- **Community Antenna Database (`webvna.app/antennas`)** — Opt-in, CC0 open-data VNA benchmark repository backed by Cloudflare D1 + Turnstile: automatic RF sanity checks (rejects 50 Ω loads / open ports), A/B/C quality grading, precomputed Median + P25–P75 unit spread curves, and 1-click `.s1p` downloads.
- **Unified 62-Set EU / US RF Catalog** — Built-in band & channel presets for **DJI O4 / O3** (5.1 & 5.8 GHz), **FPV Raceband / FatShark / Boscam / ExpressLRS**, **Amateur Radio** (HF 160m–10m, VHF, UHF, SHF with EU IARU R1 & US FCC edges), **PMR446 / CB / FRS / GMRS**, **LoRa / Meshtastic**, **Wi-Fi 2.4 / 5 / 6E GHz**, and **ADS-B / Aviation**.

<table>
  <tr>
    <td width="50%">
      <img src="site/public/images/tune.jpg" alt="WebVNA Acoustic Live Tune" />
      <p align="center"><sub><strong>Tune Mode</strong> — Band grading, trim advice &amp; Web Audio pitch feedback</sub></p>
    </td>
    <td width="50%">
      <img src="site/public/images/compare.jpg" alt="WebVNA Multi-Antenna Compare" />
      <p align="center"><sub><strong>Compare Mode</strong> — Multi-unit overlays, channel metrics &amp; SWR heatmaps</sub></p>
    </td>
  </tr>
</table>

---

## Supported Hardware & Browsers

| Category | Support |
| --- | --- |
| **VNAs** | **LiteVNA-64** (50 kHz – 6.3 GHz, stock firmware or [DipStick PC-Link](https://github.com/HamRadioDude/NanoVNA-DipStick/pull/458)), **NanoVNA-V2 / S-A-A-2** (50 kHz – 4.4 GHz) — any device speaking the V2 binary USB protocol |
| **Live USB Browsers** | **Chrome**, **Edge**, **Brave**, **Arc** on macOS, Windows 11, and Linux (Web Serial API) |
| **Offline / Viewer Mode** | Any modern desktop or mobile browser (import `.s1p` / `.s2p` Touchstone files or explore the built-in demo sweep) |
| **Offline PWA** | Installable via Chrome/Edge **Install App** — works completely offline at the flying field or portable QTH |

> **New to VNAs?** Read the plain-English [RF & VNA Concepts Guide](https://webvna.app/docs/rf-basics) in the [WebVNA User Manual](https://webvna.app/docs/overview).

---

## Privacy & Security Architecture

- **100% client-side RF processing:** All VNA communication, sweep math, IFFT TDR, calibration, and charting run locally in your browser with zero backend servers, zero accounts, and zero cookies.
- **Local storage only:** Saved antenna sweeps live in your browser's `IndexedDB`; preferences and optional browser calibrations live in `localStorage`. Your RF measurements never leave your computer.
- **Explicit USB permission:** Web Serial requires a direct user click and explicit OS port selection.
- **Cookieless traffic stats:** `webvna.app` and `app.webvna.app` use privacy-first, cookieless Cloudflare Web Analytics solely for aggregate visit counts (no cookies, no personal data, no RF data, and completely ignored offline).

---

## Reporting Bugs & Requesting Features

Found a bug, a USB quirk with a specific VNA firmware, or missing an RF band in your region?

- 🐛 [**Report a Bug**](https://github.com/haplm/webvna/issues/new?template=bug_report.yml) — Please include your VNA model, firmware version, browser/OS, and (if helpful) a screenshot or `.s1p` file.
- 💡 [**Request a Feature or RF Band**](https://github.com/haplm/webvna/issues/new?template=feature_request.yml) — For new band sets, include exact start/stop frequencies, channel centers, and region (EU / US / Global).
- 📖 [**User Manual & Troubleshooting FAQ**](https://webvna.app/docs/faq) — Check common USB cable, Linux `dialout`, and calibration tips first.

---

## Local Development

The repository contains two Vite + React 19 + TypeScript apps:

```text
.
├── src/          # WebVNA PWA (https://app.webvna.app)
├── public/       # PWA manifest, Service Worker, security _headers
├── site/         # Landing page, manual & public Antenna DB built with Meta Astryx (https://webvna.app)
├── api/          # Community Antenna Database Worker (D1 + Turnstile + CF Access admin on api.webvna.app)
└── .github/      # Issue templates
```

### Run the WebVNA App locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome/Edge/Brave (Web Serial is enabled on `localhost` and HTTPS).

### Run the Landing Page & User Manual locally

```bash
cd site
npm install
npm run dev
```

### Production Builds

```bash
# Main PWA (outputs to ./dist)
npm run build

# Docs & Landing Site (outputs to ./site/dist)
cd site && npm run build
```

Both apps deploy as pure static assets (e.g. Cloudflare Workers Static Assets, Cloudflare Pages, Netlify, GitHub Pages, or any static HTTPS host).

---

## Credits & Related Projects

- [LiteVNA-64](https://www.zeenko.tech/litevna) & NanoVNA-V2 binary protocol
- [NanoVNA-DipStick](https://github.com/HamRadioDude/NanoVNA-DipStick) — inspiration for the task-oriented Tune, Cable TDR/Z₀, and Filter/Choke modes (and [PR #458](https://github.com/HamRadioDude/NanoVNA-DipStick/pull/458) adding native V2 PC-Link to LiteVNA-64)
- [NanoVNA-Saver](https://github.com/NanoVNA-Saver/nanovna-saver) — classic desktop VNA companion

## License

Released under the [MIT License](LICENSE).
