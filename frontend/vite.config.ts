import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Meus gastos',
        short_name: 'Gastos',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#0f2731',
        theme_color: '#0f2731',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          // A arte preenche o quadrado todo, então o Android pode recortar em círculo.
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Só os arquivos das telas ficam guardados no celular. Nada de /api vai para o cache.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  // No desenvolvimento, o Vite repassa /api ao backend: o navegador vê um endereço só.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
