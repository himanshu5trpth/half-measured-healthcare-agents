import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  workers: 1,
  fullyParallel: false,
  use: {
    headless: true,
    baseURL: 'http://localhost:4321/half-measured-healthcare-agents/',
    launchOptions: {
      args: [
        '--disable-gpu',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
      ],
    },
  },
  webServer: {
    command: 'npx astro preview --port 4321',
    url: 'http://localhost:4321/half-measured-healthcare-agents/',
    reuseExistingServer: true,
  },
});
