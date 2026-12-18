import { defineConfig } from "vitest/config";

// Unit tests for pure helpers: the upload layer (`src/lib/uploads/**`),
// auth primitives (`src/lib/auth/**`) and the derived chat usage summary
// (`src/lib/usage-summary/**`) and the model-profile catalog/adapter
// (`src/lib/model-profiles/**`). Modules that
// import `next/*` (route handlers, `request.ts`) are covered by runtime smoke
// checks instead. These modules are pure or Node built-ins, so no jsdom is
// required. Path aliases are not used by the tests; relative imports keep the
// config minimal.
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/lib/uploads/**/*.test.ts",
      "src/lib/auth/**/*.test.ts",
      "src/lib/usage-summary/**/*.test.ts",
      "src/lib/model-profiles/**/*.test.ts",
    ],
  },
});
