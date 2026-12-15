import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // compiler: true enables the React Compiler (via oxc-transform-react).
  plugins: [react({ compiler: true })],
  server: {
    // Backend runs on :8001; keeps the frontend free of CORS config.
    proxy: {
      '/api': 'http://127.0.0.1:8001',
    },
  },
})
