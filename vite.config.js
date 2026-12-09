import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'my week',
        short_name: 'my week',
        description: 'Classes, mess menu and deadlines',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#B3B5B0',
        theme_color: '#B3B5B0',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          /* Plain white knob on transparent: Android's themed icons tint this to match the wallpaper */
          { src: '/icon-mono-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' }
        ]
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [{
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
          handler: 'CacheFirst',
          options: { cacheName: 'fonts', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 } }
        }]
      }
    })
  ]
});
