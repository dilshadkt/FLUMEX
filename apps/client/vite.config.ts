import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Where the dev proxy sends `/api` so the refresh cookie stays same-origin in development. */
const API_PROXY_TARGET = 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks: app deploys do not invalidate the browser's cached libraries.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              priority: 20,
            },
            {
              // Listed explicitly so dev-only libraries (MSW in mock mode) stay in their lazy chunks.
              name: 'vendor',
              test: /node_modules[\\/](@tanstack|axios|zod|react-hook-form|@hookform|lucide-react|clsx|tailwind-merge|class-variance-authority|@app)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: API_PROXY_TARGET, changeOrigin: true },
    },
  },
});
