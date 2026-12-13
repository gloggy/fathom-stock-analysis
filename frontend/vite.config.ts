import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Pin the dev server to a fixed port. This matters for login: the JWT lives
    // in localStorage, which is scoped per origin (host + PORT). If Vite were
    // allowed to drift to 5174/5180/etc. when 5173 is busy, the token saved
    // under :5173 would be invisible and you'd appear logged out every launch.
    // The launcher frees this port first, so strictPort stays clean.
    port: 5173,
    strictPort: true,
    // Proxy API calls to the FastAPI backend so the frontend can use same-origin /api.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
