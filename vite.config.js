import { defineConfig } from 'vite';

// Relative base so the build works from any folder or static host.
export default defineConfig({
  base: './',
  build: { target: 'safari16', chunkSizeWarningLimit: 800 },
});
