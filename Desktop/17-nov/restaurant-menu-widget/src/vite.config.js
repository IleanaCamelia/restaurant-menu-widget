import { defineConfig } from 'vite';

export default defineConfig(({ command, mode }) => ({
  // Dacă publici în subfolder, vrei asset-uri relative.
  // În dev pe 5173 folosești "/", în build folosești "./"
  base: command === 'build' ? './' : '/',

  appType: 'mpa',

  server: {
    port: 5173,
    open: false,
    strictPort: true
  },

  preview: {
    port: 5173,
    strictPort: true
  },

  build: {
    sourcemap: false,
    cssCodeSplit: true,
    target: 'es2018',
    minify: 'terser',
    assetsDir: 'assets',

    rollupOptions: {
      // Toate paginile HTML pe care vrei să le servești
      input: {
        index:     'index.html',
        menu:      'menu.html',
        contact:   'contact.html',
        marketing: 'marketing.html',
        // bookNew: 'book-new.html'
      },
      output: {
        // Split corect: vendor separat (mai bun pt cache)
        manualChunks: {
          vendor: ['lodash-es'] // exemplu, scoate dacă nu folosești
        }
      }
    }
  },

  // alias opțional, util când imporți din src:
  resolve: {
    alias: {
      '@': '/src'
    }
  },

  optimizeDeps: {
    include: [], // adaugă pachete grele dacă ai erori la dev HMR
  }
}));
