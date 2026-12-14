import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: false,
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { port: 5173, proxy: { '/api': 'http://localhost:2567', '/colyseus': { target: 'ws://localhost:2567', ws: true } } },
});
