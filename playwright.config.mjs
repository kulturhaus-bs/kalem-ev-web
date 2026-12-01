import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests',testMatch:'*.spec.mjs',use:{baseURL:'http://127.0.0.1:8080',browserName:'chromium',channel:process.env.KALEM_TEST_CHANNEL},
  webServer:{command:'npm start',url:'http://127.0.0.1:8080',reuseExistingServer:!process.env.CI}
});
