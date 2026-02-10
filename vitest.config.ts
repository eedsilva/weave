import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    globals: true,
    include: ["packages/**/__tests__/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@weave/config": resolve(__dirname, "packages/config/src"),
    },
  },
});
