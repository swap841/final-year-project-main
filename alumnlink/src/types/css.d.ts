/**
 * FILE: src/types/css.d.ts
 * PURPOSE: Lets TypeScript accept side-effect CSS imports (app/layout.tsx → globals.css).
 * TYPE: type
 * CALLED BY: tsc
 * CALLS: none
 * EXPORTS: ambient module '*.css'
 * CONTROL FLOW: compile-time only
 * SIZE: small
 */
declare module '*.css';
