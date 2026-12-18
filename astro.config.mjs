// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Change `site` to your real domain once you have one.
export default defineConfig({
  site: 'https://maverickpoly.github.io',
  integrations: [mdx(), sitemap()],
  image: { service: passthroughImageService() },
  prefetch: { prefetchAll: true },
  markdown: {
    shikiConfig: { theme: 'github-dark-dimmed' },
  },
});
