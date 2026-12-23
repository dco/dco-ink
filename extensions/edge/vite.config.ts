import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';
import firefoxManifest from './manifest.firefox.json';

const isFirefox = process.env.TARGET === 'firefox';

export default defineConfig({
  plugins: [
    crx({ manifest: isFirefox ? firefoxManifest : manifest }),
  ],
  build: {
    outDir: isFirefox ? 'dist-firefox' : 'dist',
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
    },
  },
});
