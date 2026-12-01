import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  // The dev server already serves index.html for unknown paths when using
  // createWebHistory (Vite's default). No extra config is needed for
  // development. For production, ensure the static file server rewrites all
  // non-asset requests to index.html — see Dockerfile and deployment docs.
  server: {
    // Bind to all interfaces so Docker can forward the port to the host.
    host: true,
    port: 5173,
    allowedHosts: [
      "techniques-rico-tears-levitra.trycloudflare.com"
    ],
    // Explicit fallback for clarity; Vite enables this by default with history
    // routing but documenting it makes the intent clear.
    historyApiFallback: true,
  },
})
