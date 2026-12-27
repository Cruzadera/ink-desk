import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      // App shell only: API responses are never cached and writes stay online (DT10).
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
      manifest: {
        name: 'InkDesk',
        short_name: 'InkDesk',
        lang: 'es',
        display: 'standalone',
        theme_color: '#141216',
        background_color: '#141216',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
