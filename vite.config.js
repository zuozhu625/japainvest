import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 8084,
    strictPort: true,
    allowedHosts: ['japainvest.site', 'localhost', '127.0.0.1', '162.0.231.96'],
    hmr: {
      port: 8084
    }
  }
});
