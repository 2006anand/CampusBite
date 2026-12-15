import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(__dirname, ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3010";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run start -- -p 3010",
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
  projects: [
    {
      name: "chrome",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
      },
    },
  ],
});
