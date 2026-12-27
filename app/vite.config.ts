import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // index.html is the live map; modelo.html is the 3D neighbourhood on trial, reachable by address only
  build: { rollupOptions: { input: ['index.html', 'modelo.html'] } },
  test: { environment: 'node', testTimeout: 120000 },
} as any);
