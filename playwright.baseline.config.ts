import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: 'tests/baseline', outputDir: 'test-results-baseline/out', workers: 2, timeout: 15_000, use: { browserName: 'chromium', trace: 'off', acceptDownloads: true }, reporter: [['list'], ['json', { outputFile: 'test-results-baseline/baseline.json' }]] });
