import { cpSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Ship the original single-file prototype untouched at /prototype/ so it stays usable while the port happens.
const copyPrototype = (): Plugin => ({
  name: 'copy-prototype',
  apply: 'build',
  closeBundle() {
    cpSync(resolve('prototype/room-planner.html'), resolve('dist/prototype/index.html'));
  },
});

// the commit a build came from, kept with dev notes
const build = (() => {
  try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'unknown'; }
})();

// the release number (package.json), shown under the view pad
const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

export default defineConfig({
  define: { __BUILD__: JSON.stringify(build), __VERSION__: JSON.stringify(version) },
  // Relative base: the built site works from any folder, e.g. GitHub Pages at /<repo>/.
  base: './',
  plugins: [
    react(),
    copyPrototype(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Homebase',
        short_name: 'Homebase',
        description: 'Plan DIY projects, lighting and staging inside LiDAR scans of your home.',
        theme_color: '#08090b',
        background_color: '#08090b',
        display: 'standalone',
        start_url: '.',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,wasm,bin}'],
        globIgnores: ['prototype/**'],
        navigateFallbackDenylist: [/\/prototype\//],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
