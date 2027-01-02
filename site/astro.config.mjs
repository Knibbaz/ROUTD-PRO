import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://routd.online',
  // Not `_astro`: a clear prefix the proxy can hand to this site beside the app.
  build: { assets: 'site-assets', format: 'directory' },
});
