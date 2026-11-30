import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      manifest: false,
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff,woff2,png}'],
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
