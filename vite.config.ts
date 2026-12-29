import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      // The new version waits for the user to accept it (DT10).
      registerType: 'prompt',
      // Access protects the whole host, so the manifest request must carry its cookie.
      useCredentials: true,
      includeAssets: ['logo.png'],
      // App shell only: API responses are never cached and writes stay online (DT10).
      // Sign-in (/api/login) and sign-out (/cdn-cgi/) must reach the network, not the cached shell.
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//],
      },
      manifest: {
        name: 'InkDesk',
        short_name: 'InkDesk',
        lang: 'es',
        display: 'standalone',
        theme_color: '#faf6ea',
        background_color: '#faf6ea',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
