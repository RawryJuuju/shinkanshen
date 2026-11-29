import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // BSC dApps run in modern wallets and browsers only; ES2022 keeps the bundle small.
    target: 'es2022',
    sourcemap: true,
  },
  server: {
    port: 5173,
    // Fail loudly instead of silently moving to another port, so scripts/dev-local.mjs stays truthful.
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
})
