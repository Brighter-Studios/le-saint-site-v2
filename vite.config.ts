import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The kit exposes all of React and Motion to the day modules, so the bundle cannot be tree-shaken much.
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Day 3's secret room is served from its own folder, which nginx keeps closed until day 3 (deploy/day3-gate.conf).
        // Day 5's opening (the token) likewise sits in assets/day5/ (deploy/day5-gate.conf).
        // Day 12's opening likewise sits in assets/day12/ (deploy/day12-gate.conf), and day 13's in assets/day13/.
        // The map (src/advent2d/carte/) likewise sits in assets/carte/, closed until it is unlocked (deploy/carte-gate.conf).
        // Its page (CartePage) stays public: it is what says the map is locked.
        chunkFileNames: (c) =>
          c.moduleIds.length && c.moduleIds.every((id) => id.includes('/src/advent2d/day3/'))
            ? 'assets/day3/[name]-[hash].js'
            : c.moduleIds.length && c.moduleIds.every((id) => id.includes('/src/advent2d/day5/'))
              ? 'assets/day5/[name]-[hash].js'
              : c.moduleIds.length && c.moduleIds.every((id) => id.includes('/src/advent2d/day12/'))
              ? 'assets/day12/[name]-[hash].js'
              : c.moduleIds.length && c.moduleIds.every((id) => id.includes('/src/advent2d/day13/'))
              ? 'assets/day13/[name]-[hash].js'
              : c.moduleIds.length && c.moduleIds.every((id) => id.includes('/src/advent2d/carte/') && !id.includes('CartePage'))
              ? 'assets/carte/[name]-[hash].js'
              : 'assets/[name]-[hash].js',
        assetFileNames: (a) =>
          a.originalFileNames?.some((f) => f.includes('src/advent2d/carte/')) || a.names?.some((n) => /^(CarteMap|carteMap)/.test(n))
            ? 'assets/carte/[name]-[hash][extname]'
            : a.originalFileNames?.some((f) => f.includes('src/advent2d/day3/')) || a.names?.some((n) => /^(SecretLayer|SecretRoom|secretRoom)/.test(n))
            ? 'assets/day3/[name]-[hash][extname]'
            : a.originalFileNames?.some((f) => f.includes('src/advent2d/day5/'))
              ? 'assets/day5/[name]-[hash][extname]'
              : a.originalFileNames?.some((f) => f.includes('src/advent2d/day12/'))
              ? 'assets/day12/[name]-[hash][extname]'
              : a.originalFileNames?.some((f) => f.includes('src/advent2d/day13/'))
              ? 'assets/day13/[name]-[hash][extname]'
              : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    // Run the advent API locally (`npm run dev` in brighter-advent-api) to preview days.
    proxy: { '/api': { target: 'http://127.0.0.1:8092', changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: 'http://127.0.0.1:8092' } },
  },
});
