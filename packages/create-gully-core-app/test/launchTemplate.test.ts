// SPDX-License-Identifier: MIT
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { scaffoldLaunchPage } from "../src/launchTemplate.js";

const temps: string[] = [];
afterEach(async () => {
  await Promise.all(temps.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe("--template launch", () => {
  it("writes a one-page launch site on the chosen chain, with no placeholder left", async () => {
    const dir = join(await mkdtemp(join(tmpdir(), "launch-page-")), "my-launch");
    temps.push(join(dir, ".."));
    const r = await scaffoldLaunchPage({ directory: dir, chain: "bnb", appName: "Mochi Launch" });
    expect(r.chainId).toBe(56);
    const config = await readFile(join(dir, "src", "config.ts"), "utf8");
    expect(config).toContain("CHAIN_ID: number = 56;");
    expect(config).toContain('APP_NAME = "Mochi Launch"');
    const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8")) as { name: string; dependencies: Record<string, string> };
    expect(pkg.name).toBe("my-launch");
    expect(pkg.dependencies["@gullylabs/core-sdk"]).toBeDefined();
    expect(existsSync(join(dir, ".gitignore"))).toBe(true);
    for (const f of ["package.json", "index.html", "README.md", "src/config.ts", "src/main.tsx"]) expect(await readFile(join(dir, f), "utf8")).not.toMatch(/__GULLYCORE_/);
  });
  it("uses the SDK's quickLaunch and holds no key", async () => {
    const dir = join(await mkdtemp(join(tmpdir(), "launch-page-")), "p");
    temps.push(join(dir, ".."));
    await scaffoldLaunchPage({ directory: dir });
    const main = await readFile(join(dir, "src", "main.tsx"), "utf8");
    expect(main).toContain("planQuickLaunch");
    expect(main).toContain("quickLaunch(");
    expect(main).not.toMatch(/privateKey|mnemonic|PRIVATE_KEY/i);
  });
  it("refuses a chain with no launch kit", async () => {
    await expect(scaffoldLaunchPage({ directory: "x", chain: "1" })).rejects.toThrow();
  });
});
