// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';

// Pages are prerendered; API routes opt out with `export const prerender = false`.
export default defineConfig({
  adapter: vercel(),
  env: {
    schema: {
      DATABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
