import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' makes the build work from any folder, including GitHub Pages
// project sites (username.github.io/repo-name/).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2020',
    // three.js is only loaded when a project actually has a GLB model,
    // so it ends up in its own chunk and never slows the first page load.
    chunkSizeWarningLimit: 900,
  },
});
