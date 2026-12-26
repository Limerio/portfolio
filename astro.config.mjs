// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

/** @type {import('astro').AstroIntegration} */
const kitchenSink = {
  name: 'kitchen-sink',
  hooks: {
    // Dev only, so the route is a 404 in production.
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      injectRoute({
        pattern: '/kitchen-sink',
        entrypoint: './src/kitchen-sink/index.astro',
      });
    },
  },
};

// https://astro.build/config
export default defineConfig({
  site: 'https://limerio.dev',
  integrations: [sitemap(), kitchenSink],
  compressHTML: true,
  security: {
    csp: {
      algorithm: 'SHA-256',
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
      },
      directives: [
        "default-src 'none'",
        "img-src 'self' https://avatars.githubusercontent.com data:",
        "font-src 'self'",
        'connect-src https://cloudflareinsights.com',
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
    },
  },
  build: {
    inlineStylesheets: 'auto',
  },
  image: {
    domains: ['avatars.githubusercontent.com'],
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
