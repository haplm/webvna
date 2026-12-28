# Contributing to WebVNA

Thanks for helping improve WebVNA! Bug reports, RF band additions, hardware compatibility notes, and pull requests are all welcome.

## Ways to Contribute

1. **Report a bug** using the [Bug Report template](https://github.com/haplm/webvna/issues/new?template=bug_report.yml). Screenshots and exported `.s1p`/`.s2p` Touchstone files make debugging much faster.
2. **Add or fix RF bands / channels** in `src/data/rfCatalog.ts` (EU / US band edges, FPV channel tables, HAM allocations, IoT frequencies).
3. **Improve documentation** in `site/src/data/manual.tsx`.
4. **Fix bugs or add features** to the PWA in `src/`.

## Local Setup

```bash
# Main WebVNA app
npm install
npm run typecheck
npm run dev

# Landing page & manual (Astryx)
cd site
npm install
npm run typecheck
npm run dev
```

## Guidelines

- Keep `app.webvna.app` (`src/` and `public/`) **100% client-side** with zero external network requests, zero third-party scripts, and zero analytics.
- Run `npm run build` (and `cd site && npm run build` if you edited docs) before opening a pull request.
