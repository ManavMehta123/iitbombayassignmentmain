import { defineConfig, devices } from "@playwright/test";

// The evaluator starts the UI and API itself, so there is deliberately no `webServer` block.
// Set UI_BASE_URL (or BASE_URL) and API_BASE_URL; see README.md.
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1, // tests share one warehouse database, so they run one at a time
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/results.json" }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
