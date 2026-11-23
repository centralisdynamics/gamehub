import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
 build: { rollupOptions: { input: {
  main: resolve(import.meta.dirname,'index.html'),
  bommer: resolve(import.meta.dirname,'bommer/index.html'),
  skystrike: resolve(import.meta.dirname,'skystrike/index.html')
 } } }
});
