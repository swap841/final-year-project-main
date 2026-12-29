/**
 * FILE: tests/unit/alias.cjs
 * PURPOSE: A tiny require hook so the compiled unit tests can resolve the '@/…' path alias (tsc does not
 *          rewrite import paths). Loaded with `node --require` by `npm run test:unit`.
 * TYPE: test helper
 * CALLED BY: package.json → "test:unit"
 * CALLS: node:module
 * EXPORTS: none (side effect: '@/x' → .test-build/src/x)
 * SIZE: small
 */
const Module = require('node:module');
const path = require('node:path');

const buildSrc = path.join(__dirname, '..', '..', '.test-build', 'src');
const original = Module._resolveFilename;

Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith('@/')) {
    request = path.join(buildSrc, request.slice(2));
  }
  return original.call(this, request, ...rest);
};
