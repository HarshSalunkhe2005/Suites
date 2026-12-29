import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { HEADERS } from './security-headers.mjs';

export default defineConfig({
  worker: { format: 'es' },
  preview: { headers: HEADERS },
  build: { target: 'es2023', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/*.test.js'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Everything, so the first visit is enough to work offline.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,wasm,bcmap,pfb,ttf,icc}'],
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
