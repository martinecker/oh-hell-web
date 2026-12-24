import type { Server } from 'node:http';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1800 },
  plugins: [
    {
      name: 'online-tables',
      apply: 'serve',
      async configureServer(vite) {
        if (!vite.httpServer || process.env.VITEST) return;
        const { attach } = (await vite.ssrLoadModule('/src/server/dev.ts')) as { attach: (s: Server) => void };
        attach(vite.httpServer as Server);
      },
    },
  ],
});
