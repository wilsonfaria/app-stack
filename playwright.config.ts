import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3000);
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // CI: production build + worker. Locally: reuses `pnpm dev:all` if it is running.
  webServer: {
    command: isCI ? 'pnpm exec concurrently -k "pnpm start" "pnpm worker"' : "pnpm dev:all",
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
