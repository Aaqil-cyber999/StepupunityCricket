import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

// GitHub Pages serves project sites from /<repo>/, so CI sets VITE_BASE_PATH.
// Local dev and API-hosted deployments use the root path.
const base = process.env.VITE_BASE_PATH || '/'
const repoRoot = path.resolve(__dirname, '../..')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, '')
  const rawApiBase = (
    process.env.VITE_API_BASE_URL ||
    env.VITE_API_BASE_URL ||
    'http://localhost:4000/api/v1'
  ).replace(/\/+$/, '')

  let apiOrigin = 'http://localhost:4000'
  let apiBasePath = '/api/v1'
  try {
    const parsed = new URL(rawApiBase)
    apiOrigin = parsed.origin
    apiBasePath = parsed.pathname.replace(/\/+$/, '') || '/api/v1'
  } catch {
    // Keep localhost defaults if VITE_API_BASE_URL is a relative path.
  }

  return {
    base,
    envDir: repoRoot,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifestFilename: 'manifest.v2.webmanifest',
      includeAssets: ['icons/*.png'],
      manifest: {
        id: 'stepup-unity-sports',
        name: 'Step Up Unity Sports',
        short_name: 'Step Up Unity Sports',
        description:
          'Live cricket scores, scorecards, standings, leaderboards and player statistics for Step Up Unity Sports.',
        theme_color: '#071011',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          {
            src: 'icons/stepup-icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/stepup-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/stepup-icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // The static demo data and a hosted API both benefit from a short
            // network-first window so a phone can reopen the app offline.
            urlPattern: ({ url }) =>
              url.pathname.includes('/demo-data/') ||
              url.pathname.includes('/api/v1/') ||
              url.pathname.includes('/functions/v1/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'stepup-data',
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.pathname.includes('/storage/v1/object/public/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'stepup-media',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'radix-ui': [
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-label',
            '@radix-ui/react-select',
            '@radix-ui/react-slot',
            '@radix-ui/react-tabs',
          ],
          'query-vendor': ['@tanstack/react-query'],
        },
      },
    },
  },
    server: {
      port: 5173,
      proxy: {
        '/api/v1': {
          target: apiOrigin,
          changeOrigin: true,
          rewrite: (reqPath) => `${apiBasePath}${reqPath.slice('/api/v1'.length)}`,
        },
        '/uploads': {
          target: apiOrigin,
          changeOrigin: true,
        },
      },
    },
  }
})
