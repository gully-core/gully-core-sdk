// SPDX-License-Identifier: MIT
// Smoke test: the bin resolves @gullycore/cli, runs its create-gully-core-hook entry with the
// arguments it was given, and exits 0 on --help. Needs packages/cli built (`npm run build` there).

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

function run(args, env = {}) {
  return spawnSync(process.execPath, [join(root, pkg.bin["create-hook"]), ...args], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1", GULLYCORE_INVOKED_AS: "", ...env },
  });
}

test("one bin entry, so npm create @gullycore/hook resolves it", () => {
  assert.equal(pkg.name, "@gullycore/create-hook");
  assert.deepEqual(Object.keys(pkg.bin), ["create-hook"]);
});

test("--help runs the CLI's scaffolder help and exits 0", () => {
  const r = run(["--help"]);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout + r.stderr;
  assert.match(out, /scaffold a Gully Core hook/);
  assert.match(out, /--template <id>/);
  assert.match(out, /dynamic-fee/);
  assert.match(out, /npx @gullycore\/create-hook <name> \[options\]/);
});

test("arguments pass through untouched: an unknown flag is refused by the CLI, not swallowed", () => {
  const r = run(["my-gullycore", "--definitely-not-a-flag", "--yes"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /definitely-not-a-flag/);
});
