import { defineConfig } from "vitest/config";

// Unit tests for the upload layer only (`src/lib/uploads/**`). These modules are
// pure or Node built-ins, so no jsdom is required. Path aliases are not used by
// the tests; relative imports keep the config minimal.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/lib/uploads/**/*.test.ts"],
  },
});
