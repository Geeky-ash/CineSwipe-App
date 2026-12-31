import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: { rollupOptions: { output: { manualChunks(id) {
    if (id.includes('/node_modules/@supabase/')) return 'supabase'
    if (id.includes('/node_modules/framer-motion/')) return 'motion'
  } } } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand-mark.png', 'favicon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'],
      manifest: false,
      workbox: {
        navigateFallback: '/index.html',
        runtimeCaching: [{
          urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'cine-art-v1',
            expiration: { maxEntries: 75, maxAgeSeconds: 7 * 86400, purgeOnQuotaError: true },
            cacheableResponse: { statuses: [0, 200] }
          }
        }]
      }
    })
  ]
})
