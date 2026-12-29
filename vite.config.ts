import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// For GitHub Pages at https://<user>.github.io/<repo>/ set BASE=/<repo>/ when building.
const base = process.env.BASE ?? '/'

export default defineConfig(({ mode }) => ({
  base,
  plugins: [
    react(),
    // The test version (npm run build:test) is a plain page: no install, no offline
    mode !== 'demo' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo-180.png'],
      manifest: {
        name: 'Sulit Crafts Manager',
        short_name: 'Sulit Manager',
        description: 'Products, sales and expenses, stored only on this device',
        display: 'standalone',
        start_url: base,
        scope: base,
        background_color: '#f6f6f8',
        theme_color: '#1f3a68',
        icons: [
          { src: 'logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'logo-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
