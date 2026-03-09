import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

function chromeExtensionHtml() {
  return {
    name: 'chrome-extension-html',
    transformIndexHtml(html: string) {
      return html
        .replace(/\s*type="module"\s*/g, ' ')
        .replace(/\s*crossorigin\s*/g, ' ')
        .replace(/<script /g, '<script defer ')
    },
  }
}

export default defineConfig({
  plugins: [react(), chromeExtensionHtml()],
  base: './',
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
      },
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
})
