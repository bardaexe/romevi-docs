// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { docsData } from './docs-build/plugin.ts';

/**
 * Modules up to this size that several pages use go in one file: a file each was some twenty more
 * requests on a first visit, and each request is billed. Larger ones stay with the pages that use them.
 */
const SMALL_MODULE_BYTES = 8_000;

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), docsData()],
  define: {
    // Vercel sets VERCEL=1 while building: the page then loads Vercel's analytics.
    'import.meta.env.VITE_ON_VERCEL': JSON.stringify(process.env.VERCEL === '1' ? '1' : ''),
  },
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
  build: {
    target: 'es2022',
    sourcemap: false,
    // The second build (src/app/prerender.tsx) only makes the script that writes the pages.
    copyPublicDir: !isSsrBuild,
    // Hashed file names: /assets/* is cached for good.
    assetsDir: 'assets',
    // Libraries change less often than the site: separate chunks stay cached across releases.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'shared', minShareCount: 2, maxModuleSize: SMALL_MODULE_BYTES, priority: -1 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Some tests go through the whole site: on a busy PC that takes longer than the usual 5 s.
    testTimeout: 60_000,
    // Generates the site from the synced content once for every test file (docs-build/testing).
    globalSetup: ['./docs-build/testing/global-setup.ts'],
  },
}));
