import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CLI_VERSION } from "../src/version.js";

describe("CLI_VERSION", () => {
  it("matches package.json", () => {
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version: string };
    expect(CLI_VERSION).toBe(pkg.version);
  });
});

describe("bin", () => {
  /* `npx @gullycore/cli <cmd>` needs a bin named after the unscoped package name ("cli"): with several
     bins and none called that, npm exits "could not determine executable to run" (found on the published
     0.3.0 of the old core-cli package). "core-cli" stays for people who used the old package's command. */
  it("has a cli bin (and the older core-cli bin) that runs the gullycore command", () => {
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { name: string; bin: Record<string, string> };
    expect(pkg.name).toBe("@gullycore/cli");
    expect(pkg.bin["cli"]).toBeDefined();
    expect(pkg.bin["cli"]).toBe(pkg.bin["gullycore"]);
    expect(pkg.bin["core-cli"]).toBe(pkg.bin["gullycore"]);
  });
});
