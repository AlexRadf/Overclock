import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: false,
  build: {
    outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000,
    // The game, plus the test benches for the composer and the 3D artist (MUSIC_BRIEFS.md, ART_BRIEFS.md).
    rollupOptions: { input: { main: 'index.html', music: 'music.html', models: 'models.html' } },
  },
  server: { port: 5173, proxy: { '/api': 'http://localhost:2567', '/colyseus': { target: 'ws://localhost:2567', ws: true } } },
});
