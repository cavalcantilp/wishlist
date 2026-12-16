import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages sert le site depuis /wishlist/ ; BASE_PATH=/ si un domaine personnalisé est ajouté.
const base = process.env.BASE_PATH ?? '/wishlist/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'logo-lamp.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        globIgnores: ['brand/**'],
        // Notifications push (réception et toucher), voir public/push-sw.js.
        importScripts: ['push-sw.js'],
      },
      manifest: {
        name: 'Wishlist',
        short_name: 'Wishlist',
        description: 'Vos envies, enregistrées à partir d’un simple lien et synchronisées sur tous vos appareils.',
        lang: 'fr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#141129',
        theme_color: '#141129',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
