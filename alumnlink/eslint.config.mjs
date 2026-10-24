/**
 * FILE: eslint.config.mjs
 * PURPOSE: ESLint flat config extending Next.js core-web-vitals + TypeScript rules.
 * TYPE: config
 * CALLED BY: `npm run lint` (next lint)
 * CALLS: eslint-config-next via FlatCompat
 * EXPORTS: default config array
 * CONTROL FLOW: 1. next lint loads this → 2. rules applied to src/**
 * SIZE: small
 */
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: ['design/**', '.next/**', 'node_modules/**', 'public/firebase-messaging-sw.js'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'react/no-danger': 'error',
      'no-console': ['warn', { allow: ['error', 'warn'] }],
    },
  },
];

export default config;
