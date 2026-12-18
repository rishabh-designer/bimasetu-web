import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5180,
    // allow temporary Cloudflare quick-tunnel hostnames for demos
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        // override with API_PROXY_TARGET, e.g. the hosted dev API
        target: loadEnv(mode, '.', '').API_PROXY_TARGET || 'http://localhost:8030',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom', 'clsx'],
          antd: ['antd'],
        },
      },
    },
    chunkSizeWarningLimit: 2000,
  },
}));
