// SPDX-License-Identifier: MIT
/**
 * `examples/simple-launch/launch.ts` is the file the docs page "Launch a token" shows. It compiles against this
 * source with the package's strictest options, and its first lines run: with an empty name it must stop with a
 * plain sentence and touch neither chain nor wallet.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const sdkRoot = resolve(here, "..");
const example = resolve(sdkRoot, "..", "..", "examples", "simple-launch", "launch.ts");

describe("examples/simple-launch", () => {
  it("compiles against the SDK source", { timeout: 180_000 }, () => {
    const options: ts.CompilerOptions = {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noEmit: true,
      skipLibCheck: true,
      types: ["node"],
      baseUrl: sdkRoot,
      paths: {
        "@gullylabs/core-sdk/launchpad": [join(sdkRoot, "src", "launchpad", "index.ts")],
        viem: [join(sdkRoot, "node_modules", "viem")],
        "viem/*": [join(sdkRoot, "node_modules", "viem", "*")],
      },
    };
    const program = ts.createProgram([example], options);
    const bad = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file !== undefined && resolve(d.file.fileName) === example)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    expect(bad).toEqual([]);
  });

  it("stays about ten lines of code", () => {
    const code = readFileSync(example, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l !== "" && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith("*"));
    expect(code.length).toBeLessThanOrEqual(16);
  });

  it("stops with a plain sentence on an empty name, before touching the wallet", { timeout: 60_000 }, async () => {
    // import.meta.glob: vite loads (and aliases) the file, while tsc never pulls the example into this package
    const files = (import.meta as unknown as { glob: (p: string) => Record<string, () => Promise<unknown>> }).glob("../../../examples/simple-launch/launch.ts");
    const load = Object.values(files)[0];
    if (load === undefined) throw new Error("examples/simple-launch/launch.ts not found");
    const { launchToken } = (await load()) as { launchToken: (...a: unknown[]) => Promise<unknown> };
    const sendTransaction = vi.fn();
    const wallet = { account: { address: "0x00000000000000000000000000000000000000aa" }, sendTransaction } as never;
    const pub = { chain: { id: 8453 } } as never;
    await expect(launchToken(pub, wallet, "", "X", "ipfs://x")).rejects.toThrow(/needs a name/);
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  it("matches the copy the docs page shows, when the docs repo is checked out next to this one", () => {
    const docsCopy = resolve(sdkRoot, "..", "..", "..", "gully-ops", "sites", "_gullycore", "docs", "_samples", "simple-launch.ts");
    if (!existsSync(docsCopy)) return; // the public mirror has no docs checkout
    const sha = (p: string): string => createHash("sha256").update(readFileSync(p, "utf8").replace(/\r\n/g, "\n")).digest("hex");
    expect(sha(docsCopy)).toBe(sha(example));
  });
});
