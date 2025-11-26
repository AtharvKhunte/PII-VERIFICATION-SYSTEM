import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['.trycloudflare.com'], // allow ALL Cloudflare tunnel URLs
    host: true,                          // allows external access
    port: 5174,                          // same as your local dev port
  },
})
