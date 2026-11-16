import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [viteSingleFile()],
  server: { port: 5173 },
  build: {
    target: 'es2020', chunkSizeWarningLimit: 900,
    outDir: mode === 'mobile' ? 'dist-mobile' : mode === 'preview' ? 'dist-preview' : 'dist',
    ...(['mobile', 'preview'].includes(mode) ? { rollupOptions: { input: resolve(import.meta.dirname, `${mode}.html`) } } : {}),
  },
}));
