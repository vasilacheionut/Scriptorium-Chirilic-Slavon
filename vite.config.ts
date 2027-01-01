import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type UserConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig((): UserConfig => {
  const base = process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS ? './' : '/');
  const isRootBase = base === '/';
  const pwaScope = isRootBase
    ? '/'
    : base.startsWith('./')
      ? './'
      : base.endsWith('/')
        ? base
        : `${base}/`;
  const iconPrefix = isRootBase ? '/' : '';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'icon.svg',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: pwaScope,
          name: 'Scriptorium Chirilic & Slavon',
          short_name: 'Scriptorium',
          description:
            'Transliterator bidirecțional română–chirilică–slavonă, decodor de cifre chirilice și titlo, ghid paleografic și voci neurale.',
          lang: 'ro',
          dir: 'ltr',
          theme_color: '#8b231a',
          background_color: '#f5f2eb',
          display: 'standalone',
          orientation: 'any',
          categories: ['education', 'reference', 'utilities'],
          start_url: pwaScope,
          scope: pwaScope,
          icons: [
            {
              src: `${iconPrefix}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${iconPrefix}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${iconPrefix}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Transliterator',
              short_name: 'Transliterator',
              description: 'Română ↔ Chirilică & Slavonă',
              url: `${pwaScope}?tab=transliterator`,
              icons: [{src: `${iconPrefix}pwa-192x192.png`, sizes: '192x192'}],
            },
            {
              name: 'Cifre Chirilice',
              short_name: 'Cifre',
              description: 'Decodor de ani bizantini și cifre cu titlo',
              url: `${pwaScope}?tab=numerals`,
              icons: [{src: `${iconPrefix}pwa-192x192.png`, sizes: '192x192'}],
            },
            {
              name: 'Ghid Paleografic',
              short_name: 'Ghid',
              description: 'Alfabet chirilic și dicționar Nomina Sacra',
              url: `${pwaScope}?tab=guide`,
              icons: [{src: `${iconPrefix}pwa-192x192.png`, sizes: '192x192'}],
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/*.wasm', '**/*.onnx'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallbackDenylist: [/^\/api\//, /^\/voci\//],
          runtimeCaching: [
            {
              urlPattern: /\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
      exclude: ['@mintplex-labs/piper-tts-web', 'onnxruntime-web', 'piper-phonemize-wasm'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
        'piper-phonemize-wasm': path.resolve(
          import.meta.dirname,
          'node_modules/@mintplex-labs/piper-tts-web/dist/piper-o91UDS6e.js'
        ),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
