import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { HEADERS } from './security-headers.mjs';

const pdfjs = JSON.parse(readFileSync(new URL('./node_modules/pdfjs-dist/package.json', import.meta.url), 'utf8'));
const PDFJS_CACHE = `pdfjs-${pdfjs.version}`;
const OCR_CACHE = 'ocr-7';

export default defineConfig({
  define: { __PDFJS_CACHE__: JSON.stringify(PDFJS_CACHE) },
  worker: { format: 'es' },
  preview: { headers: HEADERS },
  build: { target: 'es2023', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/*.test.js'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // The service worker fetches these one by one, so only the app itself is
        // here. src/offline.js stores the 200 small PDF.js files in parallel.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,wasm}'],
        globIgnores: ['pdfjs/**', 'ocr/**'],
        runtimeCaching: [{
          urlPattern: /\/pdfjs\//,
          handler: 'CacheFirst',
          options: { cacheName: PDFJS_CACHE },
        }, {
          // Several MB, so it is kept only once somebody reads a scan.
          urlPattern: /\/ocr\//,
          handler: 'CacheFirst',
          options: { cacheName: OCR_CACHE },
        }],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: 'Suites',
        short_name: 'Suites',
        description: 'Image and PDF tools that work offline.',
        theme_color: '#edeff2',
        background_color: '#edeff2',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
