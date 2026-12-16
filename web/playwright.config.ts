import { defineConfig, devices } from "@playwright/test";

// Browser tests for the website: npm run test:e2e (from the repo root or web/).
//
// Playwright starts its own API and website on their own ports, so they don't collide with
// `npm run dev`, and the API uses its own database (code-vault-w7-e2e), wiped at the start of
// every run: real accounts are never touched. Needs api/.env with MONGODB_URI and JWT_SECRET.
const API_PORT = 4100;
const WEB_PORT = 3100;

export const API_URL = `http://localhost:${API_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // One at a time: the tests share one API, and signup allows 5 a minute per address.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // From the repo root: build the shared package, then start the API on the test database.
      command: "npm run build -w @code-vault/shared && cd api && npx tsx --env-file-if-exists=.env e2e/server.ts",
      cwd: "..",
      url: `${API_URL}/api/health`,
      env: { PORT: String(API_PORT), DB_NAME: "code-vault-w7-e2e", CLIENT_URL: `http://localhost:${WEB_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "pipe",
    },
    {
      command: `npx next dev --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/login`,
      env: { NEXT_PUBLIC_API_URL: API_URL },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
