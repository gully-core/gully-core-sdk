// node --test scripts/core-mark.test.mjs
// Every mark these packages ship or point at is the Gully Core kit icon, byte for byte (owner 2026-12-20: the retired
// Gully Chain kit v4 icon must never reach npm). Kit source: gully-ops sites/_shared/brand/gully-core-kit/02-icon/.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const KIT_ORANGE = "a70e62714e1e2a5fb5863631f0435ab98ba5ef3ba1d06118f1f637978b34e6a8"; // 02-icon/gully-core-icon-orange.svg
const KIT_DARK = "c663baae2a3dc34d921f69a7d9996588e3f588c8b32e14cc9a4779c269268791"; // 02-icon/gully-core-icon-transparent-dark.svg

test("connect: the inlined modal mark decodes to the kit icon", () => {
  const css = read("packages/connect/src/styles.css").toString("utf8");
  const uris = [...css.matchAll(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g)];
  assert.ok(uris.length >= 1, "no inlined mark");
  for (const m of uris) assert.equal(sha(Buffer.from(m[1], "base64")), KIT_ORANGE);
});

test("widgets: the lock badge loads the kit icon from the path the Gully Core site serves", () => {
  const src = read("packages/widgets/src/embed/lockBadge.ts").toString("utf8");
  assert.match(src, /export const CORE_MARK_PATH = "\/brand\/02-icon\/gully-core-icon-orange\.svg";/);
  assert.doesNotMatch(src, /\/kit\/gully-core-kit\//);
});

test("create-app: the template logo is the kit icon", () => {
  assert.equal(sha(read("packages/create-gully-core-app/template/public/logo.svg")), KIT_ORANGE);
});

test("cli: the terminal mark names its kit source", () => {
  const src = read("packages/cli/src/lib/logo.ts").toString("utf8");
  assert.ok(src.includes("gully-core-icon-transparent-dark.svg") && src.includes(KIT_DARK.slice(0, 16)));
});

test("no shipped source names a retired kit v4 file", () => {
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const r = path.join(d, e.name);
      if (e.isDirectory()) { if (!/^(node_modules|dist|test|\.turbo)$/.test(e.name)) walk(r); }
      else if (/\.(ts|tsx|js|mjs|css|md|json|html|svg)$/.test(e.name) && /gc-icon(-ink)?\.(svg|png)/.test(fs.readFileSync(path.join(ROOT, r), "utf8"))) hits.push(r);
    }
  };
  for (const p of ["connect", "widgets", "cli", "create-gully-core-app", "create-gully-core-hook", "sdk"]) walk(path.join("packages", p));
  assert.deepEqual(hits, []);
});
