import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // examples/ imports the package by name; the tests run it against this source.
    alias: { "@gullylabs/core-sdk/launchpad": fileURLToPath(new URL("./src/launchpad/index.ts", import.meta.url)) },
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
