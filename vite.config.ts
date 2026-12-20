import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    // Rapier's WASM-backed gameplay chunk is intentionally deferred until the player enters the house.
    chunkSizeWarningLimit: 2500,
  },
  test: {
    environment: 'node',
  },
});
