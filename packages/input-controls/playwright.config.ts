import {defineConfig} from '@playwright/test';
const baseURL = process.env.INPUT_CONTROLS_URL || 'http://127.0.0.1:5199';
export default defineConfig({
  testDir: 'tests', testMatch: '*.browser.ts', workers: 1,
  use: {channel: 'chrome', baseURL, viewport: {width: 1280, height: 960}},
  reporter: 'list', outputDir: process.env.INPUT_CONTROLS_QA_DIR || 'test-results',
  webServer: process.env.INPUT_CONTROLS_URL ? undefined : {
    command: 'npm run dev', url: baseURL, reuseExistingServer: true,
  },
});
