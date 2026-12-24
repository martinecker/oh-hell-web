import { defineConfig } from 'vite';

/** Bundles the game server, dependencies included, so that it runs on nothing but Node. */
export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true, external: ['bufferutil', 'utf-8-validate'] },
  build: {
    ssr: true,
    target: 'node22',
    outDir: 'dist-server',
    emptyOutDir: true,
    rollupOptions: {
      input: { main: 'src/server/main.ts', aiThread: 'src/server/aiThread.ts' },
      output: { entryFileNames: '[name].js' },
    },
  },
});
