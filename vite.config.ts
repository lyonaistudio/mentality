/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Chemin de base de GitHub Pages : https://lyonaistudio.github.io/mentality/
export default defineConfig({
  base: '/mentality/',
  // Date de la version, affichée dans les réglages.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/icon-180.png'],
      manifest: {
        id: '/mentality/',
        name: 'Mentality',
        short_name: 'Mentality',
        description: 'Ton carnet de musculation : séances, chrono, progression et coach.',
        lang: 'fr',
        start_url: '/mentality/',
        scope: '/mentality/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#161A23',
        theme_color: '#161A23',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'node',
    maxWorkers: 2,
    testTimeout: 20000,
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
  },
});
