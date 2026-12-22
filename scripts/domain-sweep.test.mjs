// node --test scripts/domain-sweep.test.mjs  (after `pnpm build`)
// Blocking: every file each package would ship passes the domain-sweep gate (rules vendored from gully-ops
// stack/domain-sweep/rules.json, generated from the registry). Owner 2026-12-20: no retired or legacy domains, no old
// product names, repository in github.com/gully-core.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadRules, readPkgDir, scanFiles, format } from './domain-sweep.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rules = loadRules(path.join(ROOT, 'scripts/domain-rules.json'));
const PACKAGES = ['sdk', 'connect', 'widgets', 'cli', 'create-gully-core-app', 'create-gully-core-hook'];

for (const p of PACKAGES) {
  test(`${p}: the packed files pass domain-sweep`, () => {
    const dir = path.join(ROOT, 'packages', p);
    const { scripts } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    if (scripts?.build) assert.ok(fs.existsSync(path.join(dir, 'dist')), `${p}: build first (no dist/)`);
    const res = scanFiles(rules, readPkgDir(dir));
    assert.equal(res.findings.length, 0, format(res));
  });
  test(`${p}: prepack runs the gate`, () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'packages', p, 'package.json'), 'utf8'));
    assert.match(pkg.scripts?.prepack || '', /domain-sweep\.mjs --rules \.\.\/\.\.\/scripts\/domain-rules\.json --pkg \./);
  });
}

test('the gate catches the published @oriden/wallet README line (regression)', () => {
  const line = 'Guide, recipes, error codes and a live playground: https://gullyid.xyz/developers/wallet-sdk';
  const res = scanFiles(rules, [{ name: 'README.md', text: line }]);
  assert.equal(res.findings[0]?.rule, 'legacy');
});
