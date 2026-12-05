import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'./tests/e2e',
  timeout:60_000,
  workers:1,
  outputDir:'test-results',
  reporter:[['list'],['json',{outputFile:'reports/runtime/playwright.json'}]],
  use:{baseURL:process.env.STREAMSPHERE_URL??'https://localhost:18443',ignoreHTTPSErrors:true,trace:'retain-on-failure',
    viewport:{width:1440,height:1000},screenshot:'only-on-failure'},
});
