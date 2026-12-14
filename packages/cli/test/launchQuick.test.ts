// SPDX-License-Identifier: MIT
import { QUICK_LAUNCH } from "@gullylabs/core-sdk/launchpad";
import { describe, expect, it } from "vitest";

import { LAUNCH_SPEC } from "../src/commands/launch.js";
import { helpText } from "../src/lib/command.js";

describe("gullycore launch --quick", () => {
  it("is a flag of launch, with the SDK's quick defaults in its words", () => {
    expect(LAUNCH_SPEC.flags["quick"]).toBeDefined();
    expect(LAUNCH_SPEC.flags["image"]).toBeDefined();
    const help = helpText(LAUNCH_SPEC);
    expect(help).toContain("--quick");
    expect(help).toContain(`$${QUICK_LAUNCH.openingCapUsd.toLocaleString("en-US")}`);
  });
  it("keeps --dry-run, which simulates and never signs", () => {
    expect(LAUNCH_SPEC.flags["dry-run"]).toBeDefined();
    expect(helpText(LAUNCH_SPEC)).toContain("--dry-run");
  });
});
