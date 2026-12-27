import { defineConfig } from '@playwright/test'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.local/browsers')
process.env.TMP = process.env.TEMP = process.env.TMPDIR = resolve('.local/tmp')
mkdirSync(process.env.TEMP, { recursive: true })
// The hosted Windows runner can spend several seconds drawing a camera move.
// Keep the local limits short and run the same interactions in both environments.
const hosted = process.env.GITHUB_ACTIONS === 'true'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: hosted ? 120000 : 45000,
  expect: { timeout: hosted ? 15000 : 5000 },
  retries: 0,
  reporter: 'list',
  use: {
    actionTimeout: hosted ? 30000 : 8000,
    baseURL: 'http://127.0.0.1:4179',
    channel: 'chromium',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/launch.mjs --port 4179',
    url: 'http://127.0.0.1:4179',
    reuseExistingServer: false,
  },
})
