/**
 * FILE: postcss.config.mjs
 * PURPOSE: PostCSS pipeline for Tailwind CSS 3 + autoprefixer.
 * TYPE: config
 * CALLED BY: next build (css loader)
 * CALLS: tailwindcss, autoprefixer
 * EXPORTS: default config
 * CONTROL FLOW: 1. globals.css imported → 2. tailwind expands utilities → 3. autoprefixer
 * SIZE: small
 */
const config = { plugins: { tailwindcss: {}, autoprefixer: {} } };
export default config;
