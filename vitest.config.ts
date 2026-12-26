import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.spec.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.spec.ts",
        "src/**/__fixtures__/**",
        "src/api-coverage.ts",
        "src/index.ts",
      ],
      thresholds: {
        lines: 90,
        branches: 85,
        statements: 90,
        functions: 90,
      },
    },
    testTimeout: 10000,
  },
});
