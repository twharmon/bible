import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-maskable.svg'],
      manifest: {
        name: 'Logos & Dabar — Original Language Bible',
        short_name: 'Logos & Dabar',
        description:
          'Offline-capable Greek New Testament, Hebrew Old Testament, multi-lexicon, morphology search, commentary, and textual apparatus reader.',
        // Intentionally omit theme_color & background_color (overriding vite-plugin-pwa's
        // defaults) so Android WebAPKs don't bake a hardcoded dark or light shell color.
        // Runtime colors are controlled by <meta name="theme-color">, color-scheme, and CSS.
        theme_color: undefined,
        background_color: undefined,
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Keep public/data/** strictly lazy on-demand into IndexedDB — never eagerly precache!
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['data/**'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
