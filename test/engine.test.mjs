import { readFileSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Extract the pure guardrail engine from src/index.js so it can run
// outside the Forge runtime (no @forge/api imports, no resolver).
let src = readFileSync(join(root, 'src/index.js'), 'utf8');
src = src.replace(/^import[^\n]*\n/gm, '');
src = src.replace(/const resolver = new Resolver\(\);/, '');
// Strip each resolver.define block (runs until the closing line that starts with "});")
src = src.replace(/^resolver\.define\((?:.|\n)*?^\}\);/gm, '');
src = src.replace(/export const handler = resolver\.getDefinitions\(\);/, 'export const handler = {};');
src = src.replace(/^\/\/ --- 7\..*\n/gm, '');
src = src.replace('function evaluateClinicalGuardrails', 'export function evaluateClinicalGuardrails');
src = 'const api = {}; const route = () => "";\n' + src;

const tmpFile = join(mkdtempSync(join(tmpdir(), 'cg-')), 'engine.mjs');
writeFileSync(tmpFile, src);

const { evaluateClinicalGuardrails } = await import(pathToFileURL(tmpFile).href);

const cases = [
  {
    name: 'risky CKD ticket (should BLOCK)',
    summary: 'Add high-potassium push notification for CKD patients',
    desc: 'Send immediate mobile alert when lab results show elevated potassium.',
    expect: 'BLOCKED',
    expectRules: ['CG-CLIN-01', 'CG-PRIV-02', 'CG-REL-03']
  },
  {
    name: 'remediated ticket (should PASS)',
    summary: 'Add high-potassium push notification for CKD patients',
    desc: 'Includes clinician disclaimer, HIPAA encrypted audit logging, and offline fallback storage.',
    expect: 'PASSED',
    expectRules: []
  },
  {
    name: 'unrelated ticket (should PASS)',
    summary: 'Update marketing landing page copy',
    desc: 'Change the hero headline and CTA button text.',
    expect: 'PASSED',
    expectRules: []
  },
  {
    name: 'offline-resilience only (should WARN)',
    summary: 'Background sync for dashboard',
    desc: 'Keep the analytics dashboard in sync.',
    expect: 'WARNING',
    expectRules: ['CG-REL-03']
  }
];

let failed = 0;
for (const c of cases) {
  const r = evaluateClinicalGuardrails(c.summary, c.desc);
  const gotRules = (r.findings || []).map((f) => f.ruleId);
  const okStatus = r.status === c.expect;
  const okRules =
    gotRules.length === c.expectRules.length && c.expectRules.every((x) => gotRules.includes(x));
  if (okStatus && okRules) {
    console.log(`PASS | ${c.name} -> ${r.status} [${gotRules.join(', ') || 'no findings'}]`);
  } else {
    failed++;
    console.log(`FAIL | ${c.name} -> got ${r.status} [${gotRules.join(', ')}], expected ${c.expect} [${c.expectRules.join(', ')}]`);
  }
}

if (failed) {
  console.error(`${failed} test(s) failed`);
  process.exit(1);
}
console.log('All guardrail engine tests passed.');
