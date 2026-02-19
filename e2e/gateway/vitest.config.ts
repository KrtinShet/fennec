import { defineConfig } from "vitest/config";
import path from "node:path";

const root = path.resolve(__dirname);
const projectRoot = path.resolve(__dirname, "../..");

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    root,
    include: ["**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 30_000,
    sequence: { concurrent: false },
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@fennec/types": path.join(projectRoot, "packages/types/src"),
    },
  },
});
