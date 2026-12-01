import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { apiDevServer } from './dev/viteApiPlugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), apiDevServer()],
  resolve: {
    // Lets us write `@/domain/maintenance` instead of `../../domain/maintenance`.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
  },
});
