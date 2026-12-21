import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'bundle',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1800,
  },
  server: {
    port: 5173,
    open: false,
  },
});
