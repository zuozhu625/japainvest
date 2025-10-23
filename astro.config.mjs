import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  site: 'https://japainvest.site',
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  server: {
    port: 8084,
    host: '0.0.0.0'
  },
  vite: {
    server: {
      host: '0.0.0.0',
      allowedHosts: ['japainvest.site', 'localhost', '127.0.0.1', '162.0.231.96', '0.0.0.0']
    }
  }
});
