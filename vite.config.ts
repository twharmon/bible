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
        theme_color: '#1a2331',
        background_color: '#0e131b',
        display: 'standalone',
        start_url: './',
        scope: './',
        user_preferences: {
          color_scheme_light: {
            theme_color: '#ffffff',
            background_color: '#f8f9fb',
          },
          color_scheme_dark: {
            theme_color: '#1a2331',
            background_color: '#0e131b',
          },
        },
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
      } as Record<string, unknown>,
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
