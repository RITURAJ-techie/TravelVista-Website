import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development, /api requests are forwarded to the Express server, so the browser
// only ever talks to one origin. React still gets ALL data through the REST API.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      // Photos uploaded by admins are served by Express
      '/uploads': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
