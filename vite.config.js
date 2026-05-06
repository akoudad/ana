import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/dist/**', '**/dist-app/**', '**/node_modules/**']
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
