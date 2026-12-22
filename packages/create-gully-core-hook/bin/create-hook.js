#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * `npm create @gullycore/hook@latest <name>` / `npx @gullycore/create-hook <name>`.
 *
 * One job: run the `create-gully-core-hook` entry that ships inside `@gullycore/cli`,
 * with the same arguments. The scaffolder, its templates and its tests live in the
 * CLI; this package only gives it the name `npm create` resolves.
 *
 * The CLI's `exports` map does not expose its bin files, so the path is read from the
 * CLI's own `package.json` `bin` field rather than hardcoded, and the entry is loaded
 * in-process: `process.argv` keeps the shape `[node, script, ...args]` that the entry
 * reads with `process.argv.slice(2)`.
 */

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);

let cliPackageJson;
try {
  cliPackageJson = require.resolve("@gullycore/cli/package.json");
} catch {
  process.stderr.write(
    "@gullycore/create-hook: could not find @gullycore/cli. Reinstall this package, " +
      "or run `npx @gullycore/cli new <name>` instead.\n",
  );
  process.exit(1);
}

const entry = require(cliPackageJson).bin?.["create-gully-core-hook"];
if (typeof entry !== "string" || entry.length === 0) {
  process.stderr.write(
    "@gullycore/create-hook: the installed @gullycore/cli has no create-gully-core-hook entry. " +
      "Update it, or run `npx @gullycore/cli new <name>` instead.\n",
  );
  process.exit(1);
}

// The CLI's help prints this as the command to type. Without it the examples would name
// `create-gully-core-hook`, a bin this package does not put on PATH.
process.env.GULLYCORE_INVOKED_AS ||= "npx @gullycore/create-hook";

await import(pathToFileURL(join(dirname(cliPackageJson), entry)).href);
