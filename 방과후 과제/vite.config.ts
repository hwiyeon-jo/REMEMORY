import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import audioAssets from './audio-assets.mjs'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwind(),
    audioAssets(),
    {
      name: 'local-file-launch',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'local-entry.js', source: '// Local build is available.\n' })
      },
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // Chromium blocks external module scripts on file:// URLs.
          return html
            .replace(/<!-- source-launcher:start -->[\s\S]*?<!-- source-launcher:end -->\s*/u, '')
            .replace(/<script type="module" crossorigin src=/gu, '<script defer src=')
            .replace(/<link rel="stylesheet" crossorigin href=/gu, '<link rel="stylesheet" href=')
        },
      },
    },
  ],
  build: {
    modulePreload: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
  server: { watch: { ignored: ['**/.pnpm-store/**'] } },
})
