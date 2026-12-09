import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[/\\]src[/\\]data[/\\]events?(?:-.*)?\.json$/.test(id)) return 'expedition-events';
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});