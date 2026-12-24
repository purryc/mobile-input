import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: ["workbuddy-demo-web-search.spec.ts", "workbuddy-live-deck.spec.ts", "workbuddy-standalone.spec.ts", "workbuddy-demo-results.spec.ts", "workbuddy-demo-polish.spec.ts", "workbuddy-demo-controls.spec.ts", "workbuddy-demo-recommendations.spec.ts", "workbuddy-widget-library.spec.ts"],
  workers: 1,
  webServer: {
    env: { WORKBUDDY_OFFLINE: "1" },
    command: "npm run dev:workbuddy-demo -- --port 5298",
    url: "http://127.0.0.1:5298",
    reuseExistingServer: false,
  },
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:5298",
    viewport: { width: 1440, height: 960 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  reporter: "list",
  outputDir: "artifacts/workbuddy-demo/tests",
});
