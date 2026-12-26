import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Relative './' base works on both root (username.github.io) and subpath (username.github.io/repo)
// GitHub Pages deployments since PastePulse uses client-side view state (no History API subpaths).
// Override anytime via VITE_BASE_PATH='/your-repo/' if desired.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [react(), tailwindcss()],
})
