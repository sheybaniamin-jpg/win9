import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/browser',
  timeout:90000,
  expect:{timeout:15000},
  fullyParallel:false,
  workers:1,
  reporter:'list',
  use:{
    baseURL:process.env.BASE_URL||'http://127.0.0.1:5173',
    viewport:{width:1440,height:1000},
    headless:true,
    launchOptions:{
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),
      args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-zygote','--in-process-gpu'],
    },
    trace:'retain-on-failure',
    screenshot:'only-on-failure',
  },
  webServer:process.env.BASE_URL?undefined:{command:'npm run dev',url:'http://127.0.0.1:5173',reuseExistingServer:!process.env.CI,timeout:30000},
});
