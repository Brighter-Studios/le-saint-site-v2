import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The kit exposes all of React and Motion to the day modules, so the bundle cannot be tree-shaken much.
  build: { chunkSizeWarningLimit: 700 },
  server: {
    // Run the advent API locally (`npm run dev` in brighter-advent-api) to preview days.
    proxy: { '/api': { target: 'http://127.0.0.1:8092', changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: 'http://127.0.0.1:8092' } },
  },
});
