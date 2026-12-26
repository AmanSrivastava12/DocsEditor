import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Runs against a production build with its own throwaway database.
// PW_CHANNEL=msedge or chrome uses an installed browser instead of Playwright's Chromium.
export default defineConfig({
  testDir: "e2e",
  // Tests open up to three signed-in browsers each. Running them side by side starves
  // a typical laptop and causes timeouts, so one worker is faster overall.
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3100",
    channel: process.env.PW_CHANNEL,
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start -- -p 3100",
    url: "http://localhost:3100/login",
    env: { PGLITE_DIR: path.join(tmpdir(), `ajaia-e2e-${Date.now()}`), DATABASE_URL: "" },
    reuseExistingServer: false,
  },
});
