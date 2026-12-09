import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.ts',
  workers:1,
  timeout:30000,
  use:{baseURL:process.env.EXODUS_TEST_URL??'http://127.0.0.1:4173',launchOptions:{executablePath:process.env.EXODUS_BROWSER},headless:true},
});
