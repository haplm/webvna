/**
 * WebVNA site theme: the Neutral theme re-toned to match the app.
 *
 * Source of every colour, font and custom variant the marketing site and the
 * manual use. After editing, rebuild and look at both colour modes:
 *
 *   npx astryx theme build src/themes/webvna/webvnaTheme.ts
 *
 * The three pillar colours mirror the app's chart traces:
 *   app (sky)    — 01 Modern web app
 *   db (green)   — 02 Curated antenna database
 *   ai (violet)  — 03 AI-first
 * Amber ("caution") marks community-beta and experimental things.
 *
 * Fonts are self-hosted through @fontsource-variable, imported by
 * webvna.fonts.css beside this file; the site's CSP allows fonts from 'self'
 * only. Fallbacks are system fonts, so every named family has a loader.
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

const MONO = 'var(--font-family-code)';

const DISPLAY_1 = {
  fontSize: 'clamp(2.5rem, 5.4vw, 4.75rem)',
  lineHeight: '1.02',
  letterSpacing: '-0.025em',
  fontWeight: 'var(--font-weight-bold)',
};
const DISPLAY_2 = {
  fontSize: 'clamp(2rem, 3.7vw, 3.25rem)',
  lineHeight: '1.06',
  letterSpacing: '-0.02em',
  fontWeight: 'var(--font-weight-bold)',
};
const DISPLAY_3 = {
  fontSize: 'clamp(1.875rem, 3.1vw, 2.75rem)',
  lineHeight: '1.08',
  letterSpacing: '-0.02em',
  fontWeight: 'var(--font-weight-bold)',
};

export const webvnaTheme = defineTheme({
  name: 'webvna',
  extends: neutralTheme,

  typography: {
    scale: {base: 16, ratio: 1.2},
    body: {
      family: 'Inter Variable',
      fallbacks: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    },
    heading: {
      family: 'Space Grotesk Variable',
      fallbacks: 'system-ui, -apple-system, "Segoe UI", sans-serif',
      weight: 'semibold',
      weights: {1: 'bold', 2: 'semibold'},
    },
    code: {
      family: 'JetBrains Mono Variable',
      fallbacks: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    },
  },

  radius: {base: 4, multiplier: 1.25},

  tokens: {
    // Ground and surfaces: [light, dark]
    '--color-background-body': ['#F6F8FB', '#070B14'],
    '--color-background-surface': ['#FFFFFF', '#0B1220'],
    '--color-background-card': ['#FFFFFF', '#0B1220'],
    '--color-background-popover': ['#FFFFFF', '#0D1525'],
    '--color-background-muted': ['#EEF2F7', '#0D1525'],
    '--color-background-inverted': ['#0B1220', '#E6EDF7'],
    '--color-syntax-background': ['#FFFFFF', '#070B14'],

    // Text and icons
    '--color-text-primary': ['#0B1220', '#E6EDF7'],
    '--color-text-secondary': ['#43536B', '#A9B8CC'],
    '--color-text-disabled': ['#8A97AB', '#5C6B82'],
    '--color-text-accent': ['#075985', '#7DD3FC'],
    '--color-icon-primary': ['#0B1220', '#E6EDF7'],
    '--color-icon-secondary': ['#52627A', '#A9B8CC'],
    '--color-icon-disabled': ['#8A97AB', '#5C6B82'],
    '--color-icon-accent': ['#0369A1', '#38BDF8'],

    // Accent (pillar 01, sky) and the label that sits on it
    '--color-accent': ['#0369A1', '#38BDF8'],
    '--color-on-accent': ['#FFFFFF', '#04121C'],
    '--color-accent-muted': ['#0369A11F', '#38BDF826'],
    '--focus-outline-color': 'var(--color-accent)',

    // Lines
    '--color-border': ['#D9E0EA', '#1B2638'],
    '--color-border-emphasized': ['#C3CCD9', '#243249'],
    '--color-border-control': ['#7A889D', '#566A8A'],
  },

  localTokens: {
    '--webvna-app': ['#0369A1', '#38BDF8'],
    '--webvna-db': ['#047857', '#34D399'],
    '--webvna-ai': ['#6D28D9', '#A78BFA'],
    '--webvna-ai-text': ['#5B21B6', '#C4B5FD'],
    '--webvna-caution': ['#B45309', '#FBBF24'],
    '--webvna-muted': ['#5C6B82', '#8393AB'],
    '--webvna-band': ['#EEF2F7', '#0A101C'],
    '--webvna-grid-line': ['#E6EBF2', '#0D1524'],
    '--webvna-ai-border': ['#C9BDF2', '#2A2350'],
    '--webvna-ai-surface': ['#F7F5FE', '#0B0F1E'],
  },

  components: {
    heading: {
      base: {letterSpacing: '-0.01em'},
      // Hero line: <Heading level={1} type="display-1">
      'type:display-1+level:1': DISPLAY_1,
      // Chapter titles: <Heading level={2} type="display-2">
      'type:display-2+level:2': DISPLAY_2,
      // Secondary section titles (level 2) and the manual's page title (level 1)
      'type:display-3+level:1': DISPLAY_3,
      'type:display-3+level:2': DISPLAY_3,
    },

    text: {
      // Small mono caps above a title, and column-style labels
      'type:eyebrow': {
        fontFamily: MONO,
        fontSize: '0.8125rem',
        lineHeight: '1.4',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        fontWeight: 'var(--font-weight-medium)',
      },
      // Mono value: model numbers, tool names, URLs, readouts in a row
      'type:mono': {
        fontFamily: MONO,
        fontSize: '0.9375rem',
        lineHeight: '1.5',
        fontVariantNumeric: 'tabular-nums',
      },
      // Small mono note: captions, status words, frame labels
      'type:mono-sm': {
        fontFamily: MONO,
        fontSize: '0.8125rem',
        lineHeight: '1.5',
        fontVariantNumeric: 'tabular-nums',
      },
      // Large mono figure
      'type:readout': {
        fontFamily: MONO,
        fontSize: '2.5rem',
        lineHeight: '1.1',
        fontWeight: 'var(--font-weight-medium)',
        fontVariantNumeric: 'tabular-nums',
      },
      // Opening paragraph of a chapter
      'type:lead': {fontSize: '1.125rem', lineHeight: '1.6'},
      // Title of a row in a list of points
      'type:point': {
        fontFamily: 'var(--font-family-heading)',
        fontSize: '1.1875rem',
        lineHeight: '1.3',
        fontWeight: 'var(--font-weight-semibold)',
      },
      'color:app': {color: 'var(--webvna-app)'},
      'color:db': {color: 'var(--webvna-db)'},
      'color:ai': {color: 'var(--webvna-ai-text)'},
      'color:caution': {color: 'var(--webvna-caution)'},
      'color:muted': {color: 'var(--webvna-muted)'},
    },

    // Full-width page bands. Content inside is centred by the page.
    section: {
      'variant:page': {
        backgroundColor: 'transparent',
        paddingBlock: 'clamp(3.5rem, 8vw, 7rem)',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
        borderBottom: 'var(--border-width) solid var(--color-border)',
      },
      'variant:page-band': {
        backgroundColor: 'var(--webvna-band)',
        paddingBlock: 'clamp(3.5rem, 8vw, 7rem)',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
        borderBottom: 'var(--border-width) solid var(--color-border)',
      },
      // Graticule ground, as on a VNA screen
      'variant:page-grid': {
        backgroundColor: 'transparent',
        backgroundImage:
          'linear-gradient(var(--webvna-grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--webvna-grid-line) 1px, transparent 1px)',
        backgroundSize: '3.5rem 3.5rem',
        paddingBlock: 'clamp(3.5rem, 7vw, 5.5rem)',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
        borderBottom: 'var(--border-width) solid var(--color-border)',
      },
      'variant:page-footer': {
        backgroundColor: 'transparent',
        paddingBlock: 'var(--spacing-6)',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
      },
    },

    // Coloured rule that heads a pillar
    divider: {
      'variant:app': {borderColor: 'var(--webvna-app)', borderTopWidth: '2px'},
      'variant:db': {borderColor: 'var(--webvna-db)', borderTopWidth: '2px'},
      'variant:ai': {borderColor: 'var(--webvna-ai)', borderTopWidth: '2px'},
    },

    card: {
      // The AI panels: violet edge on a violet-tinted surface
      'variant:ai': {
        backgroundColor: 'var(--webvna-ai-surface)',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--webvna-ai-border)',
      },
      // Quiet panel on the page ground
      'variant:panel': {
        backgroundColor: 'var(--color-background-surface)',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--color-border-emphasized)',
      },
    },

    button: {
      base: {fontWeight: 'var(--font-weight-semibold)'},
      // Violet outline: actions that hand something to an AI agent
      'variant:ai': {
        backgroundColor: 'transparent',
        color: 'var(--webvna-ai-text)',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--webvna-ai)',
      },
    },

    'table-header-cell': {
      base: {
        fontFamily: MONO,
        fontSize: '0.75rem',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        fontWeight: 'var(--font-weight-medium)',
        color: 'var(--webvna-muted)',
      },
    },
  },
});
