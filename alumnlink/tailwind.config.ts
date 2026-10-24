/**
 * FILE: tailwind.config.ts
 * PURPOSE: Design tokens (Section 3 of AGENTS.md) — colors, type scale, radii. Do not change.
 * TYPE: config
 * CALLED BY: postcss.config.mjs → tailwindcss
 * CALLS: none
 * EXPORTS: default Config
 * CONTROL FLOW: 1. Tailwind scans src/** → 2. emits classes from these tokens
 * SIZE: small
 */
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: '#000a24', 'primary-container': '#14213d', 'primary-fixed': '#d9e2ff', 'primary-fixed-dim': '#b9c6ea',
        'on-primary': '#ffffff', 'on-primary-container': '#7c89aa', 'on-primary-fixed': '#0d1b36', 'on-primary-fixed-variant': '#3a4664', 'inverse-primary': '#b9c6ea',
        secondary: '#006b5f', 'secondary-container': '#62fae3', 'secondary-fixed': '#62fae3', 'secondary-fixed-dim': '#3cddc7',
        'on-secondary': '#ffffff', 'on-secondary-container': '#007165', 'on-secondary-fixed': '#00201c', 'on-secondary-fixed-variant': '#005047',
        tertiary: '#000e0c', 'tertiary-container': '#002724', 'tertiary-fixed': '#9cf2e8', 'tertiary-fixed-dim': '#80d5cb',
        'on-tertiary': '#ffffff', 'on-tertiary-container': '#3e978e', 'on-tertiary-fixed': '#00201d', 'on-tertiary-fixed-variant': '#00504a',
        background: '#f8f9ff', surface: '#f8f9ff', 'surface-bright': '#f8f9ff', 'surface-dim': '#cbdbf5', 'surface-variant': '#d3e4fe', 'surface-tint': '#525e7d',
        'surface-container-lowest': '#ffffff', 'surface-container-low': '#eff4ff', 'surface-container': '#e5eeff', 'surface-container-high': '#dce9ff', 'surface-container-highest': '#d3e4fe',
        'on-surface': '#0b1c30', 'on-surface-variant': '#45464d', 'on-background': '#0b1c30', 'inverse-surface': '#213145', 'inverse-on-surface': '#eaf1ff',
        outline: '#75777e', 'outline-variant': '#c5c6ce',
        error: '#ba1a1a', 'error-container': '#ffdad6', 'on-error': '#ffffff', 'on-error-container': '#93000a',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        code: ['var(--font-mono)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'headline-xl': ['36px', { lineHeight: '44px', letterSpacing: '-0.025em', fontWeight: '600' }],
        'headline-xl-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-lg': ['24px', { lineHeight: '32px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-sm': ['18px', { lineHeight: '24px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'label-md': ['13px', { lineHeight: '18px', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', fontWeight: '500' }],
        caption: ['11px', { lineHeight: '14px', letterSpacing: '0.02em', fontWeight: '500' }],
      },
      borderRadius: { DEFAULT: '0.125rem', lg: '0.25rem', xl: '0.5rem', full: '0.75rem' },
      maxWidth: { content: '80rem' },
    },
  },
  plugins: [],
};

export default config;
