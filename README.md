<div align="center">
  <img src="public/icon.svg" alt="WebVNA Logo" width="72" height="72" />
  <h1>WebVNA</h1>
  <p><strong>Modern browser-based Vector Network Analyzer &amp; Antenna Lab for LiteVNA &amp; NanoVNA families</strong></p>
  <p>
    Zero install · Local-first Web Serial API · Realized Gain &amp; Link Budget · AI &amp; MCP Ready · Offline PWA · Free &amp; Open Source
  </p>

  <p>
    <a href="https://app.webvna.app"><img src="https://img.shields.io/badge/Launch_App-app.webvna.app-0284c7?style=for-the-badge" alt="Launch WebVNA" /></a>
    <a href="https://webvna.app/antennas"><img src="https://img.shields.io/badge/Community_DB-webvna.app/antennas-7c3aed?style=for-the-badge" alt="Community Antenna Database" /></a>
    <a href="https://webvna.app/docs/overview"><img src="https://img.shields.io/badge/User_Manual-webvna.app-0f172a?style=for-the-badge" alt="User Manual" /></a>
    <a href="https://github.com/haplm/webvna/issues/new/choose"><img src="https://img.shields.io/badge/Report_Bug_/_Request_Feature-Issues-16a34a?style=for-the-badge" alt="Report Issue" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

<p align="center">
  <img src="site/public/images/analyzer.jpg" alt="WebVNA Analyzer showing live 5.8 GHz Smith Chart, Return Loss, VSWR, and Raceband / DJI O4 Band Match" width="100%" />
</p>

## What is WebVNA?

**WebVNA** connects directly to your **LiteVNA** or **NanoVNA** analyzer — LiteVNA-64 / 62, NanoVNA-V2 (S-A-A-2), NanoVNA-H / H4, NanoVNA-F / F V2 / F V3 and the SYSJOINT SV series ([full matrix](#supported-hardware--browsers)) — over USB using the browser's **Web Serial API** — no Python environments, no vendor drivers, and no desktop installers required.

Beyond standard VNA charting, WebVNA combines your unit's measured S11 mismatch loss with manufacturer/chamber RF specs to estimate **Realized Gain**, flag **Frequency-Shifted / Out-of-Spec** units, recommend **VTX vs. VRX** and **HAM HT** setups, compute **TX + RX Link Budgets**, and connect directly to **AI assistants** via a public **Remote MCP server**.

### Six Specialized Workspaces

1. **Analyzer** — Live Smith Chart, S11 VSWR, Return Loss, and S21 LogMag with drag-to-zoom resweep, chart maximize, non-destructive complex Gaussian trace smoothing, Electrical Delay (port extension in `ps`/`mm`), optional browser 1-port SOL calibration, frozen reference traces, Touchstone (`.s1p`/`.s2p`) import/export, and 1-click composite PNG reports.
2. **Library** — Dedicated 4-tab antenna pages for every saved unit (`#1`, `#2`, `#3`…) in local IndexedDB:
   - **Overview & Recommendations** — Qualitative Unit Health status (`In Spec` / `Marginal` / `Freq Shifted` / `Out of Spec`), KPI cards (Best SWR, Band Avg SWR, Realized Gain, Axial Ratio / Beamwidth), domain-aware VTX/VRX or HAM recommendations, and suitability-colored band channel grids.
   - **Measured Charts** — Toggleable `VSWR | Return Loss | Smith | S21`, row-aligned per-band channel labels, Gaussian smoothing, and an adaptive interactive **Band & Marker Legend** with per-band **Solo**.
   - **Specs & Radiation Pattern** — 2D Azimuth (H-plane) & Elevation (V-plane) polar diagrams, `Ctrl+V` / upload datasheet chamber images, 20 built-in FPV & HAM presets, Axial Ratio (`0.9x` VAS / `1.x` linear → `dB`) converter, and **Copy AI Prompt / Paste AI JSON**.
   - **Edit & Units** — 4-axis classification (**Domain → Application → Target Band Profiles → Form Factor**), **Contextual Connectors** (`SMA`/`RP-SMA`/`uFL`/`MMCX` for FPV vs. `SMA-M`/`SMA-F`/`BNC` for HAM HT), and sibling unit comparison (**Compare All N Units**).
3. **Compare (VTX/VRX & HAM Advisors + Link Budget)** — Overlay smoothed curves from your local library or the open Community Antenna Database, inspect synchronized **Channel Parameters** (including Realized Gain & Impedance), rank your drawer in the **VTX / VRX Advisor** & **HAM Multi-Band Advisor**, and pair any Drone TX + Goggles RX antenna in the **Link Budget Pairer** (per-channel TX+RX realized gain with automatic RHCP/LHCP `−20 dB` mismatch alerts).
4. **Tune (Hands-Free Acoustic Antenna Check)** — Pick any target band, get actionable *shorten / lengthen* trim advice with a $\lambda/4$ millimeter estimate, and enable real-time **Web Audio pitch & Geiger pulse feedback** so you can trim or bend antennas without staring at the screen.
5. **Cable & TDR** — Hann-windowed Radix-2 IFFT Time-Domain Reflectometry down to ~1.8 cm resolution with Open (`+`) / Short (`−`) fault polarity detection, one-way coax attenuation (`dB` and `dB/m`), and a guided 2-step **Coax Test** solving unknown impedance $Z_0 = \sqrt{Z_\text{open}\cdot Z_\text{short}}$ (50 Ω vs 75 Ω) and Velocity Factor.
6. **Filter & Choke** — 1-click THRU normalization, automatic LPF / HPF / BPF / Notch topology detection (`−3 dB` cutoffs, bandwidth, Q factor, insertion loss, stopband rejection), plus common-mode **Choke / Balun Check** (`GOOD / OKAY / WEAK` ratings + series $|Z|$).

### Global Antenna Type Bands & 62-Set EU / US RF Catalog

Configure which RF bands matter to you **once per antenna type** (`RF Catalog → Antenna Type Bands`) — e.g. Raceband + DJI O4 5.8 + FatShark for FPV Video, or 2m + 70cm + PMR446 for HAM Handhelds. Library (`Bands: Auto`) and Compare (`Switch chart bands`) follow your choices automatically, and 1-click **`Set VNA Sweep`** fits your hardware sweep span cleanly across all enabled bands.

<table>
  <tr>
    <td width="50%">
      <img src="site/public/images/crop-library-overview.jpg" alt="WebVNA Antenna Overview with Realized Gain, VTX/VRX roles, and per-channel band grading" />
      <p align="center"><sub><strong>Library · Antenna Overview</strong> — Unit Health, Realized Gain &amp; suitability-colored band grids</sub></p>
    </td>
    <td width="50%">
      <img src="site/public/images/crop-library-charts.jpg" alt="WebVNA Library Measured Charts with row-aligned channel labels and interactive Band and Marker Legend" />
      <p align="center"><sub><strong>Library · Measured Charts</strong> — Clean per-band marker rows &amp; interactive Band Legend with Solo</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="site/public/images/crop-library-specs.jpg" alt="WebVNA Specs and 2D Polar Radiation Patterns with AI Prompt and Axial Ratio converter" />
      <p align="center"><sub><strong>Specs &amp; 2D Polar Patterns</strong> — H/V lobes, AR converter &amp; AI Spec Prompt/JSON</sub></p>
    </td>
    <td width="50%">
      <img src="site/public/images/crop-compare-advisor.jpg" alt="WebVNA VTX and VRX Advisor ranking 17 FPV antennas by Unit Health, Realized Gain, and VTX Score" />
      <p align="center"><sub><strong>VTX / VRX Advisor</strong> — Realized Gain, PA safety gating &amp; Unit Health checks</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="site/public/images/crop-link-budget.jpg" alt="WebVNA Link Budget Pairer showing TX and RX per-channel realized gain and polarization matching" />
      <p align="center"><sub><strong>Link Budget Pairer</strong> — Per-channel TX + RX realized gain &amp; polarization protection</sub></p>
    </td>
    <td width="50%">
      <img src="site/public/images/crop-antenna-type-bands.jpg" alt="WebVNA Antenna Type Bands global configuration modal with 1-click Set VNA Sweep" />
      <p align="center"><sub><strong>Antenna Type Bands</strong> — Global per-type band preferences &amp; 1-click VNA sweep fitting</sub></p>
    </td>
  </tr>
</table>

---

## Curated Community Antenna Database (QC & Zero Accounts) & Remote MCP Server

- **Curated-First Community Antenna DB ([webvna.app/antennas](https://webvna.app/antennas)):** Opt-in CC0 benchmark repository backed by Cloudflare D1 + Turnstile. Every submission enters curator review with an inline SVG curve preview, automated RF sanity gate (rejects 50 Ω loads / open ports / SHA-256 duplicates), and A/B/C calibration grading.
- **Factory QC & Defect Rate Tracking:** Confirmed out-of-spec / factory-defective units are excluded from healthy community medians, tracked separately under statistically fair QC warnings (`small sample` → `QC Watch 15–30%` → `High Defect Rate >30%`), and inspectable via a **Healthy Only / Compare with Defects / Defects Only** chart switcher. Bad VNA setups are rejected privately in admin so they never skew defect rates.
- **Interactive DB Charts & Subvariant Overlays:** Group multiple stalk lengths (`60 / 100 / 150 mm`), connectors, and polarizations under one primary model, drag-to-zoom, hover for exact readouts, enlarge to fullscreen, and toggle applicable RF band & channel overlays (`Raceband`, `DJI O4`, `FatShark`, `Boscam A/B/E`, `HAM 2m/70cm`, etc.).
- **Pre-Submit Spec Warning & Zero-Account Ownership:** Before submitting in WebVNA, your sweep is checked against the manufacturer spec & community median; suspected factory defects can be flagged cleanly. A one-time secret `manageToken` saved locally in IndexedDB & JSON backup (only its SHA-256 hash is stored server-side) lets you sync moderation status, edit notes, or unpublish anytime without an account.
- **Contextual `✨ AI / MCP` Helpers Everywhere:** Hover any **AI / MCP** sparkle button inside the app (`Header`, `Library`, `Compare`, `Specs`, `Share DB`) or `webvna.app/antennas` to see how AI agents interact with that feature, and click to copy a dynamically pre-filled prompt + 1-click MCP JSON config. Also includes **Copy AI Summary** (~3 KB JSON digest of your local library) and `window.__webvna` (+ `navigator.modelContext` WebMCP) browser bridge.
- **Public Remote MCP Server (`https://api.webvna.app/mcp`):** Connect Claude Desktop, Claude Code, Cursor, Windsurf, or Antigravity directly to query real-world community VNA sweeps, realized gain, and QC defect warnings:

```json
{
  "mcpServers": {
    "webvna": {
      "url": "https://api.webvna.app/mcp"
    }
  }
}
```

Available MCP tools: `search_antennas`, `get_antenna_detail`, `compare_antennas`, `recommend_setup`, `get_spec_research_prompt` (all returning `qc` defect summaries where applicable), plus resource `webvna://taxonomy`. See the full [Community DB & QC Guide](https://webvna.app/docs/community-db) and [AI & MCP Guide](https://webvna.app/docs/ai-mcp).

---

## Supported Hardware & Browsers

WebVNA automatically detects both the **V2 Binary protocol** and the **ChibiOS ASCII Shell (`ch>`) protocol** over Web Serial, including automatic multi-segment sweep stitching up to 1001 points.

| Analyzer / Firmware | Protocol | Frequency Range | Sweep Points | Status |
| --- | --- | --- | --- | --- |
| **LiteVNA-64** (stock v1.4+ or [DipStick PC-Link](https://github.com/HamRadioDude/NanoVNA-DipStick/pull/458)) | V2 Binary | 50 kHz – 6.3 GHz | 1001, native | ✅ **Bench-tested** |
| **LiteVNA-62** | V2 Binary | 50 kHz – 6.3 GHz | 1001, native | 🧪 **Community Beta** |
| **NanoVNA-V2 / S-A-A-2 / SAA-2N / V2 Plus / V2 Plus4** | V2 Binary | 50 kHz – 4.4 GHz (3.0 GHz before the V2 Plus4) | 1001, native | 🧪 **Community Beta** |
| **NanoVNA-H** (DiSlord 1.2.x, DipStick Lite) | ASCII Shell (`ch>`) | 50 kHz – 1.5 GHz | 101 per segment | 🧪 **Community Beta** |
| **NanoVNA-H4** (DiSlord 1.2.x, DipStick) | ASCII Shell (`ch>`) | 50 kHz – 1.5 GHz | 401 per segment (201 on DipStick) | 🧪 **Community Beta** |
| **NanoVNA-F V2** (SYSJOINT 0.2–0.6.x) | ASCII Shell (`ch>`) | 50 kHz – 3.0 GHz | 301 per segment (firmware 0.5+) | 🧪 **Community Beta** |
| **NanoVNA-F V3** (SYSJOINT) | ASCII Shell (`ch>`) | 1 MHz – 6.3 GHz | 801 per segment | 🧪 **Community Beta** |
| **NanoVNA-D / original 2019 NanoVNA / NanoVNA-F** | ASCII Shell (`ch>`) | 50 kHz – 1.5 GHz | 101 per segment | 🧪 **Community Beta** |
| **SYSJOINT SV4401A / SV6301A, JNCRadio VNA 3G** | ASCII Shell (`ch>`) | Up to 6.3 GHz (SV6301A), 4.4 GHz (SV4401A), 3.0 GHz (VNA 3G) | 201 per segment | 🧪 **Community Beta** |

Segments shorter than 1001 points are stitched up to 1001. **Bench-tested** means verified on physical hardware on our desk; **Community Beta** means implemented against official firmware specs and NanoVNA-Saver wire protocols with automated mock tests, and waiting for an owner to confirm. The same matrix is on [webvna.app](https://webvna.app/#hardware) and in the [manual](https://webvna.app/docs/connect); its source is [`site/src/data/hardware.ts`](site/src/data/hardware.ts).

> **Own a Community Beta VNA?** Connect it on [app.webvna.app](https://app.webvna.app), try a sweep, and if anything behaves unexpectedly click **`⋯ → Copy VNA Debug Log`** and paste it into a [GitHub Issue](https://github.com/haplm/webvna/issues/new/choose) — real-world logs help us promote models to Bench-tested!

| Browser / Mode | Support |
| --- | --- |
| **Live USB Browsers** | **Chrome**, **Edge**, **Brave**, **Arc** on macOS, Windows 11, and Linux (Web Serial API) |
| **Offline / Viewer Mode** | Any modern desktop or mobile browser (import `.s1p` / `.s2p` Touchstone files, Library JSON backups, or explore the built-in demo sweep) |
| **Offline PWA** | Installable via Chrome/Edge **Install App** — works completely offline at the flying field or portable QTH |

> **New to VNAs?** Read the plain-English [RF & VNA Concepts Guide](https://webvna.app/docs/rf-basics) and [Realized Gain, Reciprocity & Axial Ratio Guide](https://webvna.app/docs/realized-gain) in the [WebVNA User Manual](https://webvna.app/docs/overview).

---

## Privacy & Security Architecture

- **Local-first RF processing:** All VNA communication, sweep math, IFFT TDR, calibration, Realized Gain calculations, and charting run 100% locally in your browser with zero accounts and zero cookies.
- **Local storage by default:** Saved antenna sweeps, specs, polar images, and Community DB manage links live in your browser's `IndexedDB` (exportable as a single portable JSON backup); Antenna Type Bands and optional browser calibrations live in `localStorage`. Nothing is uploaded unless you explicitly click **Share DB**.
- **Explicit USB permission:** Web Serial requires a direct user click and explicit OS port selection.
- **Cookieless traffic stats:** `webvna.app` uses privacy-first, cookieless Cloudflare Web Analytics solely for aggregate visit counts (no cookies, no personal data, no RF data, and completely ignored offline).

---

## Reporting Bugs & Requesting Features

Found a bug, a USB quirk with a specific VNA firmware, or missing an RF band in your region?

- 🐛 [**Report a Bug**](https://github.com/haplm/webvna/issues/new?template=bug_report.yml) — Please include your VNA model, firmware version, browser/OS, and (if helpful) a screenshot or `.s1p` file.
- 💡 [**Request a Feature or RF Band**](https://github.com/haplm/webvna/issues/new?template=feature_request.yml) — For new band sets, include exact start/stop frequencies, channel centers, and region (EU / US / Global).
- 📖 [**User Manual & Troubleshooting FAQ**](https://webvna.app/docs/faq) — Check common USB cable, Linux `dialout`, and calibration tips first.

---

## Local Development

The repository contains two Vite + React 19 + TypeScript apps plus the Cloudflare Worker API:

```text
.
├── src/          # WebVNA PWA (https://app.webvna.app)
├── public/       # PWA manifest, Service Worker, security _headers
├── site/         # Landing page, manual & public Antenna DB built with Meta Astryx (https://webvna.app)
├── api/          # Community Antenna DB + Remote MCP Worker (D1 + Turnstile + CF Access admin on api.webvna.app)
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

Both frontend apps deploy as pure static assets (Cloudflare Workers Static Assets, Cloudflare Pages, Netlify, GitHub Pages, or any static HTTPS host).

---

## Credits & Related Projects

- [LiteVNA-64](https://www.zeenko.tech/litevna) & NanoVNA-V2 binary protocol
- [NanoVNA-DipStick](https://github.com/HamRadioDude/NanoVNA-DipStick) — inspiration for the task-oriented Tune, Cable TDR/Z₀, and Filter/Choke modes (and [PR #458](https://github.com/HamRadioDude/NanoVNA-DipStick/pull/458) adding native V2 PC-Link to LiteVNA-64)
- [NanoVNA-Saver](https://github.com/NanoVNA-Saver/nanovna-saver) — classic desktop VNA companion

## License

Released under the [MIT License](LICENSE).
