import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://maxostapenko.com',
  trailingSlash: 'always',
  integrations: [
    mdx(),
    // lastmod is filled in after the build by scripts/lastmod.mjs (the date each page's content last changed in production).
    sitemap({
      filter: (page) => !page.includes('/_drafts/') && !page.includes('/posts/category/') && !page.includes('/appointments/'),
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-dimmed',
      wrap: true,
    },
  },
});
