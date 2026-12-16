/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Chemin de base de GitHub Pages : https://lyonaistudio.github.io/mentality/
export default defineConfig({
  base: '/mentality/',
  plugins: [react()],
  test: {
    environment: 'node',
    maxWorkers: 2,
    testTimeout: 20000,
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
  },
});
