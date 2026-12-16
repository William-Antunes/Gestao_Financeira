import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// No desenvolvimento, o Vite repassa /api ao backend: o navegador vê um endereço só.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
