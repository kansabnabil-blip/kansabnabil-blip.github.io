import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds src/fx/main.jsx into assets/fx/fx.js + assets/fx/fx.css.
// The built files are committed so GitHub Pages can serve them without a build step.
export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: false,
  build: {
    outDir: 'assets/fx',
    emptyOutDir: true,
    assetsDir: '',
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      input: 'src/fx/main.jsx',
      output: {
        entryFileNames: 'fx.js',
        chunkFileNames: 'fx-[name].js',
        assetFileNames: 'fx[extname]'
      }
    }
  }
});
