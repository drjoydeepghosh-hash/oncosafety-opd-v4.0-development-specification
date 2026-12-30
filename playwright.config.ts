import { defineConfig, devices } from '@playwright/test';
// PW_ENGINES=chromium,firefox,webkit selects engines. All tests run against the production build.
const want = (process.env.PW_ENGINES ?? 'chromium').split(',');
const mk = (name: string, use: object, engine: string) => ({ name, use: { ...use, browserName: engine as 'chromium' } });
const { defaultBrowserType: _a, ...iphone } = devices['iPhone 14'], { defaultBrowserType: _b, ...pixel } = devices['Pixel 7'], { defaultBrowserType: _c, ...ipad } = devices['iPad (gen 7)'];
const all = [
  mk('chromium-desktop', { viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] }, 'chromium'),
  mk('chromium-android', { ...pixel, permissions: ['clipboard-read', 'clipboard-write'] }, 'chromium'),
  mk('chromium-iphone-viewport', { ...iphone, permissions: ['clipboard-read', 'clipboard-write'] }, 'chromium'),
  mk('chromium-ipad-viewport', { ...ipad, permissions: ['clipboard-read', 'clipboard-write'] }, 'chromium'),
  mk('firefox-desktop', { viewport: { width: 1366, height: 768 } }, 'firefox'),
  mk('webkit-desktop', { viewport: { width: 1366, height: 768 } }, 'webkit'),
  mk('webkit-iphone', { ...iphone }, 'webkit'),
];
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, timeout: 30_000, workers: process.env.CI ? 2 : 4, reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: { baseURL: 'http://localhost:4173', trace: 'off', acceptDownloads: true },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: all.filter((p) => want.includes(p.use.browserName)),
});
