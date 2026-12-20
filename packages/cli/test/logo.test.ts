import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { BRAND_LINE, LINKS, setColour, stripAnsi } from "../src/lib/brand.js";
import { MARK, logoMode, renderLogo } from "../src/lib/logo.js";
import { setJsonStdout } from "../src/lib/output.js";
import { CLI_VERSION } from "../src/version.js";

const KEYS = ["GULLYCORE_LOGO", "CI", "NO_COLOR", "TERM", "FORCE_COLOR"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const tty = { isTTY: true } as NodeJS.WriteStream;
const pipe = { isTTY: false } as NodeJS.WriteStream;
const RETIRED = /Gully (ID|Pay|RPC|AI|Multisig|Chain|Studio)\b|@gullylabs\/core-cli|create-core-app|audited/;

function env(vars: Record<string, string>): void {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, vars);
}

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  setColour(true);
  setJsonStdout(false);
});

describe("the mark: the kit's hex-C icon as ASCII", () => {
  it("is six lines of plain ASCII, at most 12 columns", () => {
    expect(MARK).toHaveLength(6);
    for (const row of MARK) {
      expect(row.length).toBeLessThanOrEqual(12);
      expect(row).toMatch(/^[\x20-\x7e]*$/);
    }
  });
  it("renders as at most six lines, in the kit orange, with the name and the links", () => {
    env({});
    setColour(true);
    const out = renderLogo(tty, "ascii");
    expect(out.trimEnd().split("\n")).toHaveLength(6);
    expect(out).toContain("\u001B[38;2;253;119;22m");
    const plain = stripAnsi(out);
    expect(plain).toContain("Gully Core");
    expect(plain).toContain("gullycore.xyz");
    expect(plain).toContain("docs.gullycore.xyz");
    expect(plain).not.toMatch(RETIRED);
  });
});

describe("the mark never reaches a parser", () => {
  it("is off when the stream is not a TTY", () => {
    env({});
    setColour(true);
    expect(logoMode(pipe)).toBe("off");
    expect(renderLogo(pipe)).toBe("");
  });
  it("is off when colour is off (NO_COLOR, TERM=dumb)", () => {
    env({ NO_COLOR: "1" });
    setColour(false);
    expect(logoMode(tty)).toBe("off");
  });
  it("is off under CI unless forced on", () => {
    env({ CI: "true" });
    setColour(true);
    expect(logoMode(tty)).toBe("off");
    env({ CI: "true", GULLYCORE_LOGO: "on" });
    expect(logoMode(tty)).toBe("ascii");
  });
  it("is off while --json owns stdout, even when forced", () => {
    env({ GULLYCORE_LOGO: "on" });
    setJsonStdout(true);
    expect(logoMode(tty)).toBe("off");
  });
  it("GULLYCORE_LOGO=off wins over everything", () => {
    env({ GULLYCORE_LOGO: "off" });
    setColour(true);
    expect(logoMode(tty)).toBe("off");
  });
});

/* The built binary, as a user runs it: piped (not a TTY) and with NO_COLOR, so the screen is the plain text. */
const BIN = fileURLToPath(new URL("../dist/bin/gullycore.js", import.meta.url));
describe.skipIf(!existsSync(BIN))("the built gullycore binary", () => {
  const run = (args: string[], extra: Record<string, string> = {}) =>
    spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1", ...extra } });

  it("--help: no escape codes, no banner, the links and the update line, no retired name", () => {
    const r = run(["--help"]);
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("\u001B");
    expect(r.stdout).not.toContain(MARK[1]);
    expect(r.stdout).not.toMatch(RETIRED);
    for (const url of Object.values(LINKS)) expect(r.stdout).toContain(url);
    expect(r.stdout).toContain("npm install -g @gullycore/cli@latest");
    expect(r.stdout).toContain(BRAND_LINE);
    expect(r.stdout.split("\n").slice(0, 2).join("\n")).toMatchInlineSnapshot(`
      "gullycore v${CLI_VERSION}
      Gully Core by Gully Labs · a fork of PancakeSwap Infinity"
    `);
  });
  it("--version: the version and the docs URL on one line", () => {
    const r = run(["--version"]);
    expect(r.stdout).toBe(`gullycore ${CLI_VERSION} · https://docs.gullycore.xyz\n`);
  });
  it("--version --json: one JSON document, no banner even when forced", () => {
    const r = run(["--version", "--json"], { GULLYCORE_LOGO: "on", FORCE_COLOR: "1" });
    const doc = JSON.parse(r.stdout) as { result: { version: string; docs: string } };
    expect(doc.result).toEqual({ version: CLI_VERSION, docs: "https://docs.gullycore.xyz" });
  });
});
