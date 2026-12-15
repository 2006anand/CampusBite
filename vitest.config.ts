import { defineConfig } from "vitest/config";
import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(__dirname, ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    globals: true,
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
