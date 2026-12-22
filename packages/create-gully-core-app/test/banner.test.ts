import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { MARK, banner, bannerOn } from "../src/util/banner.js";
import { CLI_VERSION } from "../src/version.js";

const RETIRED = /Gully (ID|Pay|RPC|AI|Multisig|Chain|Studio)\b|@gullylabs\/|create-core-app|audited/;

describe("the banner", () => {
  it("is the six-line ASCII mark in the kit orange, with the links", () => {
    expect(MARK).toHaveLength(6);
    for (const row of MARK) expect(row).toMatch(/^[\x20-\x7e]{1,12}$/);
    const b = banner(true);
    expect(b.trimEnd().split("\n")).toHaveLength(6);
    expect(b).toContain("\u001B[38;2;253;119;22m");
    expect(b).toContain("docs.gullycore.xyz");
  });
  it("is off under NO_COLOR, TERM=dumb, CI and on a pipe", () => {
    expect(bannerOn({ isTTY: true }, { NO_COLOR: "1" })).toBe(false);
    expect(bannerOn({ isTTY: true }, { TERM: "dumb" })).toBe(false);
    expect(bannerOn({ isTTY: true }, { CI: "true" })).toBe(false);
    expect(bannerOn({ isTTY: false }, {})).toBe(false);
    expect(bannerOn({ isTTY: true }, {})).toBe(true);
    expect(banner(false)).toBe("");
  });
});

const BIN = fileURLToPath(new URL("../dist/bin/create-app.js", import.meta.url));
describe.skipIf(!existsSync(BIN))("the built create-app binary", () => {
  const run = (args: string[]) => spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  it("--help on a pipe: plain text, no banner, the links, no retired name", () => {
    const r = run(["--help"]);
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("\u001B");
    expect(r.stdout).not.toContain(MARK[1]);
    expect(r.stdout).not.toMatch(RETIRED);
    for (const s of ["https://gullycore.xyz", "https://docs.gullycore.xyz", "https://status.gullylabs.xyz", "team@gullylabs.xyz", "npm create @gullycore/app@latest"]) expect(r.stdout).toContain(s);
    expect(r.stdout.trim().split("\n")[0]).toMatchInlineSnapshot(`"@gullycore/create-app — the Gully Core app template (DEX, Launchpad or both) on Gully Core's shared core."`);
  });
  it("--version: version and docs URL on one line", () => {
    expect(run(["--version"]).stdout).toBe(`@gullycore/create-app ${CLI_VERSION} · https://docs.gullycore.xyz\n`);
  });
});
