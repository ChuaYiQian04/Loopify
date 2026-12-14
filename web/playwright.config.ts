import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  outputDir: 'node_modules/.tmp/test-results',
  use: { baseURL: 'http://localhost:5173', channel: process.env.BROWSER_CHANNEL },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
})
