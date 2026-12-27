// Clicks through the real screens against a real backend.
//
//   NEXT_PUBLIC_API_URL=http://localhost:3001 npm run build
//   BACKEND_DIR=../vantro-flow-backend npm run test:screens
//
// The backend's scripts/screens-test-server.js makes the accounts. It needs the
// address of a test database and refuses one that is not on this machine.
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { PASSWORD, USERS } from "./tests/screens/accounts";

export default defineConfig({
  testDir: "tests/screens",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3000", actionTimeout: 15_000, viewport: { width: 1440, height: 1000 }, screenshot: "only-on-failure", trace: process.env.CI ? "retain-on-failure" : "off" },
  webServer: [
    { command: "node scripts/screens-test-server.js", cwd: path.resolve(process.env.BACKEND_DIR || "../vantro-flow-backend"), url: "http://localhost:3001/api/health", timeout: 60_000, env: { SCREENS_USERS: Object.values(USERS).join(","), SCREENS_PASSWORD: PASSWORD } },
    { command: "npx next start -p 3000", url: "http://localhost:3000/login", timeout: 60_000 },
  ],
});
